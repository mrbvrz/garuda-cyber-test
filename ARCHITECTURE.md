# System Architecture & API Contract

This document defines the technical architecture, authentication and authorization flow, directory structure, JSON API payload contracts, and Docker Compose topology for the **Garuda Cyber Technical Test** application.

---

## 1. High-Level Architecture

The application uses a *decoupled client-server* architecture inside a single monorepo:
- **Next.js (App Router + DaisyUI)** runs on port `3000` (standalone behind Caddy 2) and communicates with the backend via HTTP REST API (`application/json` + Bearer Token).
- **Laravel (Sanctum REST API + FrankenPHP)** runs on port `8000` and handles token authentication, payload validation, ownership authorization (`PostPolicy`), and database queries with server-side pagination.
- **Database (PostgreSQL 16)** stores application tables (`users`, `personal_access_tokens`, `posts`, `post_daily_views`, `activity_logs`).

```mermaid
flowchart LR
    Browser["Browser (User)"] --> NextJS["Next.js App Router + Caddy 2 (:3000)"]
    NextJS -- "HTTP JSON + Bearer Token" --> Laravel["Laravel REST API + FrankenPHP (:8000)"]
    Laravel -- "Eloquent ORM & Migrations" --> DB["PostgreSQL 16 (:5432)"]
```

---

## 2. Authentication & Post Authorization Flow

```mermaid
sequenceDiagram
    actor User
    participant UI as Next.js UI
    participant API as Laravel API
    participant DB as Database

    User->>UI: Submit Login (email, password)
    UI->>API: POST /api/login
    API->>DB: Verify user & password hash
    alt Invalid Credentials
        API-->>UI: 401 Unauthorized
        UI-->>User: Display error notification
    else Valid Credentials
        API->>DB: Create Sanctum personal_access_token
        API-->>UI: 200 OK { user, token }
        UI-->>User: Save token & redirect to /dashboard
    end

    User->>UI: Request Edit/Delete Post {key}
    UI->>API: PUT/DELETE /api/posts/{key} (Bearer token)
    API->>DB: Authenticate token & find Post {key}
    alt Post Not Found
        API-->>UI: 404 Not Found
    else Not Owner (post.user_id != user.id)
        API-->>UI: 403 Forbidden
    else Is Owner
        API->>DB: Update/Delete Post
        API-->>UI: 200 OK
    end
```

---

## 3. Directory Structure

### 3.1 Backend (`/laravel`)
```text
laravel/
├── app/
│   ├── Http/
│   │   ├── Controllers/Api/
│   │   │   ├── ActivityLogController.php
│   │   │   ├── AuthController.php
│   │   │   ├── DashboardController.php
│   │   │   ├── PostController.php
│   │   │   ├── UploadController.php
│   │   │   └── UserController.php
│   │   ├── Requests/
│   │   │   ├── RegisterRequest.php
│   │   │   ├── LoginRequest.php
│   │   │   ├── PostFormRequest.php
│   │   │   ├── StorePostRequest.php
│   │   │   └── UpdatePostRequest.php
│   │   └── Resources/
│   │       ├── ActivityLogResource.php
│   │       ├── UserResource.php
│   │       └── PostResource.php
│   ├── Models/
│   │   ├── ActivityLog.php
│   │   ├── PersonalAccessToken.php
│   │   ├── PostDailyView.php
│   │   ├── User.php
│   │   └── Post.php
│   ├── Policies/
│   │   └── PostPolicy.php
│   └── Support/
│       └── AuthRateLimiter.php
├── bootstrap/
│   └── app.php                # API routing & RFC 9457 JSON exception rendering
├── config/
│   └── cors.php               # Allowed Next.js origin
├── database/
│   ├── factories/
│   ├── migrations/            # 6 canonical schema migrations
│   └── seeders/               # DatabaseSeeder, PostSeeder & assets/ (avatars + 28 real photos)
├── routes/
│   └── api.php
├── tests/
│   ├── Feature/
│   └── Pest/
├── .env.example
└── Dockerfile
```

### 3.2 Frontend (`/nextjs`)
```text
nextjs/
├── src/
│   ├── app/
│   │   ├── (auth)/            # Login, register, recovery & invitation routes
│   │   ├── dashboard/         # Overview, posts (+ create/preview), users, history, profile, about
│   │   ├── posts/             # Public published article listing & detail ([slug])
│   │   ├── tentang/           # Public system architecture page
│   │   ├── layout.tsx         # Root layout + SWRProvider + AppToaster + fonts
│   │   ├── globals.css        # Tailwind CSS 4 + DaisyUI 5 themes
│   │   └── page.tsx           # Editorial landing page
│   ├── components/            # Navbar, footer, charts, modals, forms, DataTable, UI primitives
│   └── lib/
│       ├── api.ts             # Fetch wrapper + Bearer token + error parser
│       ├── auth.ts            # Session & role helpers
│       ├── swr.ts             # SWR hooks & cache revalidation
│       ├── validations.ts     # Zod schemas
│       └── types.ts           # TypeScript contracts
├── docker/Caddyfile
├── .env.example
├── package.json
└── Dockerfile
```

---

## 4. API JSON Contracts

All endpoints accept and return `application/json` (errors follow RFC 9457 `application/problem+json`).

### 4.1 Authentication Endpoints

