#!/bin/bash
# Comprehensive Security Scanning Suite
# SCA (Dependency/CVE), SAST (Static Analysis), Secret Scanning, DAST (OWASP ZAP)

set -uo pipefail

PROJECT_ROOT="${PROJECT_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}"
BACKEND_DIR="${BACKEND_DIR:-${PROJECT_ROOT}/laravel}"
FRONTEND_DIR="${FRONTEND_DIR:-${PROJECT_ROOT}/nextjs}"
REPORT_DIR="${REPORT_DIR:-${PROJECT_ROOT}/report/testing}"
RESULTS_DIR="${RESULTS_DIR:-${PROJECT_ROOT}/test-results}"
BACKEND_URL="${BACKEND_URL:-http://localhost:8000}"
FRONTEND_URL="${FRONTEND_URL:-http://localhost:3000}"
TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
REPORT_FILE="${REPORT_DIR}/05-cve-and-security-scan-report.md"

mkdir -p "${REPORT_DIR}" "${RESULTS_DIR}" "${REPORT_DIR}/zap"

echo "🔒 Starting Comprehensive Security Scan..."
echo "Project: ${PROJECT_ROOT}"
echo "Report: ${REPORT_FILE}"

cat > "${REPORT_FILE}" << EOF
# Comprehensive Security Scan Report (SCA, SAST, Secrets & DAST)

**Generated:** ${TIMESTAMP}
**Project Root:** ${PROJECT_ROOT}
**Backend:** ${BACKEND_DIR} (Laravel)
**Frontend:** ${FRONTEND_DIR} (Next.js)
**Backend URL:** ${BACKEND_URL}
**Frontend URL:** ${FRONTEND_URL}

---

## 1. Dependency & CVE Scanning (SCA)

EOF

# --------------------------------------------
# 1A. Composer Audit
# --------------------------------------------
COMP_CRIT=0 COMP_HIGH=0 COMP_MED=0 COMP_LOW=0 COMP_TOTAL=0 COMP_ABANDONED=0
if command -v composer >/dev/null 2>&1; then
    echo "📦 Running composer audit..."
    cd "${BACKEND_DIR}"
    composer audit --format=json > "${RESULTS_DIR}/composer-audit.json" 2>/dev/null || true
    if [[ ! -s "${RESULTS_DIR}/composer-audit.json" ]]; then
        echo '{"advisories":{},"abandoned":[]}' > "${RESULTS_DIR}/composer-audit.json"
    fi

    read -r COMP_CRIT COMP_HIGH COMP_MED COMP_LOW COMP_TOTAL COMP_ABANDONED <<< "$(node -e '
      const fs = require("fs");
      const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
      const advObj = Array.isArray(d.advisories) ? {} : (d.advisories || {});
      const list = Object.values(advObj).flat();
      let c=0,h=0,m=0,l=0;
      for (const a of list) {
        const s = String(a.severity || "medium").toLowerCase();
        if (s === "critical") c++;
        else if (s === "high") h++;
        else if (s === "low") l++;
        else m++;
      }
      const ab = Array.isArray(d.abandoned) ? d.abandoned.length : Object.keys(d.abandoned || {}).length;
      console.log(`${c} ${h} ${m} ${l} ${list.length} ${ab}`);
    ' "${RESULTS_DIR}/composer-audit.json")"

    cat >> "${REPORT_FILE}" << EOF
### Composer Audit (PHP/Laravel)

| Metric | Count |
|--------|-------|
| Critical | ${COMP_CRIT} |
| High | ${COMP_HIGH} |
| Medium | ${COMP_MED} |
| Low | ${COMP_LOW} |
| **Total Advisories** | **${COMP_TOTAL}** |
| Abandoned Packages | ${COMP_ABANDONED} |

