#!/bin/bash
# Master Test Orchestration Script
# Runs all test suites and generates consolidated Markdown reports

set -uo pipefail

# Configuration
PROJECT_ROOT="${PROJECT_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
export PROJECT_ROOT
BACKEND_DIR="${BACKEND_DIR:-${PROJECT_ROOT}/laravel}"
FRONTEND_DIR="${FRONTEND_DIR:-${PROJECT_ROOT}/nextjs}"
REPORT_DIR="${REPORT_DIR:-${PROJECT_ROOT}/report/testing}"
BACKEND_URL="${BACKEND_URL:-http://localhost:8000}"
FRONTEND_URL="${FRONTEND_URL:-http://localhost:3000}"

# Test flags (can be disabled via env)
RUN_BACKEND_TESTS="${RUN_BACKEND_TESTS:-true}"
RUN_FRONTEND_TESTS="${RUN_FRONTEND_TESTS:-true}"
RUN_PERFORMANCE_TESTS="${RUN_PERFORMANCE_TESTS:-true}"
RUN_SECURITY_HEADERS="${RUN_SECURITY_HEADERS:-true}"
RUN_SECURITY_SCAN="${RUN_SECURITY_SCAN:-true}"

TIMESTAMP=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
LOG_FILE="${REPORT_DIR}/test-run-${TIMESTAMP//[:.]/-}.log"

mkdir -p "${REPORT_DIR}"
mkdir -p "${PROJECT_ROOT}/test-results"

# Logging function
log() {
    echo "[$(date -u +"%H:%M:%S")] $*" | tee -a "${LOG_FILE}"
}

error() {
    echo "[$(date -u +"%H:%M:%S")] ❌ ERROR: $*" | tee -a "${LOG_FILE}"
}

success() {
    echo "[$(date -u +"%H:%M:%S")] ✅ $*" | tee -a "${LOG_FILE}"
}

warn() {
    echo "[$(date -u +"%H:%M:%S")] ⚠️  $*" | tee -a "${LOG_FILE}"
}

# Trap to ensure report generation even on failure
trap 'generate_final_report' EXIT

generate_final_report() {
    log "Generating final consolidated reports..."
    cd "${PROJECT_ROOT}"
    node scripts/generate-reports.js 2>&1 | tee -a "${LOG_FILE}" || warn "Report generation had issues"
}

