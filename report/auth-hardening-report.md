# Authentication Hardening Report

**Project:** HSR Blog (Garuda Cyber Technical Test)
**Scope:** Next.js App Router `(auth)` Architecture & Laravel 13 Sanctum API Hardening

---

## 1. Overview

HSR Blog implements a decoupled token-based authentication flow between the **Next.js 16 App Router** frontend and the **Laravel 13 + Sanctum** REST API:

1. **Shared `(auth)` UI Shell:** Five public authentication routes (`/login`, `/register`, `/forget-password`, `/reset-password`, `/activate-account`) share a single route-group layout with a theme-aware architectural backdrop, a 5-slide editorial showcase carousel, accessible motion preferences (`MotionConfig reducedMotion="user"`), and client-side Zod form validation.
2. **Multi-Key Rate Limiting:** Unauthenticated auth endpoints (`login`, `register`, `forgot-password`) are protected by `App\Support\AuthRateLimiter` using identity, source+identity/device, and source/IP buckets backed by Laravel's `RateLimiter`.
3. **Account Lifecycle & Token Hygiene:** Self-registrations start in `pending_approval` status, login enforces strict account-status guards (`403`), password resets revoke all active Sanctum tokens, invitations use timing-safe SHA-256 verification, and security events are written to `activity_logs`.

---

## 2. Frontend Authentication Architecture (`(auth)` Route Group)

### 2.1 Route Structure

```text
nextjs/src/app/(auth)/
├── layout.tsx                  # Shared two-column auth layout & showcase carousel
├── login/page.tsx              # /login
├── register/page.tsx           # /register
├── forget-password/page.tsx    # /forget-password
├── reset-password/page.tsx     # /reset-password
└── activate-account/page.tsx   # /activate-account
```

Using the `(auth)` route group preserves clean root URLs (`/login`, `/register`, `/forget-password`, `/reset-password`, `/activate-account`) while keeping layout, branding, theme cycling, and animation wrappers in a single module.

### 2.2 Shared Layout (`nextjs/src/app/(auth)/layout.tsx`)

- **Left Editorial Panel (`AuthAside`):** Renders `ArchitecturalVerticalGridAndGlow`, `ArchitecturalFlutedColumns`, a return-to-home action (`Kembali ke beranda`), and an interactive 5-slide **Editorial Showcase Carousel** (`AUTH_SLIDES`, advancing every `5,000 ms` and pausing on pointer hover or keyboard focus) with `aria-live="polite"` narration and slide indicator buttons:
  1. `HSRTECH · Editor Tulisan` — *Tulis dan rapikan draf sebelum tayang*
  2. `HSRTECH · Jadwal Tayang` — *Atur waktu terbit setiap tulisan*
  3. `HSRTECH · Pratinjau` — *Periksa tampilan artikel sebelum terbit*
  4. `HSRTECH · Tautan Slug` — *Bagikan tulisan dengan tautan pendek*
  5. `HSRTECH · Statistik Baca` — *Pantau jumlah pembaca harian*
- **Right Form Surface:** Centralizes `ThemeCycleButton`, `BrandLogo`, and a staggered `<main>` container keyed by `pathname` so nested pages handle only form inputs, Zod validation (`nextjs/src/lib/validations.ts`), `aria-live` validation announcements, and API submission.
- **Login Page (`(auth)/login/page.tsx`):** Redirects already-authenticated sessions to `/dashboard`, validates email/password via `loginSchema`, clears stale SWR cache before setting the auth session, and does not embed hardcoded demo credentials inside client UI buttons.

### 2.3 Client Device Signal (`nextjs/src/lib/api.ts`)

`apiRequest()` generates and persists a client identifier (`hsr_device_id`) in `localStorage`, attaches it via the `X-Device-Id` request header as a secondary throttling signal, and surfaces HTTP `429` Problem Details cleanly to the UI notification layer.

---

