# AGENTS.md — AI Agent Operational Guide

This document serves as the primary operational guide for every AI Coding Agent working on the **Garuda Cyber Technical Test** repository.

---

## 1. Project Identity & Documentation Map

This project is an implementation of the **PT Garuda Cyber Indonesia Technical Test**: a post management web application (Authentication, RBAC User Lifecycle, Editorial Post CRUD with server-side pagination & analytics) powered by **Laravel 13 REST API (Sanctum + FrankenPHP Octane)** and **Next.js 16 App Router + Tailwind CSS 4 + DaisyUI 5 + SWR**.

Before starting work, agents must read the relevant documents from the map below:

| Document | Purpose | When to Read |
|---|---|---|
| [BRIEF.md](./BRIEF.md) | Official PT Garuda Cyber Indonesia project brief | When verifying mandatory scope & submission requirements |
| [PRD.md](./PRD.md) | User stories, functional specs, data model, & UX spec | Before designing or implementing any feature |
| [RULES.md](./RULES.md) | Hard constraints, status code contracts, backend/frontend coding standards | Every session before writing or reviewing code |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Sequence/flow diagrams, directory layout, JSON API contracts, Docker topology | Before modifying APIs, architecture, or Docker Compose |
| [TASKS.md](./TASKS.md) | Implementation phase order and verification checklist | To track progress and determine the next task |

---

## 2. Workspace Layout (Monorepo)

```text
garuda-cyber-test/
├── .agents/rules/project-rules.md   # Automated agent rules
├── BRIEF.md                         # Official PT Garuda Cyber Indonesia project brief
├── PRD.md                           # Product Requirements Document
├── RULES.md                         # Engineering & API standards
├── AGENTS.md                        # Agent operational guide (this file)
├── ARCHITECTURE.md                  # Architecture design & API contracts
├── TASKS.md                         # Roadmap & task checklist
├── docker-compose.yml               # Orchestration for PostgreSQL + Laravel + Next.js
├── README.md                        # Installation, architecture, security & report index
├── report/                          # Technical reports, SVG ERDs, UI screenshots & /testing
├── scripts/                         # Full-stack test & report orchestration scripts
├── tests/                           # Pest, Playwright E2E, k6 Performance & Security suites
├── laravel/                         # Backend REST API (Laravel + Sanctum + FrankenPHP)
└── nextjs/                          # Frontend App (Next.js App Router + DaisyUI)
```

---

## 3. Commands Reference

### 3.1 Backend (`/laravel`)
```bash
# Install dependencies
cd laravel && composer install

# Setup env & key
cp .env.example .env && php artisan key:generate

# Database migration (MySQL / PostgreSQL)
php artisan migrate

# Run API dev server (default port 8000)
php artisan serve

# Run automated tests
php artisan test

# Code formatting / linting (Laravel Pint)
./vendor/bin/pint --test
./vendor/bin/pint
```

### 3.2 Frontend (`/nextjs`)
```bash
# Install dependencies
cd nextjs && npm install

# Setup env
cp .env.example .env.local

# Run dev server (default port 3000)
npm run dev

# Type checking & Linting
npx tsc --noEmit
npm run lint

# Production build check
npm run build
```

### 3.3 Docker Compose (Root)
```bash
# Start full stack (Database + Laravel + Next.js)
docker compose up --build

# Stop all containers
docker compose down
```

---

## 4. Agent Workflow

1. **Understand Context:** Read [TASKS.md](./TASKS.md) to check the active phase, then load relevant sections from [PRD.md](./PRD.md), [RULES.md](./RULES.md), and [ARCHITECTURE.md](./ARCHITECTURE.md).
2. **Build Incrementally:** Work on one phase or module at a time (Backend Auth → Backend Post CRUD + Tests → Frontend Auth → Frontend Post UI → Docker Compose & README).
3. **Automated & Manual Verification:**
   - After every change in `/laravel`, run `php artisan test`.
   - After every change in `/nextjs`, run `npx tsc --noEmit`, `npm run lint`, and `npm run build` (or verify UI directly in the browser).
   - Ensure JSON contracts and status codes (`200`, `201`, `401`, `403`, `404`, `422`) stay consistent between the Laravel API and Next.js client.

---

## 5. Agent Boundaries

### Always
- Read `RULES.md` and `PRD.md` before writing new code.
- Include the `Accept: application/json` header on every request from Next.js to the Laravel API.
- Write and run Laravel Feature Tests for each API endpoint (`/api/register`, `/api/login`, `/api/logout`, `/api/posts`, `/api/posts/{id}`).
- Ensure HTTP status codes match the specification (`200`, `201`, `401`, `403`, `404`, `422`).
- Ensure all database tables are created via Laravel Migrations and every environment variable is documented in `.env.example`.

### Ask First
- Changing table schemas or adding columns outside the `PRD.md` specification.
- Adding heavy dependencies or libraries outside the core stack (Laravel Sanctum, Tailwind CSS, DaisyUI).
- Changing default service ports (`8000` for Laravel, `3000` for Next.js, `5432`/`3306` for database) or switching the database engine (MySQL vs PostgreSQL) after selection.

### Never
- Commit `.env` files, secret keys, `vendor/`, or `node_modules/`.
- Force-add (`git add -f`) secrets or restricted credentials.
- Perform pagination on the client side after fetching all rows from the database.
- Allow users to edit or delete another user's posts (either via API gaps or weak backend authorization).
- Ignore `422` validation errors or `401`/`403` authorization errors in the Next.js interface.
- Modify the assignment specification in `BRIEF.md` without explicit request.
