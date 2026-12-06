# Product Requirements Document (PRD) — Garuda Cyber Post Management App

> **Primary Reference:** [TECHNICAL_TEST.md](./TECHNICAL_TEST.md)  
> **Required Stack:** Laravel (REST API + Sanctum) & Next.js App Router (TypeScript + Tailwind CSS + DaisyUI)  
> **Database:** MySQL or PostgreSQL (via Laravel Migrations)

---

## 1. Product Overview & Objectives

### 1.1 Product Summary
A web application for editorial post management built on a *decoupled* client-server architecture:
- **Backend (`/laravel`):** Provides a Laravel RESTful API with token-based authentication (Laravel Sanctum), server-side pagination, input validation, and ownership-based authorization.
- **Frontend (`/nextjs`):** Provides a modern Next.js App Router web interface consuming the Laravel REST API and using **DaisyUI** components for clean, consistent, responsive styling.

### 1.2 Objectives & Evaluation Criteria
1. **Complete End-to-End Functionality:** All Authentication flows (`Sign Up`, `Sign In`, `Sign Out`) and Post Management CRUD operations (`List + Pagination`, `Detail`, `Create`, `Edit`, `Delete`) work seamlessly across backend and frontend.
2. **REST API Contract Compliance:** Accurate HTTP status codes (`200`, `201`, `401`, `403`, `404`, `422`), server-side pagination (`5` or `10` items per page), and Bearer token protection.
3. **Data Security & Authorization:** Users can only modify or delete their own posts; unauthorized attempts are strictly rejected with `403 Forbidden`.
4. **Code Quality & Runnability:** Git monorepo structured into `/laravel` and `/nextjs`, documented with `.env.example`, `README.md`, and `docker-compose.yml` to run the entire stack cleanly.

---

## 2. User Stories & Acceptance Criteria

### 2.1 Authentication

#### US-01: Sign Up (New Account Registration)
- **As a** visitor, **I want to** register a new account using my name, email, and password **so that** I can access post management features.
- **Acceptance Criteria:**
  - The registration form accepts `name`, `email`, `password`, and `password_confirmation`.
  - Backend validation enforces `name` (required, string, min 3, max 255), `email` (required, valid email, unique in `users`), and `password` (confirmed, min 12 chars with uppercase, lowercase, digit, and symbol).
  - If validation fails, the backend returns **`422 Unprocessable Entity`** with per-field errors, and the UI displays them beneath each field.
  - On success, the backend stores the hashed password with `status = pending_approval` for administrator review and returns **`201 Created`** (direct token issuance applies to invited/approved accounts).

#### US-02: Sign In (User Login)
- **As a** registered user, **I want to** sign in using my email and password **so that** I receive an access token to manage posts.
- **Acceptance Criteria:**
  - The login form accepts `email` and `password`.
  - Invalid payload format returns **`422 Unprocessable Entity`**.
  - Incorrect `email` / `password` returns **`401 Unauthorized`** with a generic credential error message.
  - Valid credentials return **`200 OK`** with `user` and `token` (Sanctum personal access token).

#### US-03: Sign Out (User Logout)
- **As an** authenticated user, **I want to** sign out **so that** my active session and access token are revoked.
- **Acceptance Criteria:**
  - Sign Out action calls `POST /api/logout` with `Authorization: Bearer <token>`.
  - Backend revokes the current token and returns **`200 OK`**.
  - Calls without a valid token return **`401 Unauthorized`**.
  - UI clears local session state and redirects to `/login`.

---

### 2.2 Post Management (CRUD)

#### US-04: List Posts with Server-Side Pagination
- **As a** user, **I want to** browse posts page by page **so that** listings remain fast and easy to navigate.
- **Acceptance Criteria:**
  - `GET /api/posts` supports `page` and `per_page` (`5`, `9`, or `10`, default `10`).
  - Pagination runs **server-side** via database/Eloquent (`paginate()`), never slicing all rows client-side.
  - Each item includes `id`, `slug`, `title`, `content`, author info (`user.id`, `user.name`), timestamps, and ownership metadata (`user_id` / `is_owner`).
  - UI displays posts with DaisyUI components, `per_page` selector (`5` / `10`), pagination controls, and clean empty states.

#### US-05: View Post Detail
- **As a** reader or author, **I want to** view a full post **so that** I can read the complete content and author details.
- **Acceptance Criteria:**
  - `GET /api/posts/{key}` returns **`200 OK`** with full post details and author `user` info.
  - Non-existent posts return **`404 Not Found`**.
  - UI (`/posts/[slug]`) displays the title, full content, author metadata, back button, and Edit/Delete actions **only when** the signed-in user owns the post.

