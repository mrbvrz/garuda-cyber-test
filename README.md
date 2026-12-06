# HSR Blog — Garuda Cyber Technical Test

Full-stack decoupled blog and editorial workspace built with **Laravel 13 REST API (Sanctum + FrankenPHP Octane + PostgreSQL 16)** and **Next.js 16 App Router (TypeScript + Tailwind CSS 4 + DaisyUI 5 + SWR) behind Caddy 2**, backed by an automated testing, load benchmarking, and security verification suite.

---

## 🏗️ Architecture

Complete repository folder map:

```text
garuda-cyber-test/
├── .agents/                         # AI coding agent instructions & workspace skills
│   ├── rules/                       # Project engineering guardrails
│   └── skills/                      # Installed component & workflow skills (daisyui, hugeicons)
├── laravel/                         # Backend REST API (Laravel 13 + Sanctum + FrankenPHP Octane)
│   ├── app/
│   │   ├── Console/Commands/        # Scheduled article publisher (`posts:publish-scheduled`)
│   │   ├── Http/                    # Controllers/Api, FormRequests, Resources
│   │   ├── Mail/                    # Registration pending, invitation, approval & reset mailers
│   │   ├── Models/                  # User, Post (UUID), PostDailyView, ActivityLog, PersonalAccessToken
│   │   ├── Policies/                # Ownership enforcement (`PostPolicy`)
│   │   └── Support/                 # Multi-key `AuthRateLimiter`
│   ├── bootstrap/                   # Framework bootstrap & RFC 9457 JSON exception handlers
│   ├── config/                      # Database (`pgsql`/`DB_URL`/`DATABASE_URL`), CORS, Sanctum, Mail
│   ├── database/
│   │   ├── factories/               # Model factories
│   │   ├── migrations/              # 6 canonical schema migrations
│   │   └── seeders/                 # `DatabaseSeeder`, `PostSeeder` & bundled `assets/` (avatars + real photos)
│   ├── docker/                      # FrankenPHP `Caddyfile` & `php.ini` (OPcache + APCu)
│   ├── public/                      # Public entry & `storage` symlink target
│   ├── resources/                   # Blade email templates & assets
│   ├── routes/                      # `api.php` & `console.php` (every-minute scheduler)
│   ├── storage/                     # Public upload disk (`uploads/avatar/`, `uploads/artikel/{uuid}/`) & logs
│   └── tests/                       # PHPUnit (`Feature/`, `Unit/`) & synced `Pest/` suite
├── nextjs/                          # Frontend App (Next.js 16 App Router + Tailwind 4 + DaisyUI 5 + SWR)
│   ├── docker/                      # Caddy 2 standalone server config & security headers
│   ├── public/                      # Static editorial artwork & audio cues
│   └── src/
│       ├── app/                     # `(auth)/`, `dashboard/`, `posts/`, `tentang/`, `page.tsx`, `globals.css`
│       ├── components/              # Navbar, Footer, Recharts analytics, DataTable, Modals, Tiptap editor, UI
│       ├── fonts/                   # Local display & UI font assets
│       └── lib/                     # `api.ts`, `auth.ts`, `swr.ts`, `validations.ts`, `types.ts`
├── report/                          # Technical documentation, SVG ERDs, UI gallery & QA reports
│   ├── diagrams/                    # Rendered SVG diagrams + editable HTML sources (`system-architecture`, `login-sequence`, `post-authorization`, `erd-*`)
│   ├── screenshots/                 # Captured UI & email screens (`01-home.png` .. `17-email-password-reset.png`)
│   ├── testing/                     # Generated test, load, Lighthouse & ZAP security reports
│   │   └── zap/                     # OWASP ZAP JSON/HTML/log baseline scan artifacts
│   ├── auth-hardening-report.md     # Auth architecture, rate limits & evaluator credentials list
│   ├── database-schema-report.md    # Full 13-table PostgreSQL schema guide & SVG ERDs
│   └── ui-screenshots.md            # Visual showcase of 14 application routes & 3 email templates
├── scripts/
│   ├── run-all-tests.sh             # Master test orchestrator -> outputs to `/report/testing`
│   └── generate-reports.js          # Consolidated Markdown summary & report builder
├── tests/
│   ├── Pest/                        # Backend API integration suite (Pest PHP, `:memory:` SQLite)
│   ├── E2E/                         # Browser E2E suite (Playwright Chromium)
│   ├── Performance/                 # k6 500-VU spike load test & Lighthouse CI config
│   └── Security/                    # Headers/CORS/timing audit & SCA/SAST/Gitleaks/ZAP scripts
├── test-results/                    # Machine-readable JUnit/JSON/Playwright/Lighthouse artifacts (gitignored)
├── docker-compose.yml               # Orchestrates PostgreSQL 16 + Laravel FrankenPHP + Next.js Caddy
├── AGENTS.md                        # AI agent operational map
├── ARCHITECTURE.md                  # System flow diagrams & REST API contracts
├── PRD.md                           # Product requirements & user stories
├── RULES.md                         # Engineering & HTTP status code standards
├── TASKS.md                         # Completed phased roadmap
├── BRIEF.md                         # Official PT Garuda Cyber Indonesia project brief
└── README.md
```