## 3. Multi-Key Rate Limiting (`App\Support\AuthRateLimiter`)

### 3.1 Design Principles

Rate limiting is enforced inside `App\Support\AuthRateLimiter` rather than static route middleware so throttling matches each endpoint's security semantics:

- **Login** tracks **failed authentication attempts only** and resets the strict identity buckets upon successful login, determined after credential verification.
- **Register** and **forgot-password** record hits after request validation succeeds.
- Every endpoint checks all configured buckets prior to execution and fails fast with HTTP `429` (`application/problem+json`).

### 3.2 Rate Limit Matrix

| Endpoint | Bucket | Cache Key | Limit | Window | Counted Requests |
|---|---|---|---|---|---|
| `POST /api/login` | Strict identity | `login:email:{normalized}` | 5 | 15 minutes | Failures only |
| `POST /api/login` | Source + identity | `login:ip-email:{ip}\|{normalized}` | 5 | 15 minutes | Failures only |
| `POST /api/login` | Loose source | `login:ip:{ip}` | 40 | 15 minutes | Failures only |
| `POST /api/register` | Identity | `register:email:{normalized}` | 3 | 1 hour | All valid |
| `POST /api/register` | Source + device | `register:ip-device:{ip}\|{device}` | 5 | 1 hour | All valid |
| `POST /api/register` | Loose source | `register:ip:{ip}` | 20 | 1 hour | All valid |
| `POST /api/forgot-password` | Identity hourly | `forgot:email-hour:{normalized}` | 3 | 1 hour | All valid |
| `POST /api/forgot-password` | Identity daily | `forgot:email-day:{normalized}` | 5 | 24 hours | All valid |
| `POST /api/forgot-password` | Source + identity | `forgot:ip-email:{ip}\|{normalized}` | 3 | 1 hour | All valid |
| `POST /api/forgot-password` | Loose source | `forgot:ip:{ip}` | 15 | 1 hour | All valid |

### 3.3 Endpoint Flows

1. **Login (`AuthController::login`):**
   - `assertLoginAllowed()` checks all three login buckets before querying/verifying credentials and returns `429` if exceeded.
   - Invalid email or password calls `recordLoginFailure()` and returns a generic `401` (`Email atau kata sandi yang Anda masukkan tidak sesuai.`) to prevent account enumeration.
   - Valid password calls `clearLoginFailures()`, clearing `login:email:{normalized}` and `login:ip-email:{ip}|{normalized}` while intentionally keeping the global `login:ip:{ip}` counter intact against password spraying across accounts.
2. **Registration (`AuthController::register`):**
   - `hitRegistration()` runs after `RegisterRequest` validation using normalized email, client IP, and `X-Device-Id`.
3. **Forgot Password (`AuthController::forgotPassword`):**
   - `hitPasswordReset()` checks and increments all four buckets while always returning a generic `200 OK` response (`Jika alamat email Anda terdaftar dan aktif, tautan pengaturan ulang kata sandi telah dikirimkan ke kotak masuk email Anda.`) so neither `200` nor `429` leaks account existence.

### 3.4 Identity Normalization, Device Key & IPv6 Masking

- **Email Normalization (`normalizeEmail()`):** Trims and lowercases the address, strips `+tag` subaddressing, strips local-part dots for `gmail.com` / `googlemail.com`, and unifies `googlemail.com` to `gmail.com`:

| Input | Normalized Key Identity |
|---|---|
| `A.B+1@googlemail.com` | `ab@gmail.com` |
| `ab+promo@Gmail.com` | `ab@gmail.com` |
| `penulis@hsrtech.id` | `penulis@hsrtech.id` |

- **Device Header (`deviceKey()`):** Reads `X-Device-Id`, trims whitespace, caps length at 128 characters, and falls back to `'unknown'` when absent.
- **IPv4 & IPv6 Aggregation (`ipKey()`):** IPv4 addresses are keyed directly; IPv6 addresses are masked to `/64` (`inet_pton` / `inet_ntop` zeroing the lower 64 host bits) so host-bit rotation within a single `/64` allocation shares one bucket.