#### US-06: Create Post
- **As an** authenticated user, **I want to** create a new post **so that** I can publish content.
- **Acceptance Criteria:**
  - `POST /api/posts` validates `title` (`required|string|max:255`) and `content` (`required|string`).
  - `user_id` is assigned server-side from `$request->user()->id` (never trusted from request body).
  - Validation failures return **`422 Unprocessable Entity`**.
  - Success returns **`201 Created`** with the newly created post.

#### US-07: Edit Own Post
- **As an** authenticated user, **I want to** edit my own post **so that** I can update its title or content.
- **Acceptance Criteria:**
  - `PUT /api/posts/{key}` verifies existence (`404` if missing) and ownership (`$post->user_id === $request->user()->id`).
  - Attempts by non-owners return **`403 Forbidden`**.
  - Invalid payloads return **`422 Unprocessable Entity`**.
  - Valid owner updates return **`200 OK`** with updated post data.

#### US-08: Delete Own Post
- **As an** authenticated user, **I want to** delete my own post **so that** unwanted content is removed.
- **Acceptance Criteria:**
  - `DELETE /api/posts/{key}` verifies existence (`404` if missing) and ownership (`403 Forbidden` if not owned).
  - Valid owner deletion deletes the record and returns **`200 OK`**.
  - UI requires confirmation via a DaisyUI `modal` prior to sending `DELETE`.

---

## 3. Functional Requirements & HTTP Status Code Matrix

| Feature | Method & Endpoint | Auth Required | Request Payload / Query | Success Response | Error Status Codes |
|---|---|---|---|---|---|
| Sign Up | `POST /api/register` | No | `name`, `email`, `password`, `password_confirmation` | `201 Created` (`user`, `token`) | `422` (validation failed) |
| Sign In | `POST /api/login` | No | `email`, `password` | `200 OK` (`user`, `token`) | `401` (invalid credentials), `422` (validation failed) |
| Sign Out | `POST /api/logout` | Yes (`Bearer`) | — | `200 OK` (`message`) | `401` (unauthenticated) |
| List Posts | `GET /api/posts` | Public / Optional `Bearer` | `?page=1&per_page=10` (`5`, `9`, or `10`) | `200 OK` (paginated `data`, `links`, `meta`) | `422` (invalid query param) |
| Detail Post | `GET /api/posts/{key}` | Public / Optional `Bearer` | — | `200 OK` (`data`) | `404` (not found) |
| Create Post | `POST /api/posts` | Yes (`Bearer`) | `title`, `content`, editorial fields | `201 Created` (`data`) | `401` (unauthenticated), `422` (validation failed) |
| Update Post | `PUT /api/posts/{key}` | Yes (`Bearer`) | `title`, `content`, editorial fields | `200 OK` (`data`) | `401`, `403` (not owner), `404`, `422` |
| Delete Post | `DELETE /api/posts/{key}` | Yes (`Bearer`) | — | `200 OK` (`message`) | `401`, `403` (not owner), `404` |

> **Status Code Contract Note:**  
> All required status codes (`200`, `201`, `401`, `403`, `404`, `422`) must be accurately implemented and covered by automated tests.

---

## 4. Data Model Requirements

All tables are created via **Laravel Migrations** (6 canonical migration files) on **PostgreSQL 16**. Full column-level details and SVG ERDs are maintained in [database-schema-report.md](./report/database-schema-report.md).

### 4.1 `users` Table
| Column | Data Type | Constraint | Notes |
|---|---|---|---|
| `id` | `BIGINT` (`BIGSERIAL`) | Primary Key, Auto Increment | Unique user ID |
| `name` | `VARCHAR(255)` | Not Null | User full name |
| `email` | `VARCHAR(255)` | Not Null, Unique | Login email |
| `role`, `status` | `VARCHAR(20)` / `VARCHAR(32)` | Default `author` / `active` | RBAC role and account lifecycle status |
| `avatar`, `job_title`, `bio` | `TEXT` / `VARCHAR(120)` / `TEXT` | Nullable | Editorial author profile fields |
| `password` | `VARCHAR(255)` | Not Null | Hashed password (`bcrypt`) |
| `invitation_token`, `approved_by`, `last_login_at` | `VARCHAR` / `BIGINT` FK / `TIMESTAMP` | Nullable | Invitation workflow, approval tracking, and audit login time |
| `created_at`, `updated_at` | `TIMESTAMP` | Nullable | Audit timestamps |

### 4.2 `personal_access_tokens` Table
- Standard **Laravel Sanctum** table with APCu in-memory verification caching via `App\Models\PersonalAccessToken`.

