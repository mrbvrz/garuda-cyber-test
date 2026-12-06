# Database Schema & Architecture Report (`hsr_blog`)

This report documents the relational schema, entity relationships, column specifications, constraints, indexes, Eloquent model behaviors, and canonical migration layout across all **13 PostgreSQL tables** in the **HSR Blog** application, grounded directly against the live `hsr_blog` database, Laravel migrations, and Eloquent models.

---

## 1. Database Engine & Runtime Configuration

| Property | Live Value (`docker-compose.yml` & Runtime) |
|---|---|
| Database Engine | PostgreSQL `16.15` (`postgres:16-alpine`) |
| Laravel Connection (`DB_CONNECTION`) | `pgsql` (persistent connections enabled via `DB_PERSISTENT=true`) |
| Database Name (`POSTGRES_DB`) | `hsr_blog` |
| Active Schema | `public` |
| Docker Service Endpoint | `database:5432` (forwarded to host port `5433` by default) |
| PostgreSQL Tuning | `max_connections=250`, `shared_buffers=256MB` |
| Active Cache & Session Drivers | `CACHE_STORE=apcu`, `SESSION_DRIVER=cookie` (`cache`, `cache_locks`, `sessions`, and `jobs*` tables remain ready as standard Laravel fallbacks) |
| Total Tables | **13 tables** (`users`, `posts`, `post_daily_views`, `activity_logs`, `personal_access_tokens`, `password_reset_tokens`, `sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `migrations`) |
| Canonical Migrations | **6 files** (`laravel/database/migrations/*.php`) |

---

## 2. Entity-Relationship Diagrams (ERD)

### 2.1 Core Application, Authentication & Audit Domain

![Core Application, Authentication & Audit Domain ERD](./diagrams/erd-core-domain.svg)

### 2.2 Infrastructure Tables (Cache, Queue & Migrations)

![Infrastructure Cache, Queue & Migrations ERD](./diagrams/erd-infrastructure.svg)

---

## 3. Detailed Table Reference

### 3.1 `users` (Authors, Administrators & Account Lifecycle)

- **Eloquent Model:** `App\Models\User` (`HasApiTokens`, `HasFactory`, `Notifiable`)
- **Purpose:** Stores editorial accounts, RBAC roles (`admin`, `author`), account lifecycle states, invitation activation tokens, public author profile fields (`avatar`, `job_title`, `bio`), and login audit timestamps.
- **Model Constants & Side Effects:**
  - `role`: `admin`, `author`
  - `status`: `active`, `invited`, `pending_approval`, `inactive`
  - **Business Rules:** `User::isAdmin()` grants administrator access when `role === 'admin'`. Every `saved` or `deleted` model event invokes `Post::bumpPublicCache()` and `PersonalAccessToken::bumpUserCache($user->id)` so public listings and cached API tokens invalidate immediately.

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `bigint` | NO | `nextval('users_id_seq')` | `PRIMARY KEY` | Unique auto-increment user identifier |
| `name` | `varchar(255)` | NO | - | - | Full display name |
| `email` | `varchar(255)` | NO | - | `UNIQUE` (`users_email_unique`) | Login & notification email address |
| `role` | `varchar(20)` | NO | `'author'` | `INDEX` (`users_role_index`) | Application role (`admin` or `author`) |
| `status` | `varchar(32)` | NO | `'active'` | `INDEX` (`users_status_index`) | Lifecycle status (`active`, `invited`, `pending_approval`, `inactive`) |
| `avatar` | `text` | YES | - | - | Public storage URL (`uploads/avatar/...`) |
| `job_title` | `varchar(120)` | YES | - | - | Editorial title / engineering role |
| `bio` | `text` | YES | - | - | Author biography displayed on editorial surfaces |
| `email_verified_at` | `timestamp` | YES | - | - | Email verification / invitation activation timestamp |
| `password` | `varchar(255)` | NO | - | - | Bcrypt password hash (`cast: hashed`, `$hidden`) |
| `remember_token` | `varchar(100)` | YES | - | - | Standard Laravel remember token (`$hidden`) |
| `invitation_token` | `varchar(128)` | YES | - | `UNIQUE` (`users_invitation_token_unique`) | Invitation activation token (`$hidden`) |
| `invitation_sent_at` | `timestamp` | YES | - | - | Last invitation email dispatch timestamp |
| `invitation_expires_at` | `timestamp` | YES | - | - | Invitation link expiration timestamp |
| `approved_at` | `timestamp` | YES | - | - | Registration approval timestamp |
| `approved_by` | `bigint` | YES | - | `FK -> users(id) ON DELETE SET NULL` | Administrator who approved the account |
| `last_login_at` | `timestamp` | YES | - | - | Most recent successful authentication timestamp |
| `created_at` | `timestamp` | YES | - | `INDEX` (`users_created_at_index`) | Row creation timestamp |
| `updated_at` | `timestamp` | YES | - | - | Row last update timestamp |

---

### 3.2 `posts` (Published, Draft & Scheduled Articles)

- **Eloquent Model:** `App\Models\Post` (`HasFactory`, `HasUuids`)
- **Purpose:** Stores rich editorial articles, SEO metadata, publication workflow status, and cumulative view counts. Uses a **UUID** primary key (`HasUuids`) to prevent sequential ID enumeration on public URLs and isolate per-article uploaded assets inside `uploads/artikel/{post_uuid}/`.
- **Relations & Model Behaviors:**
  - `user()` -> `BelongsTo(User::class)`
  - `dailyViews()` -> `HasMany(PostDailyView::class)`
  - `creating` hook auto-generates a unique URL-safe `slug` via `Post::uniqueSlug()`.
  - `saved` and `deleted` hooks clear cached public article responses via `Post::bumpPublicCache()`.
  - `Post::promoteDueScheduledPosts()` lazily promotes `scheduled` articles whose `published_at <= now()` to `published`, backed by the 30-second cache key `posts:next_scheduled_at`.
  - **Delete Guard:** Although the database FK uses `ON DELETE CASCADE`, `UserController::destroy()` enforces an API `422` guard preventing admins from deleting accounts that still author posts.

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `uuid` | NO | - | `PRIMARY KEY` (`posts_pkey`) | UUID primary key |
| `user_id` | `bigint` | NO | - | `FK -> users(id) ON DELETE CASCADE`, `INDEX` (`posts_user_id_index`) | Author / owner user ID |
| `title` | `varchar(255)` | NO | - | - | Article headline |
| `slug` | `varchar(255)` | YES | - | `UNIQUE` (`posts_slug_unique`) | Unique URL slug derived from title |
| `subtitle` | `varchar(255)` | YES | - | - | Editorial standfirst / summary beneath headline |
| `content` | `text` | NO | - | - | Sanitized HTML article body |
| `header_image` | `text` | YES | - | - | Cover image URL on public disk (`uploads/artikel/{uuid}/...`) |
| `category` | `varchar(100)` | YES | - | - | Editorial category label |
| `tags` | `json` | YES | - | - | JSON array of topic tags (`cast: array`) |
| `meta_title` | `varchar(255)` | YES | - | - | Custom SEO `<title>` / OpenGraph title |
| `meta_description` | `text` | YES | - | - | Custom SEO meta description |
| `status` | `varchar(20)` | NO | `'published'` | `INDEX` (`posts_status_index`) | Editorial state: `draft`, `scheduled`, `published` |
| `published_at` | `timestamp` | YES | - | `INDEX` (`posts_published_at_index`) | Publication or scheduled release timestamp |
| `views_count` | `bigint` | NO | `'0'` | `INDEX` (`posts_views_count_index`) | Cumulative article view counter |
| `created_at` | `timestamp` | YES | - | - | Creation timestamp |
| `updated_at` | `timestamp` | YES | - | - | Last update timestamp |

---

### 3.3 `post_daily_views` (Daily Article View Time-Series)

- **Eloquent Model:** `App\Models\PostDailyView`
- **Purpose:** Aggregates per-article view counts per calendar day (`YYYY-MM-DD`) to power the 14-day dashboard trend charts without scanning raw hit events.
- **Concurrency Safety:** `Post::recordView()` increments `posts.views_count`, attempts an atomic `increment` on `(post_id, viewed_date)`, and falls back to an inner savepoint (`DB::transaction()`) + duplicate-key catch (`QueryException`) so concurrent requests on the first view of a new day never raise fatal PostgreSQL errors.

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `bigint` | NO | `nextval('post_daily_views_id_seq')` | `PRIMARY KEY` | Sequential aggregate row ID |
| `post_id` | `uuid` | NO | - | `FK -> posts(id) ON DELETE CASCADE`, part of `UNIQUE` | Target article UUID |
| `viewed_date` | `date` | NO | - | `INDEX` (`post_daily_views_viewed_date_index`), part of `UNIQUE` (`post_id`, `viewed_date`) | Calendar date bucket (`YYYY-MM-DD`) |
| `views_count` | `bigint` | NO | `'0'` | - | View count recorded on that date (`cast: integer`) |
| `created_at` | `timestamp` | YES | - | - | First view insert timestamp for that date |
| `updated_at` | `timestamp` | YES | - | - | Last increment timestamp |

---

### 3.4 `activity_logs` (Immutable Audit Trail & Editorial Feed)

- **Eloquent Model:** `App\Models\ActivityLog` (`const UPDATED_AT = null`)
- **Purpose:** Append-only audit trail recording authentication events, profile/password changes, article creation/updates/deletions, and admin user lifecycle actions. Also powers the profile page's "5 Login Terakhir" table and the dashboard navbar notification feed.
- **Categories:** `auth`, `profile`, `post`, `user_management`.
- **Denormalized Actor Snapshots:** Stores `actor_name` and `actor_email` alongside `ON DELETE SET NULL` foreign keys (`user_id`, `target_user_id`) so historical audit logs remain readable even if an account is later removed.

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `bigint` | NO | `nextval('activity_logs_id_seq')` | `PRIMARY KEY` | Sequential audit event ID |
| `user_id` | `bigint` | YES | - | `FK -> users(id) ON DELETE SET NULL`, `INDEX` (`activity_logs_user_id_index`) | Actor who performed the action (`null` for anonymous/system) |
| `target_user_id` | `bigint` | YES | - | `FK -> users(id) ON DELETE SET NULL` | Affected user for admin actions (invite, edit, deactivate, approve) |
| `actor_name` | `varchar(255)` | NO | - | - | Actor display name snapshot (falls back to `'Sistem'`) |
| `actor_email` | `varchar(255)` | YES | - | - | Actor email snapshot |
| `category` | `varchar(40)` | NO | - | `INDEX` (`activity_logs_category_index`) | Domain category (`auth`, `profile`, `post`, `user_management`) |
| `action` | `varchar(64)` | NO | - | `INDEX` (`activity_logs_action_index`) | Specific action key (`login`, `publish_post`, `update_profile`, etc.) |
| `description` | `text` | NO | - | - | Human-readable event description |
| `subject_type` | `varchar(64)` | YES | - | - | Logical target entity (`'post'`, `'user'`, etc.) |
| `subject_id` | `varchar(64)` | YES | - | - | Target identifier (supports UUID article strings and integer user IDs) |
| `metadata` | `json` | YES | - | - | Structured context payload (`cast: array`, e.g., title, slug, fields) |
| `ip_address` | `varchar(45)` | YES | - | - | Client IPv4/IPv6 address |
| `user_agent` | `text` | YES | - | - | HTTP `User-Agent` string |
| `created_at` | `timestamp` | NO | `CURRENT_TIMESTAMP` | `INDEX` (`activity_logs_created_at_index`) | Immutable event timestamp |

---

### 3.5 `personal_access_tokens` (Laravel Sanctum API Tokens)

- **Eloquent Model:** `App\Models\PersonalAccessToken` (extends `Laravel\Sanctum\PersonalAccessToken`)
- **Purpose:** Stores SHA-256 hashed Bearer tokens for API authentication. Overrides `findToken()` with APCu/in-memory caching (`sanctum:tok:{id}`, 60-second TTL, gated by `sanctum:user_ver:{user_id}`) and flushes caches on token/user updates for high-throughput endpoints.

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `bigint` | NO | `nextval('personal_access_tokens_id_seq')` | `PRIMARY KEY` | Token ID prefix (`{id}\|{secret}`) |
| `tokenable_type` | `varchar(255)` | NO | - | Composite `INDEX` (`tokenable_type`, `tokenable_id`) | Polymorphic model FQCN (`App\Models\User`) |
| `tokenable_id` | `bigint` | NO | - | Composite `INDEX` (`tokenable_type`, `tokenable_id`) | Polymorphic owner ID |
| `name` | `text` | NO | - | - | Token label / device name |
| `token` | `varchar(64)` | NO | - | `UNIQUE` (`personal_access_tokens_token_unique`) | SHA-256 digest of plain token |
| `abilities` | `text` | YES | - | - | Serialized JSON token abilities |
| `last_used_at` | `timestamp` | YES | - | - | Last usage timestamp (controlled by `SANCTUM_LAST_USED_AT`) |
| `expires_at` | `timestamp` | YES | - | `INDEX` (`personal_access_tokens_expires_at_index`) | Optional token expiration timestamp |
| `created_at` | `timestamp` | YES | - | - | Creation timestamp |
| `updated_at` | `timestamp` | YES | - | - | Last update timestamp |

---

### 3.6 `password_reset_tokens`

- **Purpose:** Stores hashed password recovery tokens keyed by account email.

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `email` | `varchar(255)` | NO | - | `PRIMARY KEY` | Recovery email address |
| `token` | `varchar(255)` | NO | - | - | Hashed reset token |
| `created_at` | `timestamp` | YES | - | - | Issued timestamp for TTL enforcement |

---

### 3.7 `sessions`

- **Purpose:** Standard Laravel database session store schema (available as fallback when `SESSION_DRIVER=database`; Docker defaults to `SESSION_DRIVER=cookie`).

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `varchar(255)` | NO | - | `PRIMARY KEY` | Session ID |
| `user_id` | `bigint` | YES | - | `INDEX` (`sessions_user_id_index`) | Authenticated user ID |
| `ip_address` | `varchar(45)` | YES | - | - | Client IP address |
| `user_agent` | `text` | YES | - | - | Client `User-Agent` |
| `payload` | `text` | NO | - | - | Serialized session payload |
| `last_activity` | `integer` | NO | - | `INDEX` (`sessions_last_activity_index`) | Last activity Unix timestamp |

---

### 3.8 `cache` & `cache_locks`

- **Purpose:** Standard Laravel database cache backend and distributed atomic locks (runtime Docker defaults to `CACHE_STORE=apcu`).

**`cache` table:**

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `key` | `varchar(255)` | NO | - | `PRIMARY KEY` | Cache key |
| `value` | `text` | NO | - | - | Serialized cached payload |
| `expiration` | `bigint` | NO | - | `INDEX` (`cache_expiration_index`) | Expiration Unix timestamp |

**`cache_locks` table:**

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `key` | `varchar(255)` | NO | - | `PRIMARY KEY` | Lock key |
| `owner` | `varchar(255)` | NO | - | - | Lock owner identifier |
| `expiration` | `bigint` | NO | - | `INDEX` (`cache_locks_expiration_index`) | Lock expiration Unix timestamp |

---

### 3.9 `jobs`, `job_batches` & `failed_jobs`

- **Purpose:** Standard Laravel queue infrastructure tables for background jobs, batch tracking, and dead-letter failure diagnostics.

**`jobs` table:**

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `bigint` | NO | `nextval('jobs_id_seq')` | `PRIMARY KEY` | Queued job ID |
| `queue` | `varchar(255)` | NO | - | `INDEX` (`jobs_queue_index`) | Queue channel name |
| `payload` | `text` | NO | - | - | Serialized job payload |
| `attempts` | `smallint` | NO | - | - | Execution attempt counter |
| `reserved_at` | `integer` | YES | - | - | Worker claim epoch |
| `available_at` | `integer` | NO | - | - | Scheduled execution epoch |
| `created_at` | `integer` | NO | - | - | Enqueue epoch |

**`job_batches` table:**

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `varchar(255)` | NO | - | `PRIMARY KEY` | Batch UUID string |
| `name` | `varchar(255)` | NO | - | - | Batch display name |
| `total_jobs` | `integer` | NO | - | - | Total queued jobs in batch |
| `pending_jobs` | `integer` | NO | - | - | Remaining pending jobs |
| `failed_jobs` | `integer` | NO | - | - | Failed job counter |
| `failed_job_ids` | `text` | NO | - | - | Serialized failed job IDs |
| `options` | `text` | YES | - | - | Serialized batch options/callbacks |
| `cancelled_at` | `integer` | YES | - | - | Cancellation epoch |
| `created_at` | `integer` | NO | - | - | Creation epoch |
| `finished_at` | `integer` | YES | - | - | Completion epoch |

**`failed_jobs` table:**

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `bigint` | NO | `nextval('failed_jobs_id_seq')` | `PRIMARY KEY` | Failed job row ID |
| `uuid` | `varchar(255)` | NO | - | `UNIQUE` (`failed_jobs_uuid_unique`) | Unique job UUID |
| `connection` | `varchar(255)` | NO | - | Composite `INDEX` | Queue connection name |
| `queue` | `varchar(255)` | NO | - | Composite `INDEX` | Queue channel name |
| `payload` | `text` | NO | - | - | Original job payload |
| `exception` | `text` | NO | - | - | Failure exception stack trace |
| `failed_at` | `timestamp` | NO | `CURRENT_TIMESTAMP` | Composite `INDEX` (`connection`, `queue`, `failed_at`) | Failure timestamp |

---

### 3.10 `migrations`

- **Purpose:** Internal Laravel migration ledger tracking executed schema files and rollback batch numbers.

| Column | PostgreSQL Type | Nullable | Default | Constraints / Indexes | Description |
|---|---|---|---|---|---|
| `id` | `integer` | NO | `nextval('migrations_id_seq')` | `PRIMARY KEY` | Sequential migration entry ID |
| `migration` | `varchar(255)` | NO | - | - | Migration filename without `.php` extension |
| `batch` | `integer` | NO | - | - | Execution batch number |

---

## 4. Referential Integrity & Indexing Strategy

### 4.1 Foreign Key Policies (`ON DELETE`)

| Source Table | Column | Target Table | Target Column | `ON DELETE` Rule | Architectural Rationale |
|---|---|---|---|---|---|
| `users` | `approved_by` | `users` | `id` | `SET NULL` | Preserves approved accounts if the approving administrator account is later removed |
| `posts` | `user_id` | `users` | `id` | `CASCADE` | Enforces post ownership integrity alongside the API's explicit `422` user-deletion guard |
| `post_daily_views` | `post_id` | `posts` | `id` | `CASCADE` | Automatically purges daily metric rows when an article is deleted |
| `activity_logs` | `user_id` | `users` | `id` | `SET NULL` | Retains immutable audit history via denormalized `actor_name` / `actor_email` snapshots |
| `activity_logs` | `target_user_id` | `users` | `id` | `SET NULL` | Retains user-management audit history if the target account is subsequently deleted |

### 4.2 B-Tree Indexing Overview

- **Fast Auth & Invitation Lookups:** Unique indexes on `users.email`, `users.invitation_token`, `personal_access_tokens.token`, plus composite `(tokenable_type, tokenable_id)` and `expires_at` indexes on `personal_access_tokens`, alongside `users.role`, `users.status`, and `users.created_at` indexes for latest-first directory queries.
- **Editorial Listings & Filtering:** Unique index on `posts.slug`, plus targeted indexes on `posts.user_id`, `posts.status`, `posts.published_at`, and `posts.views_count` for paginated queries and popular-article ranking.
- **Daily Trend Aggregation:** Composite unique index `(post_id, viewed_date)` on `post_daily_views` prevents duplicate daily buckets and pairs with `viewed_date` indexing for 14-day window scans.
- **Audit Trail Filtering & Feeds:** Dedicated indexes on `activity_logs.user_id`, `activity_logs.category`, `activity_logs.action`, and `activity_logs.created_at`.

---

## 5. Canonical Schema Migrations (`6` Files)

All incremental historical patches have been consolidated into **6 canonical migrations** so clean installations and `php artisan migrate:fresh --seed` build the final PostgreSQL structure directly:

1. `0001_01_01_000000_create_users_table.php` — Creates `users` (including RBAC, lifecycle status, invitation tokens, profile columns, `last_login_at`, and `approved_by` self-FK), `password_reset_tokens`, and `sessions`.
2. `0001_01_01_000001_create_cache_table.php` — Creates `cache` and `cache_locks`.
3. `0001_01_01_000002_create_jobs_table.php` — Creates `jobs`, `job_batches`, and `failed_jobs`.
4. `2026_12_02_092939_create_personal_access_tokens_table.php` — Creates Sanctum `personal_access_tokens`.
5. `2026_12_02_100000_create_posts_table.php` — Creates `posts` directly with UUID primary key, editorial/SEO columns (`slug`, `subtitle`, `category`, `tags`, `meta_title`, `meta_description`, `status`, `published_at`, `views_count`), and `post_daily_views`.
6. `2026_12_04_100000_create_activity_logs_table.php` — Creates `activity_logs` with category/action/timestamp indexes and `SET NULL` user foreign keys.
