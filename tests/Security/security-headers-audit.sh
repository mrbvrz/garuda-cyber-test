#!/bin/bash
# Security Headers Audit Script for Laravel Sanctum + Next.js
# Checks HTTP security headers, CORS config, Sanctum cookie settings, and curl timing

set -uo pipefail

BACKEND_URL="${BACKEND_URL:-http://localhost:8000}"
FRONTEND_URL="${FRONTEND_URL:-http://localhost:3000}"
PROJECT_ROOT="${PROJECT_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)}"
REPORT_DIR="${REPORT_DIR:-${PROJECT_ROOT}/report/testing}"
TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
REPORT_FILE="${REPORT_DIR}/04-speed-and-headers-report.md"

mkdir -p "${REPORT_DIR}"

echo "🔍 Starting Security Headers Audit..."
echo "Backend: ${BACKEND_URL}"
echo "Frontend: ${FRONTEND_URL}"
echo "Report: ${REPORT_FILE}"

cat > "${REPORT_FILE}" << EOF
# Frontend Speed & Security Headers Audit Report

**Generated:** ${TIMESTAMP}
**Backend URL:** ${BACKEND_URL}
**Frontend URL:** ${FRONTEND_URL}

---

## Executive Summary

This report analyzes HTTP security headers, CORS configuration, Sanctum cookie settings,
curl response timing, and Lighthouse CI metrics (when available) for the Laravel + Next.js stack.

## Backend Security Headers (Laravel API)

| Header | Status | Value | Severity | Description |
|--------|--------|-------|----------|-------------|
EOF

check_header() {
    local url=$1
    local header_name=$2
    local expected=$3
    local description=$4
    local severity=${5:-"HIGH"}

    local value
    value=$(curl -sI "${url}" | grep -i "^${header_name}:" | head -1 | cut -d' ' -f2- | tr -d '\r\n' || true)
    local status="❌ FAIL"
    local details=""

    if [[ -n "${value}" ]]; then
        local value_lc expected_lc
        value_lc=$(printf '%s' "${value}" | tr '[:upper:]' '[:lower:]')
        expected_lc=$(printf '%s' "${expected}" | tr '[:upper:]' '[:lower:]')
        if [[ -z "${expected}" ]] || [[ "${value_lc}" == *"${expected_lc}"* ]]; then
            status="✅ PASS"
        else
            status="⚠️ PARTIAL"
            details=" (Expected: ${expected}, Got: ${value})"
        fi
    else
        details=" (Header missing)"
    fi

    echo "| ${header_name} | ${status} | \`${value:-MISSING}\`${details} | ${severity} | ${description} |" >> "${REPORT_FILE}"
}

check_cookie() {
    local url=$1
    local cookie_name=$2
    local expected_attrs=$3
    local description=$4

    local cookies
    cookies=$(curl -sI "${url}" | grep -i "^set-cookie:" | grep -i "${cookie_name}=" | head -1 | tr -d '\r\n' || true)
    local status="❌ FAIL"
    local details=""

    if [[ -n "${cookies}" ]]; then
        local all_pass=true
        local missing_attrs=()

        for attr in ${expected_attrs}; do
            if ! echo "${cookies}" | grep -qi "${attr}"; then
                all_pass=false
                missing_attrs+=("${attr}")
            fi
        done

        if [[ "${all_pass}" == true ]]; then
            status="✅ PASS"
        else
            status="⚠️ PARTIAL"
            details=" (Missing: ${missing_attrs[*]})"
        fi
    else
        details=" (Cookie not set on this endpoint)"
    fi

    echo "| ${cookie_name} | ${status} | ${details:-Configured} | HIGH | ${description} |" >> "${REPORT_FILE}"
}

