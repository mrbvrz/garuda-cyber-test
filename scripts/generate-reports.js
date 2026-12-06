#!/usr/bin/env node
/**
 * Automated Markdown Report Generator
 * Parses JSON outputs from all testing tools and generates consolidated Markdown reports
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PROJECT_ROOT = process.env.PROJECT_ROOT || path.resolve(__dirname, '..');
const REPORT_DIR = process.env.REPORT_DIR || path.join(PROJECT_ROOT, 'report', 'testing');
const TIMESTAMP = new Date().toISOString();

const REPORTS = {
    backend: path.join(REPORT_DIR, '01-backend-api-report.md'),
    frontend: path.join(REPORT_DIR, '02-frontend-e2e-report.md'),
    performance: path.join(REPORT_DIR, '03-performance-load-report.md'),
    headers: path.join(REPORT_DIR, '04-speed-and-headers-report.md'),
    security: path.join(REPORT_DIR, '05-cve-and-security-scan-report.md'),
    summary: path.join(REPORT_DIR, 'SUMMARY-REPORT.md'),
};

function ensureDir(dir) {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
}

function readJson(file) {
    try {
        return JSON.parse(fs.readFileSync(file, 'utf-8'));
    } catch {
        return null;
    }
}

function parsePestResults() {
    const file = path.join(PROJECT_ROOT, 'test-results', 'pest-junit.xml');
    if (!fs.existsSync(file)) return null;
    const xml = fs.readFileSync(file, 'utf-8');
    const unescape = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, '&');

    const cases = [];
    const re = /<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g;
    let m;
    while ((m = re.exec(xml)) !== null) {
        const attrs = m[1];
        const name = unescape((attrs.match(/\bname="([^"]*)"/) || [])[1] || '');
        const time = parseFloat((attrs.match(/\btime="([^"]*)"/) || [])[1] || '0');
        const body = m[3] || '';
        const fail = body.match(/<(failure|error)\b[^>]*>([\s\S]*?)<\/\1>/);
        const skipped = /<skipped\b/.test(body);
        cases.push({
            name,
            time,
            status: fail ? 'failed' : (skipped ? 'skipped' : 'passed'),
            message: fail ? unescape(fail[2]).trim().split('\n')[0] : '',
        });
    }

    const total = cases.length;
    const passed = cases.filter((c) => c.status === 'passed').length;
    const failed = cases.filter((c) => c.status === 'failed').length;
    const skipped = cases.filter((c) => c.status === 'skipped').length;
    const duration = cases.reduce((a, c) => a + c.time, 0);
    const esc = (t) => String(t).replace(/\|/g, '\\|').replace(/`/g, "'");

    let md = '# Backend API Test Report (Pest PHP)\n\n';
    md += `**Generated:** ${TIMESTAMP}\n\n`;
    md += '## Summary\n\n| Metric | Count |\n|--------|-------|\n';
    md += `| Total Tests | ${total} |\n| Passed | ${passed} |\n| Failed | ${failed} |\n| Skipped | ${skipped} |\n| Duration | ${duration.toFixed(2)}s |\n\n`;

    if (failed > 0) {
        md += '## Failed Tests\n\n| Test | Error |\n|------|-------|\n';
        for (const c of cases.filter((x) => x.status === 'failed')) {
            md += `| ${esc(c.name)} | ${esc(c.message.slice(0, 200))} |\n`;
        }
        md += '\n';
    }

    md += '## All Scenarios\n\n| Status | Scenario | Time |\n|--------|----------|------|\n';
    for (const c of cases) {
        const icon = c.status === 'passed' ? '✅' : (c.status === 'failed' ? '❌' : '⏭️');
        md += `| ${icon} | ${esc(c.name)} | ${c.time.toFixed(3)}s |\n`;
    }
    md += '\n';
    return md;
}

function parsePlaywrightResults() {
    const resultsFile = path.join(PROJECT_ROOT, 'test-results', 'playwright-results.json');
    const data = readJson(resultsFile);
    if (!data) return null;

    let md = '# Frontend E2E Test Report (Playwright)\n\n';
    md += `**Generated:** ${TIMESTAMP}\n\n`;

    const expected = data.stats?.expected ?? 0;
    const unexpected = data.stats?.unexpected ?? 0;
    const flaky = data.stats?.flaky ?? 0;
    const skipped = data.stats?.skipped ?? 0;
    const passed = data.stats?.passed ?? (expected + flaky);
    const failed = data.stats?.failed ?? unexpected;
    const total = data.stats?.total ?? (passed + failed + skipped);

    const summary = {
        total,
        passed,
        failed,
        skipped,
        duration: data.stats?.duration || 0,
    };

    md += '## Summary\n\n';
    md += '| Metric | Count |\n';
    md += '|--------|-------|\n';
    md += `| Total Tests | ${summary.total} |\n`;
    md += `| Passed | ${summary.passed} |\n`;
    md += `| Failed | ${summary.failed} |\n`;
    md += `| Skipped | ${summary.skipped} |\n`;
    md += `| Duration | ${(summary.duration / 1000).toFixed(1)}s |\n\n`;

    const collected = [];
    function walkSuites(suites) {
        for (const suite of suites || []) {
            for (const spec of suite.specs || []) {
                const lastResult = spec.tests?.[0]?.results?.slice(-1)[0];
                const status = spec.ok ? 'passed' : (lastResult?.status || 'failed');
                const durationMs = lastResult?.duration || 0;
                const error = lastResult?.errors?.[0]?.message || '';
                collected.push({
                    title: `${suite.title ? suite.title + ' → ' : ''}${spec.title}`,
                    status: status === 'expected' || spec.ok ? 'passed' : status,
                    durationMs,
                    error,
                });
            }
            if (suite.suites) walkSuites(suite.suites);
        }
    }
    walkSuites(data.suites);

    if (summary.failed > 0) {
        md += '## Failed Tests\n\n';
        md += '| Test | Error |\n';
        md += '|------|-------|\n';
        for (const t of collected.filter((x) => x.status !== 'passed' && x.status !== 'skipped')) {
            md += `| ${t.title.replace(/\|/g, '\\|')} | ${t.error.replace(/\s+/g, ' ').slice(0, 200)} |\n`;
        }
        md += '\n';
    }

    md += '## All Scenarios\n\n';
    md += '| Status | Scenario | Time |\n';
    md += '|--------|----------|------|\n';
    for (const t of collected) {
        const icon = t.status === 'passed' ? '✅' : (t.status === 'skipped' ? '⏭️' : '❌');
        md += `| ${icon} | ${t.title.replace(/\|/g, '\\|')} | ${(t.durationMs / 1000).toFixed(2)}s |\n`;
    }
    md += '\n';

    return md;
}

function parseK6Results() {
    // k6 generates its own markdown via handleSummary, but we can also parse JSON
    const jsonFiles = fs.readdirSync(REPORT_DIR).filter(f => f.startsWith('03-performance-load-report-') && f.endsWith('.json'));
    if (jsonFiles.length === 0) return null;

    const latest = jsonFiles.sort().pop();
    const data = readJson(path.join(REPORT_DIR, latest));
    if (!data) return null;

    // The markdown is already generated by k6 handleSummary
    const mdFile = path.join(REPORT_DIR, '03-performance-load-report.md');
    if (fs.existsSync(mdFile)) {
        return fs.readFileSync(mdFile, 'utf-8');
    }

    return null;
}

function parseSecurityHeadersResults() {
    const mdFile = path.join(REPORT_DIR, '04-speed-and-headers-report.md');
    if (fs.existsSync(mdFile)) {
        return fs.readFileSync(mdFile, 'utf-8');
    }
    return null;
}

function parseSecurityScanResults() {
    const mdFile = path.join(REPORT_DIR, '05-cve-and-security-scan-report.md');
    if (fs.existsSync(mdFile)) {
        return fs.readFileSync(mdFile, 'utf-8');
    }
    return null;
}

function generateSummaryReport(reports) {
    let md = '# Executive Summary Report\n\n';
    md += `**Generated:** ${TIMESTAMP}\n`;
    md += `**Test Run ID:** ${process.env.GITHUB_RUN_ID || 'local-' + Date.now()}\n\n`;

    md += '## Overall Status\n\n';
    md += '| Component | Status | Tests Run | Passed | Failed | Critical Issues |\n';
    md += '|-----------|--------|-----------|--------|--------|-----------------|\n';

    // Backend
    const backendMd = reports.backend;
    let backendStatus = '❓ UNKNOWN';
    let backendPassed = 0, backendFailed = 0, backendTotal = 0;
    if (backendMd) {
        const passedMatch = backendMd.match(/\| Passed \| (\d+) \|/);
        const failedMatch = backendMd.match(/\| Failed \| (\d+) \|/);
        const totalMatch = backendMd.match(/\| Total Tests \| (\d+) \|/);
        backendPassed = passedMatch ? parseInt(passedMatch[1]) : 0;
        backendFailed = failedMatch ? parseInt(failedMatch[1]) : 0;
        backendTotal = totalMatch ? parseInt(totalMatch[1]) : 0;
        backendStatus = backendFailed > 0 ? '❌ FAIL' : (backendTotal > 0 ? '✅ PASS' : '⏭️ SKIP');
    }
    md += `| Backend API (Pest) | ${backendStatus} | ${backendTotal} | ${backendPassed} | ${backendFailed} | ${backendFailed > 0 ? 'Yes' : 'No'} |\n`;

    // Frontend
    const frontendMd = reports.frontend;
    let frontendStatus = '❓ UNKNOWN';
    let frontendPassed = 0, frontendFailed = 0, frontendTotal = 0;
    if (frontendMd) {
        const passedMatch = frontendMd.match(/\| Passed \| (\d+) \|/);
        const failedMatch = frontendMd.match(/\| Failed \| (\d+) \|/);
        const totalMatch = frontendMd.match(/\| Total Tests \| (\d+) \|/);
        frontendPassed = passedMatch ? parseInt(passedMatch[1]) : 0;
        frontendFailed = failedMatch ? parseInt(failedMatch[1]) : 0;
        frontendTotal = totalMatch ? parseInt(totalMatch[1]) : 0;
        frontendStatus = frontendFailed > 0 ? '❌ FAIL' : (frontendTotal > 0 ? '✅ PASS' : '⏭️ SKIP');
    }
    md += `| Frontend E2E (Playwright) | ${frontendStatus} | ${frontendTotal} | ${frontendPassed} | ${frontendFailed} | ${frontendFailed > 0 ? 'Yes' : 'No'} |\n`;

    // Performance
    const perfMd = reports.performance;
    let perfStatus = '❓ UNKNOWN';
    if (perfMd) {
        if (perfMd.includes('EXCELLENT')) perfStatus = '✅ EXCELLENT';
        else if (perfMd.includes('ACCEPTABLE')) perfStatus = '🟡 ACCEPTABLE';
        else if (perfMd.includes('NEEDS IMPROVEMENT')) perfStatus = '🔴 NEEDS IMPROVEMENT';
        else perfStatus = '✅ PASS';
    }
    md += `| Performance (k6) | ${perfStatus} | - | - | - | ${perfStatus.includes('NEEDS') ? 'Yes' : 'No'} |\n`;

    // Security Headers
    const headersMd = reports.headers;
    let headersStatus = '❓ UNKNOWN';
    let criticalHeaders = 0;
    if (headersMd) {
        criticalHeaders = headersMd.split('\n').filter(l => l.includes('❌ FAIL') && l.includes('CRITICAL')).length;
        headersStatus = criticalHeaders > 0 ? '❌ FAIL' : (headersMd.includes('✅ PASS') ? '✅ PASS' : '⏭️ SKIP');
    }
    md += `| Security Headers | ${headersStatus} | - | - | - | ${criticalHeaders > 0 ? 'Yes' : 'No'} |\n`;

    // Security Scan
    const secMd = reports.security;
    let secStatus = '❓ UNKNOWN';
    let criticalVulns = 0, highVulns = 0, secrets = 0;
    if (secMd) {
        for (const m of secMd.matchAll(/\| Critical \| (\d+) \|/g)) criticalVulns += parseInt(m[1], 10);
        for (const m of secMd.matchAll(/\| High \| (\d+) \|/g)) highVulns += parseInt(m[1], 10);
        const secretMatch = secMd.match(/\| Potential Secrets Found \| (\d+) \|/) || secMd.match(/Secrets Found \| (\d+) \|/);
        secrets = secretMatch ? parseInt(secretMatch[1], 10) : 0;
        secStatus = (criticalVulns + highVulns + secrets) > 0 ? '⚠️ ISSUES FOUND' : '✅ CLEAN';
    }
    md += `| Security Scan (SCA/SAST/DAST) | ${secStatus} | - | - | - | ${(criticalVulns + highVulns + secrets) > 0 ? 'Yes' : 'No'} |\n`;

    md += '\n';

    // Production Readiness Score
    const totalTests = backendTotal + frontendTotal;
    const totalPassed = backendPassed + frontendPassed;
    const passRate = totalTests > 0 ? ((totalPassed / totalTests) * 100).toFixed(1) : 0;

    md += '## Production Readiness Assessment\n\n';
    md += '| Criteria | Status | Details |\n';
    md += '|----------|--------|---------|\n';
    md += `| Functional Tests | ${backendFailed + frontendFailed === 0 ? '✅ PASS' : '❌ FAIL'} | ${totalPassed}/${totalTests} tests passing (${passRate}%) |\n`;
    md += `| Performance | ${perfStatus.includes('EXCELLENT') || perfStatus.includes('ACCEPTABLE') ? '✅ PASS' : '❌ FAIL'} | ${perfStatus} |\n`;
    md += `| Security Headers | ${criticalHeaders === 0 ? '✅ PASS' : '❌ FAIL'} | ${criticalHeaders} critical header issues |\n`;
    md += `| Vulnerabilities | ${criticalVulns === 0 && highVulns === 0 ? '✅ PASS' : '❌ FAIL'} | ${criticalVulns} critical, ${highVulns} high |\n`;
    md += `| Secrets | ${secrets === 0 ? '✅ PASS' : '❌ FAIL'} | ${secrets} exposed secrets |\n`;

    const allPass = (backendFailed + frontendFailed === 0) &&
                    (perfStatus.includes('EXCELLENT') || perfStatus.includes('ACCEPTABLE')) &&
                    (criticalHeaders === 0) &&
                    (criticalVulns === 0 && highVulns === 0) &&
                    (secrets === 0);

    md += `\n## **Overall Verdict: ${allPass ? '🟢 READY FOR PRODUCTION' : '🔴 NOT READY FOR PRODUCTION'}**\n\n`;

    if (!allPass) {
        md += '### Blocking Issues\n\n';
        if (backendFailed > 0) md += `- **Backend**: ${backendFailed} test(s) failing\n`;
        if (frontendFailed > 0) md += `- **Frontend**: ${frontendFailed} test(s) failing\n`;
        if (criticalHeaders > 0) md += `- **Security Headers**: ${criticalHeaders} critical header(s) missing\n`;
        if (criticalVulns > 0) md += `- **Vulnerabilities**: ${criticalVulns} critical CVE(s) detected\n`;
        if (highVulns > 0) md += `- **Vulnerabilities**: ${highVulns} high-severity CVE(s) detected\n`;
        if (secrets > 0) md += `- **Secrets**: ${secrets} exposed secret(s) detected\n`;
        if (perfStatus.includes('NEEDS')) md += `- **Performance**: System does not meet latency/error thresholds\n`;
        md += '\n';
    }

    md += '## Priority Remediation\n\n';
    md += '| Priority | Issue | Action |\n';
    md += '|----------|-------|--------|\n';

    let priority = 1;
    if (secrets > 0) {
        md += `| P${priority++} | Exposed secrets in codebase | Rotate all exposed credentials immediately, remove from history |\n`;
    }
    if (criticalVulns > 0) {
        md += `| P${priority++} | Critical vulnerabilities | Update affected packages immediately (\`composer update\`/\`npm audit fix\`) |\n`;
    }
    if (backendFailed > 0) {
        md += `| P${priority++} | Backend test failures | Fix failing API tests, ensure auth/CRUD works correctly |\n`;
    }
    if (frontendFailed > 0) {
        md += `| P${priority++} | Frontend E2E failures | Fix failing user flows, check SWR error handling |\n`;
    }
    if (criticalHeaders > 0) {
        md += `| P${priority++} | Missing security headers | Implement CSP, HSTS, X-Frame-Options in Laravel/Next.js |\n`;
    }
    if (highVulns > 0) {
        md += `| P${priority++} | High-severity vulnerabilities | Schedule dependency updates within sprint |\n`;
    }
    if (perfStatus.includes('NEEDS')) {
        md += `| P${priority++} | Performance below threshold | Profile bottlenecks, add caching, optimize queries |\n`;
    }

    md += '\n---\n';
    md += `*Generated by generate-reports.js on ${TIMESTAMP}*\n`;

    return md;
}

function main() {
    console.log('📊 Generating consolidated reports...');
    ensureDir(REPORT_DIR);

    const reports = {
        backend: parsePestResults(),
        frontend: parsePlaywrightResults(),
        performance: parseK6Results(),
        headers: parseSecurityHeadersResults(),
        security: parseSecurityScanResults(),
    };

    // Write individual reports if parsed successfully
    for (const [name, content] of Object.entries(reports)) {
        if (content && REPORTS[name]) {
            fs.writeFileSync(REPORTS[name], content);
            console.log(`  ✅ ${name}: ${REPORTS[name]}`);
        } else {
            console.log(`  ⏭️ ${name}: No data available`);
        }
    }

    // Generate summary
    const summary = generateSummaryReport(reports);
    fs.writeFileSync(REPORTS.summary, summary);
    console.log(`  ✅ Summary: ${REPORTS.summary}`);

    console.log('\n📋 All reports generated in:', REPORT_DIR);
    fs.readdirSync(REPORT_DIR).forEach(f => console.log(`  - ${f}`));
}

main();