EOF
    if [[ "${COMP_TOTAL}" -gt 0 ]]; then
        echo "| Package | Severity | CVE | Affected Versions | Title |" >> "${REPORT_FILE}"
        echo "|---------|----------|-----|-------------------|-------|" >> "${REPORT_FILE}"
        node -e '
          const fs = require("fs");
          const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
          for (const [pkg, items] of Object.entries(d.advisories || {})) {
            for (const a of items) {
              console.log(`| ${pkg} | ${(a.severity || "medium").toUpperCase()} | ${a.cve || "N/A"} | ${a.affectedVersions || "*"} | ${String(a.title || "").replace(/\|/g, "\\|")} |`);
            }
          }
        ' "${RESULTS_DIR}/composer-audit.json" >> "${REPORT_FILE}"
        echo "" >> "${REPORT_FILE}"
    else
        echo "✅ No vulnerabilities found in Composer dependencies." >> "${REPORT_FILE}"
        echo "" >> "${REPORT_FILE}"
    fi
fi

# --------------------------------------------
# 1B. npm Audit
# --------------------------------------------
NPM_CRIT=0 NPM_HIGH=0 NPM_MOD=0 NPM_LOW=0 NPM_TOTAL=0
if command -v npm >/dev/null 2>&1; then
    echo "📦 Running npm audit..."
    cd "${FRONTEND_DIR}"
    npm audit --json > "${RESULTS_DIR}/npm-audit.json" 2>/dev/null || true
    if [[ ! -s "${RESULTS_DIR}/npm-audit.json" ]]; then
        echo '{"vulnerabilities":{},"metadata":{"vulnerabilities":{"critical":0,"high":0,"moderate":0,"low":0,"total":0}}}' > "${RESULTS_DIR}/npm-audit.json"
    fi

    read -r NPM_CRIT NPM_HIGH NPM_MOD NPM_LOW NPM_TOTAL <<< "$(node -e '
      const fs = require("fs");
      const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
      const v = d.metadata?.vulnerabilities || {};
      console.log(`${v.critical||0} ${v.high||0} ${v.moderate||0} ${v.low||0} ${v.total||0}`);
    ' "${RESULTS_DIR}/npm-audit.json")"

    cat >> "${REPORT_FILE}" << EOF
### npm Audit (Node.js/Next.js)

| Severity | Count |
|----------|-------|
| Critical | ${NPM_CRIT} |
| High | ${NPM_HIGH} |
| Moderate | ${NPM_MOD} |
| Low | ${NPM_LOW} |
| **Total** | **${NPM_TOTAL}** |

EOF
    if [[ "${NPM_TOTAL}" -gt 0 ]]; then
        echo "| Package | Severity | Range | Fix Available | Details |" >> "${REPORT_FILE}"
        echo "|---------|----------|-------|---------------|---------|" >> "${REPORT_FILE}"
        node -e '
          const fs = require("fs");
          const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
          for (const [pkg, v] of Object.entries(d.vulnerabilities || {})) {
            if (v.severity === "info") continue;
            const via = Array.isArray(v.via) ? v.via.find(x => typeof x === "object") : null;
            const fix = typeof v.fixAvailable === "object" ? `${v.fixAvailable.name}@${v.fixAvailable.version}` : String(!!v.fixAvailable);
            console.log(`| ${pkg} | ${String(v.severity).toUpperCase()} | ${v.range || "*"} | ${fix} | ${via?.title || pkg} |`);
          }
        ' "${RESULTS_DIR}/npm-audit.json" | head -30 >> "${REPORT_FILE}"
        echo "" >> "${REPORT_FILE}"
    else
        echo "✅ No vulnerabilities found in npm dependencies." >> "${REPORT_FILE}"
        echo "" >> "${REPORT_FILE}"
    fi
fi