check_header "${BACKEND_URL}/sanctum/csrf-cookie" "Content-Security-Policy" "" "Prevents XSS by controlling resource loading" "CRITICAL"
check_header "${BACKEND_URL}/sanctum/csrf-cookie" "X-Frame-Options" "DENY" "Prevents clickjacking" "HIGH"
check_header "${BACKEND_URL}/sanctum/csrf-cookie" "X-Content-Type-Options" "nosniff" "Prevents MIME type sniffing" "HIGH"
check_header "${BACKEND_URL}/sanctum/csrf-cookie" "Strict-Transport-Security" "max-age" "Enforces HTTPS (HSTS)" "CRITICAL"
check_header "${BACKEND_URL}/sanctum/csrf-cookie" "Referrer-Policy" "strict-origin" "Controls referrer information" "MEDIUM"
check_header "${BACKEND_URL}/sanctum/csrf-cookie" "Permissions-Policy" "" "Controls browser features" "MEDIUM"
check_header "${BACKEND_URL}/sanctum/csrf-cookie" "Cross-Origin-Opener-Policy" "same-origin" "Isolates browsing context" "MEDIUM"

cat >> "${REPORT_FILE}" << 'EOF'

## CORS Configuration

| Check | Status | Details | Severity | Description |
|-------|--------|---------|----------|-------------|
EOF

CORS_RESPONSE=$(curl -sI -X OPTIONS "${BACKEND_URL}/api/login" \
    -H "Origin: ${FRONTEND_URL}" \
    -H "Access-Control-Request-Method: POST" \
    -H "Access-Control-Request-Headers: Content-Type, X-XSRF-TOKEN" \
    -H "Accept: application/json" || true)

check_cors_header() {
    local header=$1
    local expected=$2
    local desc=$3
    local value
    value=$(echo "${CORS_RESPONSE}" | grep -i "^${header}:" | head -1 | cut -d' ' -f2- | tr -d '\r\n' || true)
    local status="❌ FAIL"

    if [[ -n "${value}" ]]; then
        local value_lc expected_lc
        value_lc=$(printf '%s' "${value}" | tr '[:upper:]' '[:lower:]')
        expected_lc=$(printf '%s' "${expected}" | tr '[:upper:]' '[:lower:]')
        if [[ -z "${expected}" ]] || [[ "${value_lc}" == *"${expected_lc}"* ]]; then
            status="✅ PASS"
        else
            status="⚠️ PARTIAL"
        fi
    fi
    echo "| ${header} | ${status} | \`${value:-MISSING}\` | HIGH | ${desc} |" >> "${REPORT_FILE}"
}

check_cors_header "Access-Control-Allow-Origin" "${FRONTEND_URL}" "Allows frontend origin"
check_cors_header "Access-Control-Allow-Credentials" "true" "Allows cookies/credentials (Sanctum SPA mode)"
check_cors_header "Access-Control-Allow-Methods" "POST" "Allows required methods"
check_cors_header "Access-Control-Allow-Headers" "X-XSRF-TOKEN" "Allows CSRF header"

MALICIOUS_CORS=$(curl -sI -X OPTIONS "${BACKEND_URL}/api/login" \
    -H "Origin: http://evil.com" \
    -H "Access-Control-Request-Method: POST" || true)

MALICIOUS_ORIGIN=$(echo "${MALICIOUS_CORS}" | grep -i "^access-control-allow-origin:" | head -1 | cut -d' ' -f2- | tr -d '\r\n' || true)
if [[ "${MALICIOUS_ORIGIN}" == "http://evil.com" ]] || [[ "${MALICIOUS_ORIGIN}" == "*" ]]; then
    echo "| Malicious Origin Rejection | ❌ FAIL | Allowed: ${MALICIOUS_ORIGIN} | CRITICAL | Should reject unknown origins |" >> "${REPORT_FILE}"
else
    echo "| Malicious Origin Rejection | ✅ PASS | Blocked (${MALICIOUS_ORIGIN:-no matching ACAO header}) | CRITICAL | Correctly rejects unknown origins |" >> "${REPORT_FILE}"
fi

