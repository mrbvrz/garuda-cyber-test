# Authentication Hardening Report

**Project:** HSR Blog (Garuda Cyber Technical Test)
**Date:** December 5, 2026
**Scope:** Next.js App Router (frontend) and Laravel REST API (backend)
**Status:** Completed and verified

---

## 1. Summary

This work covered two main deliverables:

1. **Auth route restructuring** into the `(auth)` route group with a single reusable shared layout, eliminating duplication of the left panel, brand logo, theme switcher, and animations across five authentication pages.
2. **Multi-key rate limiting** on `login`, `register`, and `forgot-password` endpoints using a strict identity bucket, a moderate source+identity bucket, and a looser source/IP bucket.

No new dependencies were introduced. The implementation uses Laravel's built-in `Illuminate\Support\Facades\RateLimiter` and existing frontend components.

Verification highlights at time of implementation:

- `php artisan test`: **45 tests passed, 1,512 assertions** (4 new rate-limit tests, 31 assertions).
- `npx tsc --noEmit`, `npx eslint src`, `npx prettier --check`, and `npm run build`: passed cleanly.
- Manual `curl` checks: login throttled on the 6th failed attempt; forgot-password throttled on the 4th request.
- Playwright verification: all five auth routes rendered cleanly with the shared layout and zero horizontal overflow at 390 px width.

---

## 2. Frontend Auth Route Restructuring

### 2.1 Before

```text
nextjs/src/app/
├── login/page.tsx
├── register/page.tsx
├── forget-password/page.tsx
├── reset-password/page.tsx
├── activate-account/page.tsx
├── dashboard/
├── posts/
└── layout.tsx
```

Each page duplicated the left aside panel, animated fluted columns, `MotionConfig`, HSR logo, `ThemeSwitcher`, and two-column grid wrapper.

### 2.2 After

```text
nextjs/src/app/
├── (auth)/
│   ├── layout.tsx              # Shared reusable layout
│   ├── login/page.tsx
│   ├── register/page.tsx
│   ├── forget-password/page.tsx
│   ├── reset-password/page.tsx
│   └── activate-account/page.tsx
├── dashboard/
├── posts/
└── layout.tsx
```

Using the `(auth)` route group **preserves all public URLs** (`/login`, `/register`, `/forget-password`, `/reset-password`, `/activate-account`).

### 2.3 Layout Responsibilities

`nextjs/src/app/(auth)/layout.tsx` centralizes `MotionConfig`, the two-column grid, left aside panel, fluted columns, theme toggle, HSR logo, staggered `<main>` container, and `{children}`. Individual pages focus purely on form state, Zod validation, and API requests.

### 2.4 Left Panel Content Map (At Time of Implementation)

| Path | Panel `aria-label` | Heading | Small Label |
|---|---|---|---|
| `/login` | Informasi portal jurnal | Ubah gagasan teknis menjadi arsip jurnal yang terukur | Masuk · Meja Redaksi HSR Blog |
| `/register` | Informasi pendaftaran penulis | Mulai menulis catatan rekayasa terbaik bersama tim Anda | POST /api/register · Sanctum Token |
| `/forget-password` | Informasi pemulihan akun | Pulihkan akses ke meja redaksi dengan aman dan cepat | Pemulihan Akses · Verifikasi Email |
| `/reset-password` | Informasi atur ulang kata sandi | Tetapkan kata sandi baru untuk kembali masuk ke ruang redaksi | POST /api/reset-password · Pemulihan Akun |
| `/activate-account` | Informasi aktivasi undangan | Aktifkan undangan Anda dan mulai menulis di HSR Blog | Aktivasi Akun · Undangan Redaksi |

The **Fill demo account** button resides directly beneath the login form because form state belongs to `/login` rather than the layout.

### 2.5 Benefits

- Single source of truth for auth layout and branding.
- Any new route inside `(auth)` inherits the layout automatically.
- Zero changes to public URLs or backend API contracts.

---

## 3. Multi-Key Rate Limiting

### 3.1 Design Principles

Rate limiting is implemented in `App\Support\AuthRateLimiter` rather than static route middleware because:

- **Login** must count **only failed attempts** and **clear identity counters on successful login**, which can only be determined after password verification.
- **Register** and **forgot-password** count every request that passes input validation.
- Each endpoint enforces multiple buckets simultaneously, checking availability prior to the action and recording hits afterward.

### 3.2 Applied Rate Limit Matrix

| Endpoint | Bucket | Key | Limit | Window | Counted |
|---|---|---|---|---|---|
| Login | Strict identity | `login:email:{normalized}` | 5 | 15 minutes | Failures only |
| Login | Source + identity | `login:ip-email:{ip}\|{normalized}` | 5 | 15 minutes | Failures only |
| Login | Loose source | `login:ip:{ip}` | 40 | 15 minutes | Failures only |
| Register | Identity | `register:email:{normalized}` | 3 | 1 hour | All valid |
| Register | Source + device | `register:ip-device:{ip}\|{device}` | 5 | 1 hour | All valid |
| Register | Loose source | `register:ip:{ip}` | 20 | 1 hour | All valid |
| Forgot Password | Identity hourly | `forgot:email-hour:{normalized}` | 3 | 1 hour | All valid |
| Forgot Password | Identity daily | `forgot:email-day:{normalized}` | 5 | 24 hours | All valid |
| Forgot Password | Source + identity | `forgot:ip-email:{ip}\|{normalized}` | 3 | 1 hour | All valid |
| Forgot Password | Loose source | `forgot:ip:{ip}` | 15 | 1 hour | All valid |

