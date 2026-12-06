# UI Screenshots Showcase — HSR Blog

All screenshots were captured at **1440 × 900** desktop viewport (`cukup-terang` editorial theme) against a freshly booted and seeded Docker stack (`docker compose up --build` with 7 evaluator users, 20 real-cover articles, and live analytics).

---

## 1. Public Portal & Editorial Reading Experience

### 1.1 Landing Page (`/`)
Single-screen editorial entry hero with architectural fluted columns, theme toggle, and direct navigation to the published archive and dashboard.

![Landing Page](./screenshots/01-home.png)

### 1.2 Published Article Archive (`/posts`)
Server-side paginated public archive displaying real editorial cover photography, reading-time badges, author avatars, search shortcut (`/`), and clean card grid.

![Public Article Archive](./screenshots/02-posts-public.png)

### 1.3 Article Detail View (`/posts/[slug]`)
Slug-based public reading layout with cover artwork, table of contents navigation, inline photography, author metadata, and 14-day readership trend chart.

![Article Detail](./screenshots/03-post-detail.png)

### 1.4 Public Architecture & API Reference (`/tentang`)
Interactive system topology overview, stack specifications, and REST API contract documentation.

![Public Architecture Page](./screenshots/04-about-public.png)

---

## 2. Authentication & Onboarding

### 2.1 Sign In (`/login`)
Unified `(auth)` two-column layout with sliding feature highlights, client Zod validation, and multi-key rate-limited authentication.

![Sign In](./screenshots/05-login.png)

### 2.2 Author Registration (`/register`)
Author sign-up with live 12+ character password strength requirements (`min 12 chars`, uppercase, lowercase, digit, symbol) and `pending_approval` workflow.

![Register](./screenshots/06-register.png)

---

## 3. Authenticated Workspace (`/dashboard`)

### 3.1 Dashboard Overview (`/dashboard`)
Live KPI metrics, 14-day read analytics (`Recharts ComposedChart`), team article distribution charts, and enriched **Arsip saya** summary panel.

![Dashboard Overview](./screenshots/07-dashboard-overview.png)

### 3.2 Global Search Modal (`Ctrl+K` / `Cmd+K`)
Centered command search modal across team and published articles with real cover thumbnails and keyboard navigation.

![Global Search Modal](./screenshots/08-global-search-modal.png)

### 3.3 Article Management DataTable (`/dashboard/posts`)
Server-side paginated editorial DataTable with unified search/filter popover, sortable columns, ownership badges, and quick action menu (`Lihat artikel` opens in new tab).

![Dashboard Articles](./screenshots/09-dashboard-posts.png)

### 3.4 Editorial Article Composer (`/dashboard/posts/create`)
Tiptap rich text WYSIWYG editor with Visual/HTML toggle, 16:9 cover image cropper, inline photo upload, SEO fields, and `Draft` / `Published` / `Scheduled` workflow.

![Create Article Composer](./screenshots/10-dashboard-post-create.png)

---

## 4. Administration, Audit & Profile

### 4.1 User Directory (`/dashboard/users` — Admin Only)
Latest-created default sorting (`sort=latest`), monochrome ink line-art avatars, status lifecycle badges (`Aktif`, `Nonaktif`, `Menunggu Persetujuan`), avatar-enabled create/edit modals, and post-ownership deletion guard.

![User Directory](./screenshots/11-dashboard-users.png)

### 4.2 Activity Audit Log (`/dashboard/history` — Admin Only)
Immutable audit trail across `auth`, `profile`, `post`, and `user_management` events with category/actor/date popover filters.

![Activity History](./screenshots/12-dashboard-history.png)

### 4.3 Profile & Account Security (`/dashboard/profile`)
Focused layout (`max-w-4xl`) combining biodata editing, compact 1:1 avatar uploader/cropper, password update form, and recent login sessions (`5 Login Terakhir`).

![Profile & Security](./screenshots/13-dashboard-profile.png)

### 4.4 In-Dashboard Technical Reference (`/dashboard/about`)
Live architecture diagrams, stack notes, and endpoint directory integrated inside the authenticated dashboard shell.

![Dashboard About](./screenshots/14-dashboard-about.png)

---

## 5. Transactional Email Templates (Resend API)

Rendered Blade email templates dispatched via `ResendHttpTransport` (`MailDispatcher`) for onboarding, approval, and account recovery workflows.

### 5.1 Registration Pending Approval (`emails.registration-pending`)
Confirmation email dispatched immediately upon `/register` submission notifying the applicant that their `pending_approval` account awaits administrator review.

![Registration Pending Email](./screenshots/15-email-registration-pending.png)

### 5.2 Account Approved (`emails.user-approved`)
Activation confirmation email dispatched after an administrator approves a pending author in `/dashboard/users`, providing a direct sign-in link to `/login`.

![Account Approved Email](./screenshots/16-email-account-approved.png)

### 5.3 Password Reset (`emails.password-reset`)
Recovery email dispatched on `/forgot-password` containing a single-use 60-minute hashed reset link to `/reset-password`.

![Password Reset Email](./screenshots/17-email-password-reset.png)