# --------------------------------------------
# 1C. Trivy Filesystem Scan
# --------------------------------------------
TRIVY_COUNT=0
if command -v trivy >/dev/null 2>&1; then
    echo "📦 Running Trivy filesystem scan..."
    trivy fs --scanners vuln --skip-dirs "${BACKEND_DIR}/vendor,${FRONTEND_DIR}/node_modules,${FRONTEND_DIR}/.next,${PROJECT_ROOT}/tests/E2E/node_modules" \
        --format json --output "${RESULTS_DIR}/trivy-results.json" "${PROJECT_ROOT}" 2>/dev/null || true

    if [[ -s "${RESULTS_DIR}/trivy-results.json" ]]; then
        TRIVY_COUNT=$(node -e '
          const fs = require("fs");
          const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
          let n = 0;
          for (const r of d.Results || []) n += (r.Vulnerabilities || []).length;
          console.log(n);
        ' "${RESULTS_DIR}/trivy-results.json" || echo 0)

        echo "### Trivy Filesystem Scan" >> "${REPORT_FILE}"
        echo "" >> "${REPORT_FILE}"
        echo "- **Total CVEs detected across lockfiles:** ${TRIVY_COUNT}" >> "${REPORT_FILE}"
        if [[ "${TRIVY_COUNT}" -gt 0 ]]; then
            echo "" >> "${REPORT_FILE}"
            echo "| Package | Installed | Fixed Version | Severity | CVE |" >> "${REPORT_FILE}"
            echo "|---------|-----------|---------------|----------|-----|" >> "${REPORT_FILE}"
            node -e '
              const fs = require("fs");
              const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
              const rows = [];
              for (const r of d.Results || []) {
                for (const v of r.Vulnerabilities || []) {
                  rows.push(`| ${v.PkgName} | ${v.InstalledVersion} | ${v.FixedVersion || "N/A"} | ${v.Severity} | ${v.VulnerabilityID} |`);
                }
              }
              console.log(rows.slice(0, 30).join("\n"));
            ' "${RESULTS_DIR}/trivy-results.json" >> "${REPORT_FILE}"
        fi
        echo "" >> "${REPORT_FILE}"
    fi
fi

# --------------------------------------------
# 2. SAST - Semgrep
# --------------------------------------------
cat >> "${REPORT_FILE}" << 'EOF'
## 2. Static Application Security Testing (SAST - Semgrep)

EOF

SEMGREP_COUNT=0
if command -v semgrep >/dev/null 2>&1; then
    echo "🔍 Running Semgrep..."
    semgrep scan \
        --config=p/laravel \
        --config=p/nextjs \
        --config=p/react \
        --config=p/owasp-top-ten \
        --exclude=vendor \
        --exclude=node_modules \
        --exclude=.next \
        --exclude=test-results \
        --exclude=report \
        --exclude=tests \
        --json \
        --output="${RESULTS_DIR}/semgrep-results.json" \
        "${BACKEND_DIR}" "${FRONTEND_DIR}" 2>/dev/null || true

    if [[ -s "${RESULTS_DIR}/semgrep-results.json" ]]; then
        SEMGREP_COUNT=$(node -e '
          const fs = require("fs");
          const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
          console.log((d.results || []).length);
        ' "${RESULTS_DIR}/semgrep-results.json" || echo 0)

        echo "| Metric | Count |" >> "${REPORT_FILE}"
        echo "|--------|-------|" >> "${REPORT_FILE}"
        echo "| Total Findings | ${SEMGREP_COUNT} |" >> "${REPORT_FILE}"
        echo "" >> "${REPORT_FILE}"

        if [[ "${SEMGREP_COUNT}" -gt 0 ]]; then
            echo "| Severity | Rule | File | Line | Message |" >> "${REPORT_FILE}"
            echo "|----------|------|------|------|---------|" >> "${REPORT_FILE}"
            node -e '
              const fs = require("fs");
              const path = require("path");
              const root = process.argv[2];
              const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
              for (const r of (d.results || []).slice(0, 30)) {
                const rel = path.relative(root, r.path || "");
                const msg = String(r.extra?.message || "").replace(/\s+/g, " ").replace(/\|/g, "\\|").slice(0, 120);
                console.log(`| ${r.extra?.severity || "INFO"} | ${r.check_id} | ${rel} | ${r.start?.line || 0} | ${msg} |`);
              }
            ' "${RESULTS_DIR}/semgrep-results.json" "${PROJECT_ROOT}" >> "${REPORT_FILE}"
            echo "" >> "${REPORT_FILE}"
        else
            echo "✅ No SAST findings detected." >> "${REPORT_FILE}"
            echo "" >> "${REPORT_FILE}"
        fi
    else
        echo "⚠️ Semgrep produced no JSON output (offline or ruleset fetch issue)." >> "${REPORT_FILE}"
        echo "" >> "${REPORT_FILE}"
    fi
else
    echo "⚠️ Semgrep not installed." >> "${REPORT_FILE}"
    echo "" >> "${REPORT_FILE}"
fi

# --------------------------------------------
# 3. Secret Scanning - Gitleaks
# --------------------------------------------
cat >> "${REPORT_FILE}" << 'EOF'
## 3. Secret & Credential Leak Scanning (Gitleaks)

EOF

GITLEAKS_COUNT=0
if command -v gitleaks >/dev/null 2>&1; then
    echo "🔐 Running Gitleaks..."
    gitleaks detect \
        --source="${PROJECT_ROOT}" \
        --config="${PROJECT_ROOT}/.gitleaks.toml" \
        --no-git \
        --report-format=json \
        --report-path="${RESULTS_DIR}/gitleaks-results.json" \
        2>/dev/null || true

    if [[ -s "${RESULTS_DIR}/gitleaks-results.json" ]]; then
        GITLEAKS_COUNT=$(node -e '
          const fs = require("fs");
          const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
          console.log(Array.isArray(d) ? d.length : 0);
        ' "${RESULTS_DIR}/gitleaks-results.json" || echo 0)
    fi

    echo "| Metric | Count |" >> "${REPORT_FILE}"
    echo "|--------|-------|" >> "${REPORT_FILE}"
    echo "| Potential Secrets Found | ${GITLEAKS_COUNT} |" >> "${REPORT_FILE}"
    echo "" >> "${REPORT_FILE}"

    if [[ "${GITLEAKS_COUNT}" -gt 0 ]]; then
        echo "| Rule | File | Line |" >> "${REPORT_FILE}"
        echo "|------|------|------|" >> "${REPORT_FILE}"
        node -e '
          const fs = require("fs");
          const path = require("path");
          const root = process.argv[2];
          const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
          for (const item of d.slice(0, 30)) {
            console.log(`| ${item.RuleID} | ${path.relative(root, item.File || "")} | ${item.StartLine || 0} |`);
          }
        ' "${RESULTS_DIR}/gitleaks-results.json" "${PROJECT_ROOT}" >> "${REPORT_FILE}"
        echo "" >> "${REPORT_FILE}"
    else
        echo "✅ No leaked secrets detected by Gitleaks." >> "${REPORT_FILE}"
        echo "" >> "${REPORT_FILE}"
    fi
else
    echo "⚠️ Gitleaks not installed." >> "${REPORT_FILE}"
    echo "" >> "${REPORT_FILE}"
fi

# --------------------------------------------
# 4. DAST - OWASP ZAP Baseline Scan
# --------------------------------------------
cat >> "${REPORT_FILE}" << 'EOF'
## 4. Dynamic Application Security Testing (DAST - OWASP ZAP)

EOF

ZAP_BACKEND_URL="${BACKEND_URL/localhost/host.docker.internal}"
ZAP_BACKEND_URL="${ZAP_BACKEND_URL/127.0.0.1/host.docker.internal}"
ZAP_FRONTEND_URL="${FRONTEND_URL/localhost/host.docker.internal}"
ZAP_FRONTEND_URL="${ZAP_FRONTEND_URL/127.0.0.1/host.docker.internal}"

if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
    echo "🕷️ Running OWASP ZAP Baseline Scan (Backend + Frontend)..."
    docker run --rm --add-host=host.docker.internal:host-gateway \
        -v "${REPORT_DIR}/zap:/zap/wrk/:rw" \
        ghcr.io/zaproxy/zaproxy:stable \
        zap-baseline.py \
        -t "${ZAP_BACKEND_URL}/api/posts" \
        -J zap-report-backend.json \
        -r zap-report-backend.html \
        -m 1 -I \
        > "${REPORT_DIR}/zap/zap-backend.log" 2>&1 || true

    docker run --rm --add-host=host.docker.internal:host-gateway \
        -v "${REPORT_DIR}/zap:/zap/wrk/:rw" \
        ghcr.io/zaproxy/zaproxy:stable \
        zap-baseline.py \
        -t "${ZAP_FRONTEND_URL}/login" \
        -J zap-report-frontend.json \
        -r zap-report-frontend.html \
        -m 1 -I \
        > "${REPORT_DIR}/zap/zap-frontend.log" 2>&1 || true

    for target in backend frontend; do
        JSON_FILE="${REPORT_DIR}/zap/zap-report-${target}.json"
        if [[ -s "${JSON_FILE}" ]]; then
            echo "### OWASP ZAP - ${target}" >> "${REPORT_FILE}"
            echo "" >> "${REPORT_FILE}"
            node -e '
              const fs = require("fs");
              const d = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
              const alerts = (d.site || []).flatMap(s => s.alerts || []);
              console.log(`Total alert types: **${alerts.length}**\n`);
              if (alerts.length > 0) {
                console.log("| Risk | Alert | Instances | Solution |");
                console.log("|------|-------|-----------|----------|");
                const map = { "3": "🔴 High", "2": "🟡 Medium", "1": "🟢 Low", "0": "ℹ️ Info" };
                for (const a of alerts.slice(0, 20)) {
                  const sol = String(a.solution || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").replace(/\|/g, "\\|").slice(0, 90);
                  console.log(`| ${map[a.riskcode] || a.riskdesc} | ${String(a.name).replace(/\|/g, "\\|")} | ${a.count || (a.instances || []).length} | ${sol} |`);
                }
              }
            ' "${JSON_FILE}" >> "${REPORT_FILE}"
            echo "" >> "${REPORT_FILE}"
        else
            echo "### OWASP ZAP - ${target}" >> "${REPORT_FILE}"
            echo "⚠️ ZAP scan did not produce \`zap-report-${target}.json\` (check \`report/testing/zap/zap-${target}.log\`)." >> "${REPORT_FILE}"
            echo "" >> "${REPORT_FILE}"
        fi
    done
else
    echo "⚠️ Docker daemon unavailable; OWASP ZAP scan skipped." >> "${REPORT_FILE}"
    echo "" >> "${REPORT_FILE}"
fi

# --------------------------------------------
# Summary Table
# --------------------------------------------
cat >> "${REPORT_FILE}" << EOF
---

## Consolidated Security Summary

| Category | Tool | Findings |
|----------|------|----------|
| Backend SCA | Composer Audit | ${COMP_TOTAL} advisories (${COMP_CRIT} critical, ${COMP_HIGH} high) |
| Frontend SCA | npm Audit | ${NPM_TOTAL} vulnerabilities (${NPM_CRIT} critical, ${NPM_HIGH} high) |
| Filesystem CVE | Trivy | ${TRIVY_COUNT} CVEs |
| SAST | Semgrep | ${SEMGREP_COUNT} findings |
| Secrets | Gitleaks | ${GITLEAKS_COUNT} findings |

*Report generated by security-scan.sh on ${TIMESTAMP}*
EOF

echo "✅ Security Scan Complete! Report saved to: ${REPORT_FILE}"
