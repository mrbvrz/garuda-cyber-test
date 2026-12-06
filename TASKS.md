# Implementation Tasks & Roadmap

Dependency-ordered checklist for building the **Garuda Cyber Technical Test** application (`/laravel` + `/nextjs` + `docker-compose.yml`).

---

## Phase 1: Repository & Environment Foundation
- [x] **1.1 Initialize Git Monorepo & `.gitignore`**
  - Acceptance: Active Git repo at root with `.gitignore` excluding `.env`, `laravel/vendor`, `nextjs/node_modules`, and `nextjs/.next`.
  - Verify: `git status` is clean of secrets or build artifacts.
- [x] **1.2 Prepare Target Database Configuration (MySQL / PostgreSQL)**
  - Acceptance: Database choice stays consistent across local development and `docker-compose.yml`.
  - Verify: Database connection passes before migrations run.

---

## Phase 2: Laravel Backend Setup, Migrations & Sanctum Auth
- [x] **2.1 Initialize Laravel Project in `/laravel`**
  - Acceptance: Laravel installed in `/laravel`, API & Sanctum configured (`install:api`), and `.env.example` documents DB and `FRONTEND_URL`.
  - Verify: `php artisan --version` and `php artisan route:list` execute without errors.
- [x] **2.2 Create Database Migrations & Models (`User`, `Post`)**
  - Acceptance: Migrations for `users`, `personal_access_tokens`, and `posts` (`id`, `user_id` FK cascade, `title`, `content`, `timestamps`) plus `User hasMany Post` & `Post belongsTo User`.
  - Verify: `php artisan migrate:fresh` creates all tables cleanly.
- [x] **2.3 Implement Auth Endpoints (`POST /api/register`, `POST /api/login`, `POST /api/logout`)**
  - Acceptance:
    - `POST /api/register` validates input (`422` on failure), creates user, issues Sanctum token, returns `201`.
    - `POST /api/login` validates input (`422`), verifies credentials (`401` if invalid), issues token, returns `200`.
    - `POST /api/logout` protected by `auth:sanctum` (`401` without token), revokes current token, returns `200`.
  - Verify: Feature test `AuthTest` passes 100%.

---

## Phase 3: Laravel Post CRUD API, Ownership Policy & Tests
- [x] **3.1 Implement `PostPolicy`, `FormRequest`, & `PostResource`**
  - Acceptance: `StorePostRequest` and `UpdatePostRequest` return `422` when invalid; `PostPolicy` permits `update` and `delete` only when `$user->id === $post->user_id` (`403` otherwise); `PostResource` includes `user` and `is_owner`.
  - Verify: Unit/Feature checks verify JSON structure and `403` handling.
- [x] **3.2 Implement `PostController` & JSON Exception Handling**
  - Acceptance:
    - `GET /api/posts` supports server-side pagination `per_page` (`5` or `10`, default `10`) returning `200`.
    - `GET /api/posts/{id}` returns `200` or `404`.
    - `POST /api/posts` returns `201` or `422`.
    - `PUT /api/posts/{id}` returns `200`, `403`, `404`, or `422`.
    - `DELETE /api/posts/{id}` returns `200`, `403`, or `404`.
    - Unauthenticated requests on protected `/api/posts*` routes return `401`.
  - Verify: Feature test `PostTest` covers all status codes (`200`, `201`, `401`, `403`, `404`, `422`) and `5`/`10` pagination.
- [x] **3.3 Configure CORS**
  - Acceptance: Frontend origin (`http://localhost:3000`) calls `/api/*` endpoints without CORS failures.
  - Verify: Preflight `OPTIONS` and browser requests succeed.

---

## Phase 4: Next.js App Router + DaisyUI Setup & Auth Flow
- [x] **4.1 Initialize Next.js Project (App Router + TypeScript + Tailwind + DaisyUI) in `/nextjs`**
  - Acceptance: Next.js App Router initialized with DaisyUI active in `globals.css`, and `.env.example` defines `NEXT_PUBLIC_API_URL`.
  - Verify: `npm run build` and `npx tsc --noEmit` succeed.