### 3.5 HTTP `429` Error Contract

In `laravel/bootstrap/app.php`, `ThrottleRequestsException` is rendered as **RFC 9457 `application/problem+json`** (`type`, `title`, `status`, `detail`, `instance`) while preserving `Retry-After`, `X-RateLimit-Limit`, and `X-RateLimit-Remaining` headers.

---

## 4. Account Lifecycle, Token & Password Security

- **Account Status Enforcement:** `AuthController::login` blocks non-active accounts with HTTP `403`:
  - `pending_approval`: awaiting administrator approval.
  - `invited`: invited account whose activation link has not been completed.
  - `inactive`: account deactivated by an administrator.
- **Strong Password Policy (`strongPasswordRules()` / `RegisterRequest`):** Registration, invitation activation, password reset, and profile password updates require at least **12 characters** containing uppercase letters, lowercase letters, digits, symbols (`[^A-Za-z0-9]`), and matching `password_confirmation`.
- **Token Security & Hashing:**
  - **Sanctum Bearer Tokens:** Issued on active login and invitation acceptance (`createToken('auth_token')->plainTextToken`) and revoked on `POST /api/logout`.
  - **Invitation Tokens (`/api/invitations/verify`, `/api/invitations/accept`):** Stored as SHA-256 digests (`invitation_token`), validated with timing-safe `hash_equals()` and `invitation_expires_at` expiry checks, and cleared upon activation.
  - **Password Reset Tokens (`/api/forgot-password`, `/api/reset-password`):** Stored hashed (`Hash::make`) in `password_reset_tokens` with a **60-minute TTL**, deleted after use, and immediately revoke all active Sanctum tokens (`$user->tokens()->delete()`).
  - **Transparent Hash Upgrade:** Successful logins check `Hash::needsRehash($user->password)` to upgrade legacy hashes when cost factors change (`BCRYPT_ROUNDS`).
- **Audit Logging & Login History:** Authentication events (`register`, `login`, `logout`, `invitation_accepted`, `forgot_password`, `reset_password`, `password_updated`) are logged via `ActivityLog::record()`, and `GET /api/profile/login-history` exposes the user's 5 most recent `login` records (`ip_address`, `user_agent`, `created_at`).

---

## 5. Authentication Component & File Reference

### 5.1 Backend (`laravel/`)

| File | Responsibility |
|---|---|
| `app/Support/AuthRateLimiter.php` | Multi-key rate-limit buckets, email alias normalization, IPv6 `/64` aggregation, `X-Device-Id` key handling, and `429` emission. |
| `app/Http/Controllers/Api/AuthController.php` | Registration, login status guards, logout, invitation verification/activation, password reset, profile/password updates, and login history. |
| `app/Http/Requests/LoginRequest.php` | Validation rules and Indonesian messages for login payloads. |
| `app/Http/Requests/RegisterRequest.php` | Validation rules enforcing unique emails and 12-character complex passwords. |
| `bootstrap/app.php` | Unified RFC 9457 `application/problem+json` exception rendering preserving rate-limit response headers. |
| `routes/api.php` | Public auth routes (`/register`, `/login`, `/invitations/*`, `/forgot-password`, `/reset-password`) and `auth:sanctum` protected profile routes. |
| `tests/Feature/AuthTest.php` | End-to-end feature tests for auth lifecycle, strong passwords, invitations, password reset, login history, avatar upload, and Resend mailer integration. |
| `tests/Feature/AuthRateLimitTest.php` | Feature tests for login failure throttling, counter reset on login success, Gmail alias deduplication, and generic forgot-password throttling. |

### 5.2 Frontend (`nextjs/`)

