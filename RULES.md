# Project Rules & Engineering Standards

This document defines mandatory constraints (*hard constraints*) and technical standards for all code implementations in the **Garuda Cyber Technical Test** repository (`/laravel` and `/nextjs`).

---

## 1. Hard Constraints

The following rules come directly from the assignment requirements and **must never be violated**:

1. **Monorepo Structure:** All source code lives in a **single Git repository** with clearly separated directories:
   - `/laravel` → Backend REST API (Laravel 13 + Sanctum + FrankenPHP Octane)
   - `/nextjs` → Frontend Web Application (Next.js 16 App Router + Tailwind CSS 4 + DaisyUI 5)
   - `/tests`, `/scripts`, `/report` → Automated Pest/E2E/k6/Security suites and generated documentation/testing reports
2. **Token-Based Authentication:** Authentication must use **Laravel Sanctum** (`Authorization: Bearer <token>`). Do not replace Bearer token API auth with stateful Laravel Breeze/session-only auth.
3. **Protected Post Endpoints:** Write endpoints under `/api/posts` and `/api/posts/{id}` must be protected by `auth:sanctum`. Requests without a valid token must return **`401 Unauthorized`**.
4. **Data Ownership Authorization:** Users may only edit (`PUT /api/posts/{id}`) and delete (`DELETE /api/posts/{id}`) their own posts (`$post->user_id === $request->user()->id`). Violations must be rejected with **`403 Forbidden`** (not `401` and not `404`).
5. **Mandatory Server-Side Pagination:** `GET /api/posts` must perform pagination on the server/database (`5` or `10` items per page, default `10`). Never send the entire database table to the frontend to slice client-side.
6. **Exact HTTP Status Codes:** The backend must return status codes matching each scenario:
   - `200 OK`: Login succeeded, Logout succeeded, GET list/detail succeeded, PUT update succeeded, DELETE succeeded.
   - `201 Created`: Register (`POST /api/register`) succeeded, Create Post (`POST /api/posts`) succeeded.
   - `401 Unauthorized`: Missing/invalid token or invalid login credentials (`email`/`password`).
   - `403 Forbidden`: Authenticated user attempts to modify or delete another user's post.
   - `404 Not Found`: Requested post `{id}` does not exist.
   - `422 Unprocessable Entity`: Input payload validation failed.
7. **Database & Migrations:** Use **MySQL** or **PostgreSQL** (not SQLite as the primary or Docker configuration). Create all tables using Laravel Migrations and include `.env.example`.
8. **UI Framework:** The Next.js UI must use **DaisyUI** (on top of Tailwind CSS) with clean, consistent components.

---

## 2. Backend Standards (`/laravel`)

### 2.1 Routing & Middleware
- Define all API endpoints in `routes/api.php` (Laravel automatically applies the `/api` prefix).
- Ensure endpoints are available as specified:
  - Public: `POST /api/register`, `POST /api/login`, `POST /api/forgot-password`, `POST /api/reset-password`, `POST /api/invitations/accept`, `GET /api/posts`, `GET /api/posts/{key}`
  - Protected (`auth:sanctum`): `POST /api/logout`, `GET /api/user`, `PUT /api/profile*`, `POST /api/uploads`, `GET /api/stats/*`, `GET/POST/PUT/DELETE /api/users*`, `GET /api/activity-logs`, `POST /api/posts`, `PUT /api/posts/{key}`, `DELETE /api/posts/{key}`
- Ensure the API always returns JSON (configure exception/middleware rendering in `bootstrap/app.php` so `api/*` always renders JSON even if `Accept: application/json` is omitted, returning structured `401` / `403` / `404` / `422` JSON payloads).

### 2.2 Validation (`FormRequest`)
- Use dedicated `FormRequest` classes for input operations (`RegisterRequest`, `LoginRequest`, `StorePostRequest`, `UpdatePostRequest`).
- Minimum validation rules:
  - `RegisterRequest`: `name` (`required|string|min:3|max:255`), `email` (`required|email|max:255|unique:users,email`), `password` (`required|string|min:12|regex:/[A-Z]/|regex:/[a-z]/|regex:/[0-9]/|regex:/[^A-Za-z0-9]/|confirmed`).
  - `LoginRequest`: `email` (`required|email`), `password` (`required|string`).
  - `StorePostRequest` & `UpdatePostRequest` (via `PostFormRequest`): `title` (`required|string|min:3|max:255`), `content` (`required|string|min:10`), plus optional `subtitle`, `header_image`, `category`, `tags`, `meta_title`, `meta_description`, `status`, and `published_at`.
  - `GET /api/posts`: `per_page` accepts `5`, `9`, or `10` (default `10`; validate or handle consistently).