### 4.3 `posts` & `post_daily_views` Tables
| Column (`posts`) | Data Type | Constraint | Notes |
|---|---|---|---|
| `id` | `UUID` | Primary Key | UUID primary key |
| `user_id` | `BIGINT` | Not Null, FK → `users(id)` `ON DELETE CASCADE` | Post owner / author |
| `title`, `slug`, `subtitle` | `VARCHAR(255)` | `slug` Unique | Headline, URL slug, standfirst |
| `content`, `header_image` | `TEXT` | `header_image` Nullable | Sanitized HTML body & uploaded cover URL (`uploads/artikel/{uuid}/`) |
| `category`, `tags`, `meta_title`, `meta_description` | `VARCHAR` / `JSON` / `TEXT` | Nullable | Editorial taxonomy & SEO metadata |
| `status`, `published_at`, `views_count` | `VARCHAR(20)` / `TIMESTAMP` / `BIGINT` | Indexed | Workflow (`draft`/`scheduled`/`published`) and view tally |
| `created_at`, `updated_at` | `TIMESTAMP` | Nullable | Timestamps |

- **`post_daily_views`**: Daily per-article read aggregates (`post_id`, `viewed_date`, `views_count`, unique `(post_id, viewed_date)`).
- **`activity_logs`**: Append-only audit trail (`user_id`, `target_user_id`, `actor_name`, `actor_email`, `category`, `action`, `description`, `subject_type`, `subject_id`, `metadata`, `ip_address`, `user_agent`, `created_at`).

---

## 5. UI/UX Requirements (Next.js App Router + DaisyUI)

### 5.1 Page Structure (App Router)
| Route | Access | Description |
|---|---|---|
| `/` | Public | Editorial landing page with quick navigation |
| `/posts` | Public | Published article listing with server-side pagination, search, and filters |
| `/posts/[slug]` | Public | Full article detail with author card, TOC, read-time & daily trend chart |
| `/tentang` | Public | System architecture, stack, and live API contract reference |
| `/login`, `/register`, `/forget-password`, `/reset-password`, `/activate-account` | Guest Only | Unified `(auth)` layout for sign-in, registration, recovery, and invitation activation |
| `/dashboard` | Authenticated | Overview KPI metrics, analytics charts, recent archive summary |
| `/dashboard/posts` | Authenticated | Editorial management DataTable with server-side pagination, filtering, and owner actions |
| `/dashboard/posts/create` | Authenticated | Unified create & edit article editor (`?slug=` / `?id=`) with `403`/`404`/`422` handling |
| `/dashboard/posts/preview` | Authenticated | Read-only editorial article preview |
| `/dashboard/users` | Admin Only | User directory (`sort=latest` default), invite/edit/status/avatar modals, and post-delete guard |
| `/dashboard/history` | Admin Only | Activity audit log table with category/actor/date filters |
| `/dashboard/profile` | Authenticated | Profile settings, compact avatar cropper, password change, and last 5 logins |
| `/dashboard/about` | Authenticated | In-dashboard technical documentation |

### 5.2 DaisyUI Components Used
Keep UI clean and cohesive using DaisyUI + Tailwind CSS:
- **Layout & Navigation:** `navbar`, `drawer`, responsive containers, user avatar & Sign Out confirmation modal.
- **Content & Forms:** `card`, `fieldset`, `label`, `input`, `textarea`, `select`, custom dropzone and rich text editor.
- **Actions & Feedback:** `btn`, `alert`, `badge`, `loading` / `skeleton`, Sonner toast notifications.
- **Pagination & Confirmation:** `join` / `join-item` for pagination controls; `dialog.modal` for confirmation dialogs.

### 5.3 Route Guard & Error Handling
- Protected dashboard pages verify active auth session and clear stale local tokens on `401 Unauthorized`, redirecting to `/login`.
- On `422 Unprocessable Entity`, map and display field-level errors directly below the corresponding inputs.
- On `403 Forbidden` or `404 Not Found`, display clear feedback and navigation back to safe routes.

---

## 6. Deliverables & Bonus Scope

1. **Single Git Monorepo:**
   - `/laravel` — Laravel REST API source, migrations, tests, and `.env.example`.
   - `/nextjs` — Next.js App Router + Tailwind/DaisyUI source and `.env.example`.
2. **Documentation:**
   - Root `README.md` covering prerequisites, local and Docker setup, API overview, and technical notes.
   - Supporting project docs (`TECHNICAL_TEST.md`, `PRD.md`, `RULES.md`, `AGENTS.md`, `ARCHITECTURE.md`, `TASKS.md`).
3. **Bonus:**
   - Root `docker-compose.yml` running PostgreSQL, Laravel (FrankenPHP), and Next.js (standalone behind Caddy) via `docker compose up --build`.