### 3.3 Login Flow

1. Validate request payload.
2. `assertLoginAllowed()` checks all three buckets and immediately returns `429` if any limit is reached.
3. On unknown email or invalid password: `recordLoginFailure()` increments all three buckets and returns generic `401` (preventing account enumeration).
4. On valid login: `clearLoginFailures()` clears the `email` and `ip-email` buckets (intentionally keeping the global `ip` bucket intact so valid logins cannot reset spraying quotas across other accounts).

### 3.4 Registration Flow

`hitRegistration()` runs after validation using normalized email and the `X-Device-Id` header so Gmail/dot/plus aliases (`ab@gmail.com`, `a.b@gmail.com`, `ab+1@gmail.com`) share the same identity rate-limit bucket.

### 3.5 Forgot Password Flow

`hitPasswordReset()` checks and increments all four buckets while always keeping the `200 OK` response message generic so neither `200` nor `429` leaks account existence.

### 3.6 Identity Normalization

`normalizeEmail()` trims/lowercases email addresses, strips `+tag` subaddressing, and removes local-part dots while unifying `googlemail.com` to `gmail.com`.

| Input | Normalized Result |
|---|---|
| `A.B+1@googlemail.com` | `ab@gmail.com` |
| `ab+promo@Gmail.com` | `ab@gmail.com` |
| `penulis@hsrtech.id` | `penulis@hsrtech.id` |

### 3.7 Device ID Header

The frontend generates a persistent `hsr_device_id` in `localStorage` and attaches `X-Device-Id` via `apiRequest()` (`nextjs/src/lib/api.ts`) as a secondary rate-limit signal alongside IP-based buckets.

### 3.8 IPv4 & IPv6 Aggregation

- IPv4 addresses are tracked directly.
- IPv6 addresses are masked to `/64` (`inet_pton`/`inet_ntop`) so rotating host bits within the same `/64` allocation cannot bypass limits.

### 3.9 HTTP `429` Response Contract

Rate limit errors return **RFC 9457 `application/problem+json`** from `laravel/bootstrap/app.php` with `Retry-After`, `X-RateLimit-Limit`, and `X-RateLimit-Remaining` headers preserved.

---

## 4. Files Changed (Auth Hardening Scope)

### 4.1 Backend (`laravel/`)

| File | Change |
|---|---|
| `app/Support/AuthRateLimiter.php` | Added multi-key limiter, email normalization, IPv6 `/64` aggregation, device key handling, and `429` emission. |
| `app/Http/Controllers/Api/AuthController.php` | Injected `AuthRateLimiter` across `login`, `register`, and `forgotPassword`. |
| `bootstrap/app.php` | Preserved rate-limit headers and forwarded exception details in `429` responses. |
| `tests/Feature/AuthRateLimitTest.php` | Added 4 feature tests covering login throttling, failure reset, email alias normalization, and forgot-password throttling. |

### 4.2 Frontend (`nextjs/`)

| File | Change |
|---|---|
| `src/app/(auth)/layout.tsx` | Added shared auth layout and left-panel content mapping. |
| `src/app/(auth)/login/page.tsx` | Migrated to route group layout. |
| `src/app/(auth)/register/page.tsx` | Migrated to route group layout. |
| `src/app/(auth)/forget-password/page.tsx` | Migrated to route group layout. |
| `src/app/(auth)/reset-password/page.tsx` | Migrated to route group layout (`Suspense` preserved). |
| `src/app/(auth)/activate-account/page.tsx` | Migrated to route group layout (`Suspense` preserved). |
| `src/lib/api.ts` | Added `X-Device-Id` header injection and `429` fallback handling. |

---

## 5. Verification Summary

- Backend (`php artisan test`, `./vendor/bin/pint`): passed (45 tests, 1,512 assertions).
- Manual `curl` verification: confirmed `401` x5 → `429` on login and `200` x3 → `429` on forgot-password.
- Playwright mobile viewport check (390 px): zero horizontal overflow across all five auth routes.
- Frontend build checks (`tsc --noEmit`, `eslint`, `prettier --check`, `npm run build`): passed with zero warnings.

---

## 6. Security Notes & Recommendations

1. Move cache counters to Redis before deploying across multiple backend nodes (`CACHE_STORE=database` works across workers on a single host).
2. Configure `TrustProxies` if placing an external CDN/load balancer ahead of FrankenPHP so `X-Forwarded-For` preserves real client IPs.
3. Treat `X-Device-Id` strictly as a secondary signal alongside server-side IP/identity buckets.
4. Consider extending dedicated throttles to `/invitations/accept` and `/reset-password` token verification, plus progressive MFA/CAPTCHA and new-device login alerts for production hardening.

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
