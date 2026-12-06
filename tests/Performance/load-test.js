import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// Custom metrics
const csrfDuration = new Trend('csrf_duration');
const loginDuration = new Trend('login_duration');
const userFetchDuration = new Trend('user_fetch_duration');
const errorRate = new Rate('errors');
const requestCounter = new Counter('total_requests');

const BASE_URL = __ENV.BACKEND_URL || 'http://localhost:8000';
const FRONTEND_URL = __ENV.FRONTEND_URL || 'http://localhost:3000';

// Seeded active users from DatabaseSeeder
const SEEDED_USERS = [
  { email: 'suryaman@hsrtech.id', password: 'Pekanbaru@123' },
  { email: 'alya@hsrtech.id', password: 'Pekanbaru@123' },
  { email: 'bagas@hsrtech.id', password: 'Pekanbaru@123' },
  { email: 'nadia@hsrtech.id', password: 'Pekanbaru@123' },
  { email: 'rafi@hsrtech.id', password: 'Pekanbaru@123' },
];

export const options = {
  scenarios: {
    ramping_and_spike: {
      executor: 'ramping-vus',
      startVUs: 10,
      stages: [
        { duration: '20s', target: 50 },   // Ramp up to 50 users
        { duration: '30s', target: 100 },  // Ramp up to 100 users
        { duration: '20s', target: 500 },  // Spike to 500 concurrent users
        { duration: '1m', target: 500 },   // Sustain 500 concurrent users for 1 minute
        { duration: '20s', target: 100 },  // Ramp down to 100
        { duration: '15s', target: 10 },   // Ramp down to 10
        { duration: '15s', target: 0 },    // Cool down to 0
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
    errors: ['rate<0.01'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

let vuAuthToken = null;

function extractCookie(headers, cookieName) {
  const setCookie = headers['Set-Cookie'] || headers['set-cookie'];
  if (!setCookie) return null;

  const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
  for (const cookie of cookies) {
    const match = cookie.match(new RegExp(`${cookieName}=([^;]+)`));
    if (match) return match[1];
  }
  return null;
}

function urlDecode(str) {
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
}

export function setup() {
  const csrfRes = http.get(`${BASE_URL}/sanctum/csrf-cookie`, {
    headers: { Accept: 'application/json' },
  });
  if (csrfRes.status !== 204) {
    throw new Error(`Setup failed: /sanctum/csrf-cookie returned ${csrfRes.status}`);
  }
  return { readyAt: new Date().toISOString() };
}

export default function () {
  const jar = http.cookieJar();
  const user = SEEDED_USERS[(__VU - 1) % SEEDED_USERS.length];

  if (!vuAuthToken) {
    let csrfToken = null;

    group('SPA Handshake - CSRF Cookie', () => {
      const start = Date.now();
      const res = http.get(`${BASE_URL}/sanctum/csrf-cookie`, {
        headers: { Accept: 'application/json' },
        jar,
        tags: { name: 'csrf_cookie' },
      });
      csrfDuration.add(Date.now() - start);
      requestCounter.add(1);

      csrfToken = extractCookie(res.headers, 'XSRF-TOKEN');

      const ok = check(res, {
        'csrf status 204': (r) => r.status === 204,
        'csrf sets XSRF-TOKEN': () => csrfToken !== null,
      });
      if (!ok) errorRate.add(1);
    });

    if (!csrfToken) {
      sleep(1);
      return;
    }

    group('Login', () => {
      const start = Date.now();
      const res = http.post(
        `${BASE_URL}/api/login`,
        JSON.stringify({
          email: user.email,
          password: user.password,
        }),
        {
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': urlDecode(csrfToken),
            Cookie: `XSRF-TOKEN=${csrfToken}`,
          },
          jar,
          tags: { name: 'login' },
        },
      );
      loginDuration.add(Date.now() - start);
      requestCounter.add(1);

      const ok = check(res, {
        'login status 200': (r) => r.status === 200,
        'login returns token': (r) => {
          try {
            const body = JSON.parse(r.body);
            if (body.token) {
              vuAuthToken = body.token;
              return true;
            }
            return false;
          } catch {
            return false;
          }
        },
      });
      if (!ok) errorRate.add(1);
    });
  }

  if (vuAuthToken) {
    // Simulate SWR focus revalidation polling /api/user
    for (let i = 0; i < 2; i++) {
      group('SWR Focus Revalidation - GET /api/user', () => {
        const start = Date.now();
        const res = http.get(`${BASE_URL}/api/user`, {
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${vuAuthToken}`,
          },
          tags: { name: 'user_fetch' },
        });
        userFetchDuration.add(Date.now() - start);
        requestCounter.add(1);

        if (res.status === 401) {
          vuAuthToken = null;
        }

        const ok = check(res, {
          'user fetch status 200': (r) => r.status === 200,
          'user fetch returns user data': (r) => {
            try {
              const body = JSON.parse(r.body);
              return Boolean(body.data && body.data.email);
            } catch {
              return false;
            }
          },
        });
        if (!ok) errorRate.add(1);
      });
      sleep(0.3);
    }
  }

  group('Browse Posts (server-side pagination)', () => {
    const res = http.get(`${BASE_URL}/api/posts?per_page=10`, {
      headers: { Accept: 'application/json' },
      tags: { name: 'posts_list' },
    });
    requestCounter.add(1);

    const ok = check(res, {
      'posts list status 200': (r) => r.status === 200,
    });
    if (!ok) errorRate.add(1);
  });

  sleep(1);
}

export function handleSummary(data) {
  const reportDir = __ENV.REPORT_DIR || 'report/testing';
  const iso = new Date().toISOString();
  const timestamp = iso.replace(/[:.]/g, '-');
  const markdown = generateMarkdownReport(data, iso);

  return {
    stdout: textSummary(data),
    [`${reportDir}/03-performance-load-report.md`]: markdown,
    [`${reportDir}/03-performance-load-report-${timestamp}.json`]: JSON.stringify(data, null, 2),
  };
}

function fmt(val, digits = 2) {
  return typeof val === 'number' && Number.isFinite(val) ? val.toFixed(digits) : '0.00';
}

function generateMarkdownReport(data, isoTimestamp) {
  const metrics = data.metrics || {};
  const rootGroup = data.root_group;

  const httpReqDuration = metrics.http_req_duration?.values;
  const vus = metrics.vus?.values;
  const vusMax = metrics.vus_max?.values;
  const iterations = metrics.iterations?.values;

  const csrfDur = metrics.csrf_duration?.values;
  const loginDur = metrics.login_duration?.values;
  const userFetchDur = metrics.user_fetch_duration?.values;
  const errors = metrics.errors?.values;

  const rps = metrics.http_reqs?.values?.rate || 0;
  const totalReqs = metrics.http_reqs?.values?.count || 0;
  const failedReqs = metrics.http_req_failed?.values?.passes || 0;
  const passedReqs = Math.max(0, totalReqs - failedReqs);
  const errorRatePct = totalReqs > 0 ? (failedReqs / totalReqs) * 100 : 0;

  let md = `# Performance & Load Test Report (k6)\n\n`;
  md += `**Generated:** ${isoTimestamp}\n`;
  md += `**Backend URL:** ${BASE_URL}\n`;
  md += `**Frontend URL:** ${FRONTEND_URL}\n`;
  md += `**Test Duration:** ${fmt((data.state?.testRunDurationMs || 0) / 1000, 1)}s\n\n`;

  md += `## Executive Summary\n\n`;
  md += `| Metric | Value |\n`;
  md += `|--------|-------|\n`;
  md += `| **Total Requests** | ${totalReqs.toLocaleString()} |\n`;
  md += `| **Requests/Second (RPS)** | ${fmt(rps)} |\n`;
  md += `| **Successful Requests** | ${passedReqs.toLocaleString()} (${fmt(100 - errorRatePct)}%) |\n`;
  md += `| **Failed Requests** | ${failedReqs.toLocaleString()} (${fmt(errorRatePct)}%) |\n`;
  md += `| **Max Virtual Users** | ${vusMax?.max || 0} |\n`;
  md += `| **Avg Virtual Users** | ${fmt(vus?.mean, 1)} |\n`;
  md += `| **Total Iterations** | ${iterations?.count || 0} |\n\n`;

  if (httpReqDuration) {
    md += `## Latency Metrics (http_req_duration)\n\n`;
    md += `| Percentile | Latency (ms) |\n`;
    md += `|------------|--------------|\n`;
    md += `| **Average** | ${fmt(httpReqDuration.avg)} |\n`;
    md += `| **Median (p50)** | ${fmt(httpReqDuration.med)} |\n`;
    md += `| **p90** | ${fmt(httpReqDuration['p(90)'])} |\n`;
    md += `| **p95** | ${fmt(httpReqDuration['p(95)'])} |\n`;
    md += `| **p99** | ${fmt(httpReqDuration['p(99)'])} |\n`;
    md += `| **Min** | ${fmt(httpReqDuration.min)} |\n`;
    md += `| **Max** | ${fmt(httpReqDuration.max)} |\n\n`;
  }

  md += `## Custom Metrics\n\n`;
  for (const [label, val] of [
    ['CSRF Handshake (/sanctum/csrf-cookie)', csrfDur],
    ['Login (/api/login)', loginDur],
    ['SWR Revalidation (GET /api/user)', userFetchDur],
  ]) {
    if (val) {
      md += `### ${label}\n`;
      md += `| Metric | Value (ms) |\n|--------|------------|\n`;
      md += `| Average | ${fmt(val.avg)} |\n`;
      md += `| p95 | ${fmt(val['p(95)'])} |\n`;
      md += `| p99 | ${fmt(val['p(99)'])} |\n\n`;
    }
  }

  md += `## Threshold Results\n\n`;
  md += `| Metric | Threshold | Status |\n`;
  md += `|--------|-----------|--------|\n`;
  for (const [metricName, metricObj] of Object.entries(metrics)) {
    if (!metricObj.thresholds) continue;
    for (const [expr, th] of Object.entries(metricObj.thresholds)) {
      md += `| ${metricName} | ${expr} | ${th.ok ? '✅ PASS' : '❌ FAIL'} |\n`;
    }
  }
  md += `\n`;

  if (rootGroup?.groups) {
    md += `## Per-Group Checks\n\n`;
    for (const [name, grp] of Object.entries(rootGroup.groups)) {
      const checks = grp.checks || {};
      md += `### ${name}\n| Check | Passes | Fails | Pass Rate |\n|-------|--------|-------|-----------|\n`;
      for (const [checkName, checkData] of Object.entries(checks)) {
        const total = checkData.passes + checkData.fails;
        const rate = total > 0 ? fmt((checkData.passes / total) * 100, 1) : 'N/A';
        md += `| ${checkName} | ${checkData.passes} | ${checkData.fails} | ${rate}% |\n`;
      }
      md += `\n`;
    }
  }

  const p95 = httpReqDuration?.['p(95)'] || 0;
  const maxVUs = vusMax?.max || 0;
  md += `## Capacity Assessment\n\n`;
  if (p95 < 500 && errorRatePct < 1) {
    md += `🟢 **EXCELLENT**: System handles ${maxVUs} concurrent users with p95 latency of ${fmt(p95, 0)}ms and ${fmt(errorRatePct)}% error rate.\n\n`;
  } else if (p95 < 1000 && errorRatePct < 5) {
    md += `🟡 **ACCEPTABLE**: System handles ${maxVUs} concurrent users with p95 latency of ${fmt(p95, 0)}ms and ${fmt(errorRatePct)}% error rate.\n\n`;
  } else {
    md += `🔴 **NEEDS IMPROVEMENT**: At ${maxVUs} concurrent users, p95 latency is ${fmt(p95, 0)}ms and error rate is ${fmt(errorRatePct)}%.\n\n`;
  }

  md += `---\n*Report generated by k6 on ${isoTimestamp}*\n`;
  return md;
}

function textSummary(data) {
  const metrics = data.metrics || {};
  const httpReqDuration = metrics.http_req_duration?.values;
  const totalReqs = metrics.http_reqs?.values?.count || 0;
  const failedReqs = metrics.http_req_failed?.values?.passes || 0;

  let out = '\n  ✓ Performance test completed\n';
  out += `  ✓ Total requests: ${totalReqs}\n`;
  out += `  ✓ Failed requests: ${failedReqs}\n`;
  if (httpReqDuration) {
    out += `  ✓ p95 latency: ${fmt(httpReqDuration['p(95)'])}ms\n`;
  }
  return out + '\n';
}