- [x] **4.2 Build API Client (`src/lib/api.ts`) & Auth State Manager (`src/lib/auth.ts`)**
  - Acceptance: All fetches to Laravel send `Accept: application/json`, `Content-Type: application/json`, and `Authorization: Bearer <token>`, handling `401` and `422` responses automatically.
  - Verify: Type check passes with zero errors.
- [x] **4.3 Implement `/login`, `/register`, `Navbar` (Sign Out), & Route Guard**
  - Acceptance: Sign Up & Sign In forms use DaisyUI styling, display field-level `422` validation errors, redirect after login, and Sign Out calls `POST /api/logout`.
  - Verify: Sign Up → Sign Out → Sign In works end-to-end against Laravel.

---

## Phase 5: Next.js Post Management UI & Server-Side Pagination
- [x] **5.1 Implement Post Listing Page (`/posts`)**
  - Acceptance: Displays posts via `GET /api/posts?page=X&per_page=Y`, `5` or `10` per-page selector, DaisyUI `join` pagination controls, ownership badges, and owner-only Edit/Delete actions.
  - Verify: Switching pages and `per_page` triggers server-side Laravel queries.
- [x] **5.2 Implement Post Detail Page (`/posts/[id]` / `/posts/[slug]`)**
  - Acceptance: Renders full post title & body, author metadata, back button, `404` handling for invalid keys, and owner-only Edit/Delete buttons.
  - Verify: Tested with own post, other user's post, and non-existent ID (`404`).
- [x] **5.3 Implement Create/Edit Page (`/dashboard/posts/create`) & Delete Modal**
  - Acceptance:
    - Form renders per-field `422` validation messages.
    - Non-owner access shows `403` access denied feedback.
    - Post deletion uses DaisyUI `modal` confirmation and refreshes listings.
  - Verify: Full CRUD tested across two distinct users to confirm UI and API ownership enforcement.

---

## Phase 6: Docker Compose, Final Verification & `README.md`
- [x] **6.1 Create `Dockerfile` (`/laravel`, `/nextjs`) & Root `docker-compose.yml`**
  - Acceptance: `docker compose up --build` starts Database, Laravel API (with migrations), and Next.js cleanly.
  - Verify: Full Auth and Post CRUD verified in Docker Compose.
- [x] **6.2 Write Root `README.md`**
  - Acceptance: Documents prerequisites, local and Docker setup, API endpoints, project layout, and technical decisions.
  - Verify: Commands and descriptions match the live codebase.
- [x] **6.3 Final Verification Checklist**
  - Acceptance: `php artisan test`, `npx tsc --noEmit`, `npm run lint`, `npm run build`, and E2E tests pass cleanly.

---

## Phase 7: Server-Side Search, Ownership Filter & Sorting on `/api/posts`
- [x] **7.1 Query Filtering & Sorting in `PostController@index`**
  - Acceptance: `GET /api/posts` supports `search`, `mine`, and `sort` (`latest` / `oldest`) at the Eloquent/PostgreSQL query layer with server-side pagination.
  - Verify: `GET /api/posts?search=...&mine=1&sort=oldest&per_page=5` returns accurate filtered pages.
- [x] **7.2 Search & Ownership Filter Toolbar (`/posts` & `/dashboard/posts`)**
  - Acceptance: Debounced search input, ownership filter, sort dropdown, auto-reset to `page=1`, and Reset Filters action.
  - Verify: Interactive search, ownership toggle, and sort trigger matching API requests.
- [x] **7.3 Feature Tests for Search, Filter & Sorting in `PostTest.php`**
  - Acceptance: Automated coverage for `search`, `mine=1`, `sort=oldest`, and combined `per_page=5`.
  - Verify: `php artisan test --filter=PostTest` passes 100%.

---

## Phase 8: Live Dashboard Analytics & Author Directory API (`/api/stats` & `/api/users`)
- [x] **8.1 Aggregate Stats (`GET /api/stats/*`) & Author Directory (`GET /api/users`)**
  - Acceptance: Protected endpoints return real database metrics and paginated author directory with `posts_count`.
  - Verify: Verified `200` with token and `401` without token.
