# Frontend Speed & Security Headers Audit Report

**Generated:** 2026-12-06T14:54:34Z
**Backend URL:** http://localhost:8000
**Frontend URL:** http://localhost:3000

---

## Executive Summary

This report analyzes HTTP security headers, CORS configuration, Sanctum cookie settings,
curl response timing, and Lighthouse CI metrics (when available) for the Laravel + Next.js stack.

## Backend Security Headers (Laravel API)

| Header | Status | Value | Severity | Description |
|--------|--------|-------|----------|-------------|
| Content-Security-Policy | ✅ PASS | `default-src 'self'; img-src 'self' data:; style-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` | CRITICAL | Prevents XSS by controlling resource loading |
| X-Frame-Options | ✅ PASS | `DENY` | HIGH | Prevents clickjacking |
| X-Content-Type-Options | ✅ PASS | `nosniff` | HIGH | Prevents MIME type sniffing |
| Strict-Transport-Security | ✅ PASS | `max-age=63072000; includeSubDomains; preload` | CRITICAL | Enforces HTTPS (HSTS) |
| Referrer-Policy | ✅ PASS | `strict-origin-when-cross-origin` | MEDIUM | Controls referrer information |
| Permissions-Policy | ✅ PASS | `camera=(), microphone=(), geolocation=()` | MEDIUM | Controls browser features |
| Cross-Origin-Opener-Policy | ✅ PASS | `same-origin` | MEDIUM | Isolates browsing context |

## CORS Configuration

| Check | Status | Details | Severity | Description |
|-------|--------|---------|----------|-------------|
| Access-Control-Allow-Origin | ✅ PASS | `http://localhost:3000` | HIGH | Allows frontend origin |
| Access-Control-Allow-Credentials | ✅ PASS | `true` | HIGH | Allows cookies/credentials (Sanctum SPA mode) |
| Access-Control-Allow-Methods | ✅ PASS | `POST` | HIGH | Allows required methods |
| Access-Control-Allow-Headers | ✅ PASS | `Content-Type, X-XSRF-TOKEN` | HIGH | Allows CSRF header |
| Malicious Origin Rejection | ✅ PASS | Blocked (http://localhost:3000) | CRITICAL | Correctly rejects unknown origins |

## Sanctum Cookie & Auth Configuration

| Item | Status | Details | Severity | Description |
|------|--------|---------|----------|-------------|
| XSRF-TOKEN | ✅ PASS | Configured | HIGH | CSRF cookie (readable by JS when needed) |
| laravel-session | ✅ PASS | Configured | HIGH | Laravel session cookie (HttpOnly) |
| config/cors.php supports_credentials | ✅ PASS | `'supports_credentials'=>filter_var(env('CORS_SUPPORTS_CREDENTIALS',true),FILTER_VALIDATE_BOOLEAN),` | HIGH | Required for cookie/credential sharing |
| config/sanctum.php stateful | ✅ PASS | Configured via `SANCTUM_STATEFUL_DOMAINS` | HIGH | Stateful SPA domains list |
| config/session.php http_only | ✅ PASS | Configured via `SESSION_HTTP_ONLY` (default true) | HIGH | Prevents JS access to session cookie |

## Frontend Security Headers (Next.js)

| Header | Status | Value | Severity | Description |
|--------|--------|-------|----------|-------------|
| Content-Security-Policy | ✅ PASS | `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: http://localhost:8000 http://127.0.0.1:8000; font-src 'self' data:; connect-src 'self' http://localhost:8000 http://127.0.0.1:8000; media-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'` | CRITICAL | Next.js CSP header |
| X-Frame-Options | ✅ PASS | `DENY` | HIGH | Prevents framing |
| X-Content-Type-Options | ✅ PASS | `nosniff` | HIGH | Prevents MIME sniffing |
| Strict-Transport-Security | ✅ PASS | `max-age=63072000; includeSubDomains; preload` | CRITICAL | HSTS |
| Referrer-Policy | ✅ PASS | `strict-origin-when-cross-origin` | MEDIUM | Referrer control |
| Permissions-Policy | ✅ PASS | `camera=(), microphone=(), geolocation=()` | MEDIUM | Feature policy |

## Endpoint Timing Metrics (curl)

| Endpoint | DNS (ms) | Connect (ms) | TTFB (ms) | Total (ms) | HTTP Status |
|----------|----------|--------------|-----------|------------|-------------|
| Backend CSRF Cookie | 0.0 | 0.3 | 3.6 | 3.6 | ✅ 204 |
| Backend API Posts | 0.0 | 0.3 | 25.5 | 26.3 | ✅ 200 |
| Backend API User (unauth) | 0.0 | 0.3 | 3.2 | 3.3 | ✅ 401 |
| Frontend Login | 0.0 | 0.3 | 4.5 | 4.6 | ✅ 200 |
| Frontend Register | 0.0 | 0.3 | 4.1 | 4.2 | ✅ 200 |
| Frontend Public Posts | 0.0 | 0.3 | 4.7 | 5.0 | ✅ 200 |

## Lighthouse CI Performance & Audits

| URL | Performance | Accessibility | Best Practices | SEO | FCP | LCP | CLS |
|-----|-------------|---------------|----------------|-----|-----|-----|-----|
| http://localhost:3000/login | 100% | 96% | 96% | 100% | 0.3 s | 0.3 s | 0 |
| http://localhost:3000/login | 100% | 96% | 96% | 100% | 0.3 s | 0.3 s | 0 |
| http://localhost:3000/posts | 90% | 100% | 96% | 100% | 0.3 s | 1.8 s | 0.101 |
| http://localhost:3000/posts | 92% | 100% | 96% | 100% | 0.3 s | 1.5 s | 0.101 |
| http://localhost:3000/register | 100% | 96% | 96% | 100% | 0.3 s | 0.3 s | 0 |
| http://localhost:3000/register | 100% | 96% | 96% | 100% | 0.3 s | 0.3 s | 0 |

---

## Recommendations

- Add `Content-Security-Policy` and `Strict-Transport-Security` headers on edge/reverse proxy (and in [Caddyfile](file:///Users/hasansuryaman/garuda-cyber-test/laravel/docker/Caddyfile) / [next.config.ts](file:///Users/hasansuryaman/garuda-cyber-test/nextjs/next.config.ts) when HTTPS is terminated).
- Keep `SESSION_SECURE_COOKIE=true` in HTTPS production deployments.
- If migrating from Bearer token to SPA cookie auth, set `supports_credentials => true` in [cors.php](file:///Users/hasansuryaman/garuda-cyber-test/laravel/config/cors.php).

*Report generated by security-headers-audit.sh on 2026-12-06T14:54:34Z*