### Runtime Services & Caddy 2 Reverse Proxy (`frontend` & `backend`)

- **Frontend Container (`nextjs/Dockerfile`, `nextjs/docker-entrypoint.sh`, `nextjs/docker/Caddyfile`):**
  - Runs the compiled **Next.js 16 standalone** server (`node server.js`) bound internally to `127.0.0.1:3001` inside an unprivileged `node` container.
  - **Caddy 2** (`caddy:2-alpine`) listens on public container port `:3000` (`auto_https off`, `admin off`), applies `zstd` / `gzip` compression, strips `Server` and `X-Powered-By` headers, enforces strict security headers (`Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Embedder-Policy`, `Cross-Origin-Resource-Policy`), and reverse-proxies requests to `127.0.0.1:3001`.
- **Backend Container (`laravel/Dockerfile`, `laravel/docker-entrypoint.sh`, `laravel/docker/Caddyfile`):**
  - Uses **FrankenPHP 1** (built on Caddy + PHP 8.4 with OPcache, APCu, and `num_threads 48` / `worker.num 32` for Octane) serving `:8000` alongside background `php artisan schedule:work` for minute-by-minute scheduled post promotion.
- **Database Container (`postgres:16-alpine`):**
  - Runs PostgreSQL `16` (`hsr_blog`) with persistent `pgdata` volume and healthcheck gating backend startup.

---

## 🚀 Quick Start

### 1. Run with Docker Compose (Recommended — Zero Manual Setup)

```bash
cp .env.example .env
# Optional for persistent Sanctum tokens across container rebuilds:
# APP_KEY=$(cd laravel && php artisan key:generate --show)

docker compose up --build
```

On startup, the backend container automatically waits for PostgreSQL `16` to be healthy, runs all migrations, ensures `storage:link`, starts Laravel's every-minute scheduler (`php artisan schedule:work --no-interaction` for scheduled posts alongside `Post::promoteDueScheduledPosts()` fallback), warms Laravel config/route/view caches, and runs idempotent initial seeding (`RUN_SEEDER=true`):
- **Frontend:** `http://localhost:3000`
- **Backend API:** `http://localhost:8000`
- **PostgreSQL (host-forwarded):** `127.0.0.1:5433` (`hsr_blog`)

Stop containers (`docker compose down`) or reset volumes (`docker compose down -v`).

### 2. Seeded Evaluator Accounts (Password: `Pekanbaru@123`)