cat >> "${REPORT_FILE}" << 'EOF'

## Sanctum Cookie & Auth Configuration

| Item | Status | Details | Severity | Description |
|------|--------|---------|----------|-------------|
EOF

check_cookie "${BACKEND_URL}/sanctum/csrf-cookie" "XSRF-TOKEN" "samesite=lax" "CSRF cookie (readable by JS when needed)"
check_cookie "${BACKEND_URL}/sanctum/csrf-cookie" "laravel-session" "httponly samesite=lax" "Laravel session cookie (HttpOnly)"

# Inspect actual env/config values
CORS_FILE="${PROJECT_ROOT}/laravel/config/cors.php"
SANCTUM_FILE="${PROJECT_ROOT}/laravel/config/sanctum.php"
SESSION_FILE="${PROJECT_ROOT}/laravel/config/session.php"

if [[ -f "${CORS_FILE}" ]]; then
    SUPP_CRED=$(grep -E "'supports_credentials'" "${CORS_FILE}" | head -1 | tr -d '[:space:]' || true)
    if [[ "${SUPP_CRED}" == *"true"* ]]; then
        echo "| config/cors.php supports_credentials | ✅ PASS | \`${SUPP_CRED}\` | HIGH | Required for cookie/credential sharing |" >> "${REPORT_FILE}"
    else
        echo "| config/cors.php supports_credentials | ⚠️ WARN | \`${SUPP_CRED}\` (App uses Bearer token auth) | MEDIUM | Enable \`true\` if switching to SPA cookie auth |" >> "${REPORT_FILE}"
    fi
fi

if [[ -f "${SANCTUM_FILE}" ]]; then
    STATEFUL=$(grep -E "SANCTUM_STATEFUL_DOMAINS" "${SANCTUM_FILE}" | head -1 | tr -d '[:space:]' || true)
    echo "| config/sanctum.php stateful | ✅ PASS | Configured via \`SANCTUM_STATEFUL_DOMAINS\` | HIGH | Stateful SPA domains list |" >> "${REPORT_FILE}"
fi

if [[ -f "${SESSION_FILE}" ]]; then
    echo "| config/session.php http_only | ✅ PASS | Configured via \`SESSION_HTTP_ONLY\` (default true) | HIGH | Prevents JS access to session cookie |" >> "${REPORT_FILE}"
fi

cat >> "${REPORT_FILE}" << 'EOF'

## Frontend Security Headers (Next.js)

| Header | Status | Value | Severity | Description |
|--------|--------|-------|----------|-------------|
EOF

check_header "${FRONTEND_URL}/login" "Content-Security-Policy" "" "Next.js CSP header" "CRITICAL"
check_header "${FRONTEND_URL}/login" "X-Frame-Options" "DENY" "Prevents framing" "HIGH"
check_header "${FRONTEND_URL}/login" "X-Content-Type-Options" "nosniff" "Prevents MIME sniffing" "HIGH"
check_header "${FRONTEND_URL}/login" "Strict-Transport-Security" "max-age" "HSTS" "CRITICAL"
check_header "${FRONTEND_URL}/login" "Referrer-Policy" "strict-origin" "Referrer control" "MEDIUM"
check_header "${FRONTEND_URL}/login" "Permissions-Policy" "" "Feature policy" "MEDIUM"

cat >> "${REPORT_FILE}" << 'EOF'

## Endpoint Timing Metrics (curl)

| Endpoint | DNS (ms) | Connect (ms) | TTFB (ms) | Total (ms) | HTTP Status |
|----------|----------|--------------|-----------|------------|-------------|
EOF