- [x] **8.2 Live PostgreSQL Integration for `/dashboard` & `/dashboard/users`**
  - Acceptance: Overview metrics, charts, and user directory read live API responses with loading skeletons and empty states.
  - Verify: Creating/deleting posts updates dashboard metrics dynamically.
- [x] **8.3 Feature Tests for Stats & User Directory**
  - Acceptance: Automated tests verify counts and `401`/`403` protection.
  - Verify: `php artisan test` passes 100%.

---

## Phase 9: Profile Management, Password Update & Account Recovery
- [x] **9.1 Backend Endpoints (`PUT /api/profile`, `PUT /api/profile/password`, `POST /api/forgot-password`, `POST /api/reset-password`)**
  - Acceptance: Validated profile/password updates (`Hash::check`), token-based password reset, and `422` validation responses.
- [x] **9.2 Profile Settings UI (`/dashboard/profile`) & Recovery Pages (`/forget-password`, `/reset-password`)**
  - Acceptance: Updates profile name/bio/avatar/password and syncs client auth state.
- [x] **9.3 Feature Tests for Profile, Password Update & Recovery**
  - Acceptance: Added backend tests covering profile updates, password changes, and forgot/reset flows.

---

## Phase 10: URL Query Sync, Reading Time Estimate & UX Polish
- [x] **10.1 Sync Page & Filter State with URL Query Params**
  - Acceptance: `page`, `per_page`, `search`, and filters sync cleanly with URL query string on `/posts` and `/dashboard/posts`.
- [x] **10.2 Reading Time Estimate, Copy Article Link & Keyboard Shortcuts**
  - Acceptance: Dynamic reading time badge (`X mnt baca`), clipboard share button with Sonner feedback, and keyboard shortcut support (`Ctrl+K`).

---

## Phase 11: Final Regression Suite & `README.md` Updates
- [x] **11.1 Full Regression Suite & Playwright E2E Verification**
  - Acceptance: Backend (`php artisan test`, `./vendor/bin/pint --test`), frontend (`tsc`, `eslint`, `build`), and Playwright E2E pass.
- [x] **11.2 Update Root `README.md`**
  - Acceptance: Root README reflects full Docker stack, endpoints, and verification commands.

---

## Phase 12: Editorial CMS — Cover Dropzone, WYSIWYG Editor, Draft/Published/Scheduled Status & Scheduling (`published_at`)
- [x] **12.1 Migration, Model & API Support for `header_image`, `status`, and `published_at`**
  - Acceptance: Automatic due scheduled-post promotion (`Post::promoteDueScheduledPosts()`) and status filtering.
- [x] **12.2 `HeaderImageDropzone` (Drag-and-Drop + Canvas Crop + Presets)**
  - Acceptance: Upload/crop 16:9 covers stored reliably and displayed across cards and post detail views.
- [x] **12.3 `RichTextEditor` (WYSIWYG) & Safe Rich Content Renderer**
  - Acceptance: Rich formatting toolbar with Visual/HTML toggle and sanitized HTML rendering (`RichContentRenderer`).
- [x] **12.4 Status Selector (`Published` / `Draft` / `Scheduled`), Publish Date & Filters**
  - Acceptance: Consistent status badges and scheduled datetime picker across create/edit flows and tables.

---

## Phase 13: Read Analytics (`views_count`) & Daily Views Chart (`post_daily_views`)
- [x] **13.1 `post_daily_views` Table, Atomic View Tracking & Daily Stats API**
  - Acceptance: Atomic view counter via `Post::recordView()`, `?track_view=0` bypass for previews/edits, and 14-day series in `/api/stats/daily-views`.
- [x] **13.2 Seeded SVG Covers, Rich HTML Content & 14-Day Read History**
  - Acceptance: `PostSeeder` populates rich editorial content and realistic daily view metrics.
- [x] **13.3 `DailyViewsChart` Component across Dashboard & Detail Pages**
  - Acceptance: Responsive 7-day / 14-day interactive chart with totals, daily average, and peak day metrics.

---

## Phase 14: Password Complexity, API Message Standardization (`header` & `body`), Sonner Toast Redesign & Zod Validation
- [x] **14.1 Complex 12+ Character Password Policy (`RegisterRequest` & `AuthTest`)**
  - Acceptance: Enforces 12+ chars with uppercase, lowercase, digits, and symbols plus structured `422` validation feedback.
