# Project Rules — Garuda Cyber Technical Test

Mandatory rules for AI coding agents working in this repository (`/laravel` + `/nextjs`). Full details are available in [RULES.md](../../RULES.md) and [PRD.md](../../PRD.md).

## Hard Constraints
- **Monorepo Layout:** Backend code resides in `/laravel` and frontend code resides in `/nextjs` within a single Git repository.
- **Tech Stack:** Laravel 13 REST API + Next.js 16 (App Router, TypeScript) + Tailwind CSS 4 + **DaisyUI 5** + **PostgreSQL 16** (or MySQL).
- **Authentication:** Token-based authentication using **Laravel Sanctum** (`Authorization: Bearer <token>`). Required endpoints: `POST /api/register`, `POST /api/login`, `POST /api/logout`.
- **Post Endpoints:** Post mutation and private listing endpoints under `/api/posts*` must enforce `auth:sanctum`:
  - `GET /api/posts` (pagination must be **server-side**: `5`, `9`, or `10` items per page)
  - `GET /api/posts/{key}`
  - `POST /api/posts`
  - `PUT /api/posts/{key}` (post owner only)
  - `DELETE /api/posts/{key}` (post owner only)
- **HTTP Status Codes:** Consistently return `200`, `201`, `401`, `403`, `404`, and `422` per scenario.
- **Migrations & Env:** Create all database tables through Laravel Migrations; keep `.env.example` up to date.

## Coding Conventions
- **Laravel:** Use `FormRequest` for validation (`422`), `PostPolicy` for ownership (`403`), `PostResource` for JSON formatting, and eager loading (`Post::with('user')`). Ensure `api/*` exceptions always render JSON.
- **Next.js:** Use App Router + TypeScript, centralized API wrappers sending `Accept: application/json`, and DaisyUI components (`navbar`, `card`, `btn`, `input`, `textarea`, `alert`, `join`, `modal`). Handle `401` (redirect `/login`), `403` (access denied), `404`, and `422` (field validation errors).
- **Boundaries:** Never commit `.env`, `vendor/`, or `node_modules/`. Never paginate on the client side. Never permit users to edit or delete posts owned by other users.