### 2.3 Authorization (`PostPolicy`)
- Use `App\Policies\PostPolicy` for `update(User $user, Post $post)` and `delete(User $user, Post $post)` verifying `$user->id === $post->user_id`.
- Call `$this->authorize('update', $post)` or `Gate::authorize('update', $post)` in controllers prior to updates or deletions.

### 2.4 Models, Resources & CORS
- Define explicit Eloquent relationships: `User hasMany Post` and `Post belongsTo User`.
- Always eager-load `Post::with('user')` when querying post lists or details to avoid N+1 queries.
- Use `PostResource` (`JsonResource`) for consistent JSON output including `user` (`id`, `name`, `email`) and ownership flags (`user_id`, `is_owner`).
- Configure `config/cors.php` (and `FRONTEND_URL` in `.env.example`) so the Next.js origin (`http://localhost:3000`) can access `/api/*`.

### 2.5 Backend Testing
- Maintain both Laravel Feature Tests (`tests/Feature/*Test.php`) and the Pest API suite (`tests/Pest/api/*Test.php`) covering all happy paths, error status codes (`200`, `201`, `401`, `403`, `404`, `422`, `429`), server-side pagination, and cross-user authorization scenarios.

---

## 3. Frontend Standards (`/nextjs`)

### 3.1 Next.js App Router & TypeScript
- Use **Next.js App Router** (`src/app/`) with **TypeScript** strict mode.
- Keep API request wrappers (`src/lib/api.ts`) and auth/session helpers (`src/lib/auth.ts`) cleanly separated from UI components.
- Every HTTP request to the Laravel API must send:
  - `Accept: application/json`
  - `Content-Type: application/json`
  - `Authorization: Bearer <token>` (for authenticated requests)

### 3.2 DaisyUI & UX Consistency
- Use standard **DaisyUI** components (`navbar`, `card`, `btn`, `input`, `textarea`, `select`, `alert`, `badge`, `join`, `modal`, `loading`).
- Avoid unnecessary custom CSS when Tailwind + DaisyUI utilities already solve the styling cleanly.
- Every form (`Sign Up`, `Sign In`, `Create Post`, `Edit Post`) must:
  - Disable the submit button and show a loading spinner while submitting.
  - Display field-level error messages from Laravel `422` responses beneath the corresponding inputs.
  - Show clear error alerts/notifications for general errors (`401`, `403`, `500`).
- Post deletion must prompt confirmation via a DaisyUI `modal` before sending `DELETE /api/posts/{key}`.
- **Edit** and **Delete** controls may only be shown when `post.is_owner` / `post.user_id === currentUser.id`.

### 3.3 Route Guard & Auth State
- `/login` and `/register` are guest-only routes (redirect authenticated users away).
- Protected dashboard routes verify authentication state; on missing auth or `401` API responses, clear local session state and redirect to `/login`.
- Post creation and editing live inside `/dashboard/posts/create` (edit mode via `?slug=` / `?id=`); no public create/edit routes exist.

---

## 4. Environment, Git & Docker Rules

- **Secrets & `.env`:** Never commit real `.env` files to Git. Always maintain accurate `.env.example` files in `/laravel`, `/nextjs`, and the root directory.
- **Clean Repo:** Ensure `.gitignore` excludes `/laravel/vendor`, `/laravel/.env`, `/nextjs/node_modules`, `/nextjs/.next`, and `/nextjs/.env*` (except `.env.example`).
- **Docker Compose:** Root `docker-compose.yml` must boot `database` (`postgres:16-alpine`), `backend` (Laravel FrankenPHP), and `frontend` (Next.js standalone behind Caddy) cleanly without networking or CORS errors.

### Never
- Commit `.env`, `vendor/`, `node_modules/`, or any secrets/credentials.