# Check prerequisites
check_prerequisites() {
    log "Checking prerequisites..."

    local missing=()

    command -v php >/dev/null || missing+=("php")
    command -v composer >/dev/null || missing+=("composer")
    command -v node >/dev/null || missing+=("node")
    command -v npm >/dev/null || missing+=("npm")
    command -v k6 >/dev/null || warn "k6 not found (load test will be skipped)"
    command -v npx >/dev/null || missing+=("npx")

    if [[ ${#missing[@]} -gt 0 ]]; then
        error "Missing required tools: ${missing[*]}"
        echo "Install missing tools:"
        echo "  PHP: https://php.net/"
        echo "  Composer: https://getcomposer.org/"
        echo "  Node.js: https://nodejs.org/"
        echo "  k6: https://k6.io/docs/getting-started/installation/"
        exit 1
    fi

    # Optional tools
    command -v semgrep >/dev/null || warn "semgrep not found (SAST will be skipped)"
    command -v gitleaks >/dev/null || warn "gitleaks not found (secret scanning will be skipped)"
    command -v trivy >/dev/null || warn "trivy not found (additional CVE scanning skipped)"
    command -v docker >/dev/null || warn "docker not found (OWASP ZAP DAST will be skipped)"
    command -v lhci >/dev/null || warn "lhci not found (Lighthouse CI will be skipped)"

    success "Prerequisites check complete"
}

# Start required services
start_services() {
    log "Starting required services..."

    # Check if Laravel is running
    if ! curl -sf "${BACKEND_URL}/sanctum/csrf-cookie" >/dev/null; then
        warn "Laravel backend not detected at ${BACKEND_URL}"
        warn "Please start Laravel: cd laravel && php artisan serve"
    else
        success "Laravel backend is running"
    fi

    # Check if Next.js is running
    if ! curl -sf "${FRONTEND_URL}" >/dev/null; then
        warn "Next.js frontend not detected at ${FRONTEND_URL}"
        warn "Please start Next.js: cd nextjs && npm run dev"
    else
        success "Next.js frontend is running"
    fi
}

# 1. Backend Tests (Pest PHP)
run_backend_tests() {
    if [[ "${RUN_BACKEND_TESTS}" != "true" ]]; then
        log "Skipping backend tests (disabled)"
        return
    fi

    log "🧪 Running Backend Tests (Pest PHP)..."
    cd "${BACKEND_DIR}"

    # Pest is a dev dependency. pest 4 needs -W because it pins phpunit lower than Laravel's lock.
    if [[ ! -f vendor/bin/pest ]]; then
        log "Installing Pest..."
        composer require --dev "pestphp/pest:^4.7" pestphp/pest-plugin-laravel -W --no-interaction 2>&1 | tail -5
    fi

    # Sync suite into the Laravel app (phpunit.xml already defines a "Pest" testsuite)
    rm -rf tests/Pest && mkdir -p tests/Pest
    cp "${PROJECT_ROOT}/tests/Pest/api/"*.php tests/Pest/
    cp "${PROJECT_ROOT}/tests/Pest/Pest.php" tests/Pest.php

    ./vendor/bin/pest tests/Pest --log-junit="${PROJECT_ROOT}/test-results/pest-junit.xml" 2>&1 | tee -a "${LOG_FILE}" || true

    success "Backend tests completed"
}

# 2. Frontend E2E Tests (Playwright)
run_frontend_tests() {
    if [[ "${RUN_FRONTEND_TESTS}" != "true" ]]; then
        log "Skipping frontend tests (disabled)"
        return
    fi

    log "🎭 Running Frontend E2E Tests (Playwright)..."
    cd "${PROJECT_ROOT}/tests/E2E"

    if [[ ! -d node_modules/@playwright ]]; then
        log "Installing Playwright in tests/E2E..."
        npm install --no-audit --no-fund 2>&1 | tail -5
        npx playwright install chromium 2>&1 | tail -5
    fi

    BACKEND_URL="${BACKEND_URL}" FRONTEND_URL="${FRONTEND_URL}" \
        npx playwright test --project=chromium 2>&1 | tee -a "${LOG_FILE}" || true

    success "Frontend E2E tests completed"
}

# 3. Performance Tests (k6)
run_performance_tests() {
    if [[ "${RUN_PERFORMANCE_TESTS}" != "true" ]]; then
        log "Skipping performance tests (disabled)"
        return
    fi

    log "⚡ Running Performance Tests (k6)..."
    cd "${PROJECT_ROOT}"

    if ! command -v k6 >/dev/null; then
        warn "k6 not installed, skipping"
        return
    fi

    if [[ ! -f tests/Performance/load-test.js ]]; then
        warn "k6 load-test.js not found, skipping"
        return
    fi

    # Run k6 (it generates its own markdown report via handleSummary)
    k6 run \
        --env BACKEND_URL="${BACKEND_URL}" \
        --env FRONTEND_URL="${FRONTEND_URL}" \
        --out json=test-results/k6-results.json \
        tests/Performance/load-test.js 2>&1 | tee -a "${LOG_FILE}" || true

    success "Performance tests completed"
}

# 4. Security Headers Audit
run_security_headers() {
    if [[ "${RUN_SECURITY_HEADERS}" != "true" ]]; then
        log "Skipping security headers audit (disabled)"
        return
    fi

    log "🔒 Running Security Headers Audit..."
    cd "${PROJECT_ROOT}"

    if [[ -f tests/Security/security-headers-audit.sh ]]; then
        bash tests/Security/security-headers-audit.sh 2>&1 | tee -a "${LOG_FILE}" || true
    else
        warn "security-headers-audit.sh not found"
    fi

    success "Security headers audit completed"
}

# 5. Security Scan (SCA, SAST, Secrets, DAST)
run_security_scan() {
    if [[ "${RUN_SECURITY_SCAN}" != "true" ]]; then
        log "Skipping security scan (disabled)"
        return
    fi

    log "🕵️ Running Security Scan (SCA/SAST/Secrets/DAST)..."
    cd "${PROJECT_ROOT}"

    if [[ -f tests/Security/security-scan.sh ]]; then
        bash tests/Security/security-scan.sh 2>&1 | tee -a "${LOG_FILE}" || true
    else
        warn "security-scan.sh not found"
    fi

    success "Security scan completed"
}

# 6. Lighthouse CI (optional)
run_lighthouse() {
    if ! command -v lhci &> /dev/null; then
        log "Lighthouse CI not installed, skipping (install: npm install -g @lhci/cli)"
        return
    fi

    log "🏃 Running Lighthouse CI..."
    cd "${PROJECT_ROOT}/tests/Performance"
    mkdir -p "${PROJECT_ROOT}/test-results/lighthouse"
    lhci autorun --config="${PROJECT_ROOT}/tests/Performance/lighthouserc.json" 2>&1 | tee -a "${LOG_FILE}" || true

    success "Lighthouse CI completed"
}

# Main execution
main() {
    log "========================================="
    log "🚀 Starting Full Test Suite"
    log "========================================="
    log "Timestamp: ${TIMESTAMP}"
    log "Project: ${PROJECT_ROOT}"
    log "Reports: ${REPORT_DIR}"

    check_prerequisites
    start_services

    # Run all test suites (continue on failure)
    run_backend_tests
    run_frontend_tests
    run_performance_tests
    run_lighthouse
    run_security_headers
    run_security_scan

    log "========================================="
    log "✅ All Test Suites Completed"
    log "========================================="
    log "Reports available in: ${REPORT_DIR}"
    ls -la "${REPORT_DIR}"/*.md 2>/dev/null | while read line; do
        log "  $line"
    done
}

# Run main
main "$@"