- [x] **14.2 Standardized API Message Envelope (`header` & `body`)**
  - Acceptance: Unified `{ header, body, message }` / RFC 9457 error formatting across controllers and `bootstrap/app.php`.
- [x] **14.3 Theme-Aware Sonner Toast Redesign**
  - Acceptance: `AppToaster.tsx` & `notify.ts` display clean server action notifications without spamming field-level `422` errors.
- [x] **14.4 Zod Form Schemas, Password Strength Indicator & Error Micro-Animations**
  - Acceptance: Zod schemas in `validations.ts`, live `PasswordRequirementIndicator`, and animated `FieldErrorMessage`.

---

## Phase 15: Data Fetching, Caching & Revalidation with SWR (`useSWR` & `SWRConfig`)
- [x] **15.1 Global `SWRProvider` & Custom Hooks (`src/lib/swr.ts`)**
  - Acceptance: Configured global SWR provider and hooks integrated with cache mutation helpers (`revalidatePostsAndStats()`, `clearAllSWRCache()`).
- [x] **15.2 Migrate Archive, Dashboard, User Directory & Detail/Edit to `useSWR`**
  - Acceptance: Replaced manual fetch effects with reactive SWR hooks across pages.
- [x] **15.3 SWR Build & E2E Verification**
  - Acceptance: Production build and E2E suites pass with zero console errors.

---

## Phase 16: Dashboard Analytics Visualizations with Recharts (`ComposedChart`, `BarChart`, `PieChart`)
- [x] **16.1 Migrate `DailyViewsChart.tsx` to Recharts (`ComposedChart`)**
  - Acceptance: Responsive `Area` + `Bar` visualization with theme-aware tokens and custom tooltip.
- [x] **16.2 Author Contributions (`BarChart`) & Status Distribution (`PieChart`) on `/dashboard`**
  - Acceptance: Dashboard analytics render responsive horizontal bar and donut charts synced with `cukup-terang` / `cukup-kopi` themes.
- [x] **16.3 Recharts Build & E2E Regression Check**
  - Acceptance: Production build and Playwright assertions confirm `.recharts-surface` renders cleanly.

---

## Phase 17: Admin User Lifecycle, Activity Logs, Global Search & Unified DataTables
- [x] **17.1 Admin User Management (`GET/POST/PUT/DELETE /api/users`, Approve/Deactivate/Reactivate)**
  - Acceptance: Defaults to latest-created ordering (`sort=latest`), supports 1:1 monochrome avatar uploads, enforces a `422` guard preventing deletion of authors with existing posts, and restricts access to admins (`403`).
- [x] **17.2 Immutable Audit Trail (`activity_logs`), Profile Security & Notifications**
  - Acceptance: Tracks auth, profile, post, and user-management events; displays last 5 logins on `/dashboard/profile` and article activity notifications linking to `/dashboard/posts`.
- [x] **17.3 Unified DataTable Toolbar, Portal Filters & Global Search Modal (`Cmd+K`)**
  - Acceptance: Portaled `DropdownSelect` eliminates clipping inside tables/modals, while centered `GlobalSearchModal` searches published and team articles smoothly.

---

## Phase 18: Canonical Migrations, Media Assets, Reports & Automated Verification Suite
- [x] **18.1 Canonical Schema Consolidation (6 Migrations) & Rich Seeders**
  - Acceptance: Clean `php artisan migrate:fresh --seed` initializes 7 accounts (uniform `Pekanbaru@123` credentials, 1:1 monochrome avatars), 20 real-cover long-form articles (20 paragraphs each + inline photography), randomized 14-day analytics, and cohesive activity logs.
- [x] **18.2 Consolidated Test Reports (`/report/testing`), SVG ERDs & Showcase Documentation**
  - Acceptance: All automated reports route to `/report/testing/`, database schema SVGs and UI showcase Markdown live under `/report/`, and root docs (`README.md`, `PRD.md`, `RULES.md`, `ARCHITECTURE.md`, `AGENTS.md`) accurately mirror the finished system.