Full credentials and role descriptions are documented in [auth-hardening-report.md](./report/auth-hardening-report.md#7-seeded-evaluator-accounts-current-database-init-data):

| Email | Role | Status | Password |
|---|---|---|---|
| `suryaman@hsrtech.id` | `admin` | `active` | `Pekanbaru@123` |
| `alya@hsrtech.id` | `author` | `active` | `Pekanbaru@123` |
| `bagas@hsrtech.id` | `author` | `active` | `Pekanbaru@123` |
| `nadia@hsrtech.id` | `author` | `active` | `Pekanbaru@123` |
| `rafi@hsrtech.id` | `author` | `active` | `Pekanbaru@123` |
| `sinta@hsrtech.id` | `author` | `inactive` | `Pekanbaru@123` |
| `dimas@hsrtech.id` | `author` | `pending_approval` | `Pekanbaru@123` |

### 3. Manual Local Development

```bash
# Terminal 1 — Backend (PostgreSQL 16 running on localhost:5433 via Docker or local Postgres)
cd laravel
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate:fresh --seed
php artisan storage:link
php artisan serve --port=8000

# Terminal 2 — Optional local scheduler (or rely on API lazy promotion fallback)
cd laravel && php artisan schedule:work

# Terminal 3 — Frontend
cd nextjs
cp .env.example .env.local
npm install
npm run dev
```

---

## 🧪 Running Tests & Verification

```bash
# Full automated test, load, Lighthouse & security pipeline (writes reports to /report/testing)
chmod +x scripts/run-all-tests.sh scripts/generate-reports.js
./scripts/run-all-tests.sh

# Individual suites:
cd laravel && ./vendor/bin/pint --test
cd laravel && ./vendor/bin/pest tests/Pest
cd tests/E2E && BACKEND_URL=http://localhost:8000 FRONTEND_URL=http://localhost:3000 npx playwright test --project=chromium
k6 run --env BACKEND_URL=http://localhost:8000 --env FRONTEND_URL=http://localhost:3000 tests/Performance/load-test.js
bash tests/Security/security-headers-audit.sh
bash tests/Security/security-scan.sh
```

> **Note:** `laravel/phpunit.xml` enforces `<env name="DB_CONNECTION" value="sqlite" force="true"/>`, `<env name="DB_DATABASE" value=":memory:" force="true"/>`, and empty `DB_URL`/`DATABASE_URL` so running Pest/PHPUnit never touches the live PostgreSQL container.

---

## 📊 Reports & Documentation Index

### Architecture, Database & Visual Showcase (`/report`)

| Document | Description |
|---|---|
| [database-schema-report.md](./report/database-schema-report.md) | Complete PostgreSQL `hsr_blog` schema reference across all 13 tables, foreign keys, B-Tree indexes, model behavior & SVG ERDs ([Core ERD](./report/diagrams/erd-core-domain.svg), [Infrastructure ERD](./report/diagrams/erd-infrastructure.svg)) |
| [auth-hardening-report.md](./report/auth-hardening-report.md) | `(auth)` route group layout, multi-key rate limiting (`AuthRateLimiter`), RFC 9457 `429` contracts, and evaluator account directory |
| [ui-screenshots.md](./report/ui-screenshots.md) | Annotated visual showcase of all **17 captured screens** across 14 application routes and 3 transactional email templates |

### Automated QA & Security Test Reports (`/report/testing`)

| Report | Description |
|---|---|
| [SUMMARY-REPORT.md](./report/testing/SUMMARY-REPORT.md) | Consolidated executive scorecard & production readiness verdict (`🟢 READY FOR PRODUCTION`) |
| [01-backend-api-report.md](./report/testing/01-backend-api-report.md) | Pest PHP API test results (44/44 scenarios covering Auth, Sanctum, Post CRUD, RBAC & Pagination) |
| [02-frontend-e2e-report.md](./report/testing/02-frontend-e2e-report.md) | Playwright Chromium E2E test results (22/22 end-to-end user flows, SWR revalidation, uploads & modals) |
| [03-performance-load-report.md](./report/testing/03-performance-load-report.md) | k6 500-VU spike load test metrics (72,509 requests, 401.35 RPS, `p95 = 407.05 ms`, 0.00% error rate) |
| [04-speed-and-headers-report.md](./report/testing/04-speed-and-headers-report.md) | HTTP security headers, CORS validation, curl timings & Lighthouse CI audits (`90–100%` Performance, `96–100%` Accessibility, `100%` SEO) |
| [05-cve-and-security-scan-report.md](./report/testing/05-cve-and-security-scan-report.md) | Composer audit, npm audit, Trivy CVE scan, Semgrep SAST, Gitleaks secret scan & OWASP ZAP DAST results |

---

## ⚙️ Environment Variables

- **Root Compose ([`.env.example`](./.env.example)):** `APP_KEY`, `APP_URL`, `FRONTEND_URL`, `NEXT_PUBLIC_API_URL=http://localhost:8000/api`, `BACKEND_PORT=8000`, `FRONTEND_PORT=3000`, `POSTGRES_PASSWORD`, `DB_FORWARD_PORT=5433`, `RUN_SEEDER=true`, and Resend mail settings (`MAIL_MAILER=resend`, `RESEND_API_KEY`, `MAIL_FROM_ADDRESS=no-reply@hsrtech.id`, `MAIL_FROM_NAME="HSRTECH Blog"`).
- **Backend ([`laravel/.env.example`](./laravel/.env.example)):** `DB_CONNECTION=pgsql`, `DB_HOST=127.0.0.1`, `DB_PORT=5433`, `DB_DATABASE=hsr_blog`, `DB_USERNAME=postgres`, `DB_PASSWORD=postgres`, `DATABASE_URL`, `DB_URL`, `CACHE_STORE=apcu`, `SESSION_DRIVER=cookie`, `OCTANE_SERVER=frankenphp`, `SANCTUM_STATEFUL_DOMAINS`, `CORS_ALLOWED_ORIGINS`, plus Resend/SMTP mail configuration. `laravel/config/database.php` reads `env('DB_URL', env('DATABASE_URL'))` so both Laravel-style and URI-style DB configs work transparently.
- **Frontend ([`nextjs/.env.example`](./nextjs/.env.example)):** `NEXT_PUBLIC_API_URL=http://localhost:8000/api`, `NEXT_PUBLIC_APP_URL=http://localhost:3000`.

### Email Configuration (Resend API)

Transactional emails (`RegistrationPendingMail`, `UserApprovedMail`, `UserInvitationMail`, and `PasswordResetMail`) are configured to send through **Resend** via `laravel/config/mail.php` and `laravel/config/services.php`:

```env
MAIL_MAILER=resend
RESEND_API_KEY=            # Add your Resend API key (re_...) for live email delivery
MAIL_FROM_ADDRESS=no-reply@hsrtech.id
MAIL_FROM_NAME="HSRTECH Blog"
```

- Set `RESEND_API_KEY` in `.env` (for Docker) or `laravel/.env` (for local artisan) to deliver live emails; verify a custom sending domain in Resend when sending beyond Resend sandbox recipients.
- For offline/sandbox evaluation without a Resend key, `App\Mail\MailDispatcher` catches mail transport errors cleanly and logs warnings without blocking API responses (or set `MAIL_MAILER=log` to inspect rendered emails directly in `laravel/storage/logs/laravel.log`).

---

## 📈 Interpreting Reports

### Latest Verified Readiness ([SUMMARY-REPORT.md](./report/testing/SUMMARY-REPORT.md))

| Component | Latest Result | Threshold / Target |
|---|---|---|
| Backend API (`Pest PHP`) | ✅ **PASS** (`44 / 44`, `279 assertions`) | `100%` passing |
| Frontend E2E (`Playwright Chromium`) | ✅ **PASS** (`22 / 22`) | `100%` passing |
| Load & Spike (`k6`, up to `500 VUs`) | ✅ **EXCELLENT** (`72,509 reqs`, `401.35 RPS`, `p95 = 407.05 ms`, `0.00% failed`) | `p(95) < 500 ms`, `failed < 1%` |
| Security Headers & Lighthouse CI | ✅ **PASS** (`0` critical headers missing; `100%` Login/Reg Perf, `100%` A11y `/posts`) | All critical security headers present |
| Security Scan (`SCA / SAST / Gitleaks / ZAP`) | ✅ **CLEAN** (`0` CVEs, `0` SAST, `0` leaked secrets, `0` critical/high DAST) | `0` critical or high issues |
| **Overall Verdict** | 🟢 **READY FOR PRODUCTION** | All gates green |

### Verdict Evaluation Criteria (`scripts/generate-reports.js`)

| Verdict | Criteria |
|---|---|
| 🟢 **READY** | All functional suites pass (`100%`), `p95 < 500 ms` with `< 1%` errors, zero missing critical security headers, zero critical/high CVEs, and zero exposed secrets |
| 🟡 **ACCEPTABLE** | Functional and security checks pass with zero errors, while peak spike latency exceeds `500 ms` without dropping requests |
| 🔴 **NOT READY** | Any functional test failure, critical/high CVE, leaked secret, or missing critical security header |

### Priority Remediation Playbook (If Any Check Regresses)

1. **P1 — Secrets / Test Failures:** Rotate exposed credentials or fix failing Pest/Playwright assertions before release.
2. **P2 — Critical/High CVEs:** Upgrade affected PHP/JS packages (`composer update` / `npm audit fix`).
3. **P3 — Security Headers / CORS:** Restore missing headers in `nextjs/docker/Caddyfile`, `laravel/docker/Caddyfile`, or `laravel/config/cors.php`.
4. **P4 — Performance Tail Latency:** Tune FrankenPHP thread/worker counts (`num_threads`, `worker.num`) and APCu response/token caches.

---

## 🛡️ Security Checklist

- [x] Zero known critical/high dependency CVEs (verified via `composer audit`, `npm audit`, and Trivy filesystem scan in `05-cve-and-security-scan-report.md`)
- [x] Zero leaked secrets in repository or git history (verified via Gitleaks)
- [x] Content Security Policy (`CSP`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` enforced on both Laravel (`Caddyfile`) and Next.js (`Caddyfile`)
- [x] HSTS header (`max-age=63072000; includeSubDomains; preload`) active on responses *(terminate HTTPS/TLS at reverse proxy in production with `SESSION_SECURE_COOKIE=true`)*
- [x] Sanctum SPA/API security: SHA-256 hashed Bearer tokens in `personal_access_tokens` + `HttpOnly` & `SameSite=Lax` cookies (`XSRF-TOKEN`)
- [x] CORS restricted explicitly to `FRONTEND_URL` (`http://localhost:3000`) with untrusted origins rejected
- [x] Multi-key rate limiting on `/api/login`, `/api/register`, and `/api/forgot-password` via `App\Support\AuthRateLimiter` returning RFC 9457 `429` JSON
- [x] SQL injection protection via Eloquent parameterized queries across all controllers
- [x] XSS protection via React auto-escaping, Tiptap HTML allowlist, and `RichContentRenderer` DOMPurify sanitization
- [x] Mass assignment protection via PHP 8 `#[Fillable(...)]` attributes on all application models
- [x] Owner-only post mutation (`PostPolicy`) and administrator-only RBAC guards (`/api/users*`, `/api/activity-logs`, plus `422` user-deletion post ownership guard)