#### `POST /api/register`
- **Request:**
```json
{
  "name": "Budi Santoso",
  "email": "budi@example.com",
  "password": "Password123!@#",
  "password_confirmation": "Password123!@#"
}
```
- **Response `201 Created`:**
```json
{
  "message": "Pendaftaran berhasil dikirim dan menunggu persetujuan admin.",
  "user": {
    "id": 8,
    "name": "Budi Santoso",
    "email": "budi@example.com",
    "role": "author",
    "status": "pending_approval"
  },
  "requires_approval": true
}
```
*(Rate limited by `AuthRateLimiter`; returns HTTP `429 Too Many Requests` via RFC 9457 `application/problem+json` if quota exceeded.)*
```
- **Response `422 Unprocessable Entity`:**
```json
{
  "type": "about:blank",
  "title": "Validasi Gagal",
  "status": 422,
  "detail": "Periksa kembali isian formulir yang ditandai sebelum melanjutkan.",
  "errors": {
    "email": ["The email has already been taken."]
  }
}
```

#### `POST /api/login`
- **Request:**
```json
{
  "email": "budi@example.com",
  "password": "Password123!@#"
}
```
- **Response `200 OK`:**
```json
{
  "message": "Login successful.",
  "user": {
    "id": 1,
    "name": "Budi Santoso",
    "email": "budi@example.com"
  },
  "token": "2|plainTextSanctumTokenValue"
}
```
- **Response `401 Unauthorized`:**
```json
{
  "message": "Invalid credentials."
}
```

#### `POST /api/logout` (Protected: `auth:sanctum`)
- **Headers:** `Authorization: Bearer <token>`
- **Response `200 OK`:**
```json
{
  "message": "Logged out successfully."
}
```
- **Response `401 Unauthorized`:**
```json
{
  "message": "Unauthenticated."
}
```

---

### 4.2 Post Management Endpoints

#### `GET /api/posts?page=1&per_page=10`
- **Query Params:**
  - `page` (integer, default `1`)
  - `per_page` (`5`, `9`, or `10`, default `10`)
  - `search`, `mine`, `status`, `author_id`, `sort` (`latest`, `oldest`, `popular`)
- **Response `200 OK`:**
```json
{
  "data": [
    {
      "id": "0196...",
      "slug": "judul-post-pertama",
      "user_id": 1,
      "title": "Judul Post Pertama",
      "subtitle": null,
      "content": "<p>Isi konten lengkap post...</p>",
      "status": "published",
      "is_owner": true,
      "user": {
        "id": 1,
        "name": "Budi Santoso",
        "email": "budi@example.com"
      },
      "created_at": "2026-12-02T09:00:00.000000Z",
      "updated_at": "2026-12-02T09:00:00.000000Z"
    }
  ],
  "links": {
    "first": "http://localhost:8000/api/posts?page=1",
    "last": "http://localhost:8000/api/posts?page=3",
    "prev": null,
    "next": "http://localhost:8000/api/posts?page=2"
  },
  "meta": {
    "current_page": 1,
    "from": 1,
    "last_page": 3,
    "per_page": 10,
    "to": 10,
    "total": 25
  }
}
```

#### `GET /api/posts/{key}`
- Accepts UUID `id` or article `slug`.
- **Response `200 OK`:** returns `{ "data": { ... } }`
- **Response `404 Not Found`:** returns RFC 9457 `404` payload.

#### `POST /api/posts` (`auth:sanctum`)
- **Request:**
```json
{
  "title": "Judul Post Baru",
  "content": "<p>Konten post baru yang informatif.</p>",
  "status": "published"
}
```
- **Response `201 Created`:** returns created post envelope with `data`.

#### `PUT /api/posts/{key}` (`auth:sanctum`)
- **Request:** `{ "title": "...", "content": "..." }`
- **Response `200 OK`:** returns updated `data` object.
- **Response `403 Forbidden`** when `post.user_id !== auth()->id()`
- **Response `404 Not Found`** when post does not exist
- **Response `422 Unprocessable Entity`** when validation fails

#### `DELETE /api/posts/{key}` (`auth:sanctum`)
- **Response `200 OK`:** deletion confirmation message
- **Response `403 Forbidden`** when `post.user_id !== auth()->id()`
- **Response `404 Not Found`** when post does not exist

---

### 4.3 Profile, User Directory, Analytics & Audit Endpoints

| Endpoint | Auth / Role | Purpose |
|---|---|---|
| `GET /api/user`, `PUT /api/profile`, `PUT /api/profile/password`, `PUT /api/profile/avatar` | Authenticated | Current profile sync, biodata update, verified password change, and 1:1 avatar update |
| `POST /api/uploads` | Authenticated | Secure image upload for post covers/inline photos (`uploads/artikel/{uuid}/`) and user avatars (`uploads/avatar/`) |
| `GET /api/stats/summary`, `GET /api/stats/daily-views`, `GET /api/stats/authors` | Authenticated | Live dashboard KPI totals, 14-day read series, and per-author post breakdown |
| `GET/POST/PUT/DELETE /api/users*`, `approve`, `deactivate`, `reactivate`, `resend-invitation` | Admin Only | Latest-first user directory (`sort=latest`), invitations, role/avatar edits, and `422` post-ownership delete guard |
| `GET /api/activity-logs` | Authenticated / Admin | Immutable audit trail & notification feed (article notifications visible across team; full history admin-only) |

---

## 5. Docker Compose Topology

`docker-compose.yml` at the repository root connects 3 services inside one Docker network:

| Service | Image / Build | Host → Container Port | Notes |
|---|---|---|---|
| `database` | `postgres:16-alpine` | `5433:5432` | Persistent named volume `pgdata` & `healthcheck` |
| `backend` | Build `./laravel/Dockerfile` (FrankenPHP 1 + PHP 8.4) | `8000:8000` | Waits for `database` healthy, runs migrations & `storage:link`, warms caches, serves Laravel Octane API |
| `frontend` | Build `./nextjs/Dockerfile` (Next.js standalone + Caddy 2) | `3000:3000` | Caddy 2 serves compressed Next.js standalone with security headers (`NEXT_PUBLIC_API_URL=http://localhost:8000/api`) |