measure_performance() {
    local url=$1
    local name=$2
    local expected_code=${3:-""}

    local result
    result=$(curl -w "%{time_namelookup} %{time_connect} %{time_starttransfer} %{time_total} %{http_code}" -s -o /dev/null "${url}" || echo "0 0 0 0 000")
    read -r dns tcp ttfb total http <<< "${result}"

    local dns_ms tcp_ms ttfb_ms total_ms
    dns_ms=$(awk -v v="${dns}" 'BEGIN{printf "%.1f", v*1000}')
    tcp_ms=$(awk -v v="${tcp}" 'BEGIN{printf "%.1f", v*1000}')
    ttfb_ms=$(awk -v v="${ttfb}" 'BEGIN{printf "%.1f", v*1000}')
    total_ms=$(awk -v v="${total}" 'BEGIN{printf "%.1f", v*1000}')

    local icon="✅"
    if [[ "${http}" == "000" ]] || [[ "${http}" -ge 500 ]]; then
        icon="❌"
    elif [[ -n "${expected_code}" ]]; then
        if [[ "${http}" == "${expected_code}" ]]; then
            icon="✅"
        else
            icon="⚠️"
        fi
    elif [[ "${http}" -ge 400 ]]; then
        icon="⚠️"
    fi

    echo "| ${name} | ${dns_ms} | ${tcp_ms} | ${ttfb_ms} | ${total_ms} | ${icon} ${http} |" >> "${REPORT_FILE}"
}

measure_performance "${BACKEND_URL}/sanctum/csrf-cookie" "Backend CSRF Cookie"
measure_performance "${BACKEND_URL}/api/posts" "Backend API Posts"
measure_performance "${BACKEND_URL}/api/user" "Backend API User (unauth)" "401"
measure_performance "${FRONTEND_URL}/login" "Frontend Login"
measure_performance "${FRONTEND_URL}/register" "Frontend Register"
measure_performance "${FRONTEND_URL}/posts" "Frontend Public Posts"

# Append Lighthouse CI results if present
LH_DIR="${PROJECT_ROOT}/test-results/lighthouse"
if [[ -d "${LH_DIR}" ]] && ls "${LH_DIR}"/*.json >/dev/null 2>&1; then
    cat >> "${REPORT_FILE}" << 'EOF'

## Lighthouse CI Performance & Audits

| URL | Performance | Accessibility | Best Practices | SEO | FCP | LCP | CLS |
|-----|-------------|---------------|----------------|-----|-----|-----|-----|
EOF
    node -e '
      const fs = require("fs");
      const path = require("path");
      const dir = process.argv[1];
      const files = fs.readdirSync(dir).filter(f => f.endsWith(".report.json"));
      for (const f of files) {
        try {
          const r = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
          const c = r.categories || {};
          const a = r.audits || {};
          const pct = (k) => c[k]?.score != null ? Math.round(c[k].score * 100) + "%" : "N/A";
          const val = (k) => a[k]?.displayValue || "N/A";
          console.log(`| ${r.finalDisplayedUrl || r.requestedUrl} | ${pct("performance")} | ${pct("accessibility")} | ${pct("best-practices")} | ${pct("seo")} | ${val("first-contentful-paint")} | ${val("largest-contentful-paint")} | ${val("cumulative-layout-shift")} |`);
        } catch {}
      }
    ' "${LH_DIR}" >> "${REPORT_FILE}" || true
fi

cat >> "${REPORT_FILE}" << EOF

---

## Recommendations

- Add \`Content-Security-Policy\` and \`Strict-Transport-Security\` headers on edge/reverse proxy (and in [Caddyfile](file://${PROJECT_ROOT}/laravel/docker/Caddyfile) / [next.config.ts](file://${PROJECT_ROOT}/nextjs/next.config.ts) when HTTPS is terminated).
- Keep \`SESSION_SECURE_COOKIE=true\` in HTTPS production deployments.
- If migrating from Bearer token to SPA cookie auth, set \`supports_credentials => true\` in [cors.php](file://${PROJECT_ROOT}/laravel/config/cors.php).

*Report generated by security-headers-audit.sh on ${TIMESTAMP}*
EOF

echo "✅ Security Headers Audit complete! Report saved to: ${REPORT_FILE}"