| File | Responsibility |
|---|---|
| `src/app/(auth)/layout.tsx` | Shared `(auth)` route-group layout with `AUTH_SLIDES` showcase carousel, `ArchitecturalFlutedColumns`, `ThemeCycleButton`, `BrandLogo`, and `MotionConfig`. |
| `src/app/(auth)/login/page.tsx` | Login view with Zod validation, accessible error announcements, and SWR cache reset on login. |
| `src/app/(auth)/register/page.tsx` | Self-registration form handling `pending_approval` feedback and `422`/`429` errors. |
| `src/app/(auth)/forget-password/page.tsx` | Password reset request form with `429` countdown feedback. |
| `src/app/(auth)/reset-password/page.tsx` | Token-based password reset form wrapped in `Suspense` for search parameter handling. |
| `src/app/(auth)/activate-account/page.tsx` | Invitation verification and account activation form wrapped in `Suspense`. |
| `src/lib/api.ts` | Centralized API wrapper attaching `Accept: application/json`, Bearer token, `X-Device-Id`, and RFC 9457 error normalization. |

---

## 6. Verification & Operational Notes

- **Automated Verification:** Covered by `php artisan test` (`AuthTest.php`, `AuthRateLimitTest.php`), the Pest backend integration suite (`44/44` tests passing), Playwright browser E2E suite (`22/22` passing), and security header/SAST/DAST checks summarized in [SUMMARY-REPORT.md](./testing/SUMMARY-REPORT.md).
- **Single-Host vs Multi-Node Rate Limiting:** The Docker backend runs `CACHE_STORE=apcu` on a single FrankenPHP container; scale-out deployments across multiple backend nodes should switch `CACHE_STORE` to Redis so rate-limit buckets remain globally consistent.
- **Reverse Proxy IP Forwarding:** Configure Laravel `TrustProxies` if placing an external CDN or load balancer ahead of FrankenPHP so `X-Forwarded-For` resolves the real client IP for `AuthRateLimiter::ipKey()`.
- **Client Signal Boundaries:** `X-Device-Id` is treated strictly as a supplementary signal alongside server-side IP and normalized identity buckets. Dedicated throttles on `/api/invitations/accept` and `/api/reset-password` token verification, plus optional MFA for admin accounts, can be layered cleanly if public traffic scales further.

---

## 7. Seeded Evaluator Accounts (Current Database Init Data)

All 7 seeded accounts share the uniform password **`Pekanbaru@123`** so assessors can immediately test administrator, active author, inactive restriction, and pending-approval workflows without modifying database records.

| # | Name | Email | Role | Status | Password | Purpose / Access Notes |
|---|---|---|---|---|---|---|
| 1 | Hasan Suryaman | `suryaman@hsrtech.id` | `admin` | `active` | `Pekanbaru@123` | Primary Administrator account; full access to Users, Activity Logs, Profile, and Articles; populated with 5 recent login audit entries and authored posts. |
| 2 | Alya Kartika | `alya@hsrtech.id` | `author` | `active` | `Pekanbaru@123` | Active editorial author with randomized recent login, avatar, and seeded articles. |
| 3 | Bagas Pratama | `bagas@hsrtech.id` | `author` | `active` | `Pekanbaru@123` | Active author; owns seeded backend/database articles and view analytics. |
| 4 | Nadia Larasati | `nadia@hsrtech.id` | `author` | `active` | `Pekanbaru@123` | Active author; owns seeded published & scheduled articles. |
| 5 | Rafi Mahendra | `rafi@hsrtech.id` | `author` | `active` | `Pekanbaru@123` | Active author; owns seeded published & draft articles. |
| 6 | Sinta Maharani | `sinta@hsrtech.id` | `author` | `inactive` | `Pekanbaru@123` | Deactivated account (`403` blocked on login); useful for testing inactive account guards and admin reactivation. |
| 7 | Dimas Nugroho | `dimas@hsrtech.id` | `author` | `pending_approval` | `Pekanbaru@123` | Pending registration request awaiting admin approval (`403` blocked until approved in `/dashboard/users`). |
