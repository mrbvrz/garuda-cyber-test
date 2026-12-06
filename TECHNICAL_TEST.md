# TECHNICAL TES — PT GARUDA CYBER INDONESIA

> Dokumen ini merupakan hasil konversi dari berkas asli `Technical Tes - Programmer 2026 (1).pdf`.

Bangun sebuah aplikasi web sederhana dengan fitur-fitur berikut:

---

## Fitur Utama

### 1. Authentication
- Sign Up
- Sign In
- Sign Out

### 2. Post Management (CRUD)
- Menampilkan semua post (dengan pagination)
- Melihat detail post
- Membuat post baru
- Mengedit post yang sudah ada
- Menghapus post

---

## UI Requirements

- Gunakan **DaisyUI** sebagai komponen antarmuka (UI).
- Anda tidak perlu membuat desain yang kompleks. Tampilan default dari DaisyUI sudah memadai dan dapat langsung digunakan.

---

## Tech Stack

Proyek ini **wajib** diimplementasikan menggunakan teknologi berikut:

- **Laravel** — Required
- **Next.js (with App Router)** — Required

---

## API Requirement

Backend wajib dibuat menggunakan **Laravel** dan menyediakan REST API yang akan digunakan oleh frontend **Next.js**.

### 1. Authentication

Autentikasi menggunakan **token-based authentication** (disarankan: Laravel Sanctum). Endpoint minimal:

- `POST /api/register` → Registrasi user
- `POST /api/login` → Login user (mengembalikan token)
- `POST /api/logout` → Logout user

### 2. Post (CRUD)

Semua endpoint post memerlukan user yang sudah login.

- `GET /api/posts` → Menampilkan semua post (dengan pagination)
- `GET /api/posts/{id}` → Detail post
- `POST /api/posts` → Membuat post baru
- `PUT /api/posts/{id}` → Mengedit post
- `DELETE /api/posts/{id}` → Menghapus post

### Ketentuan

- Pagination wajib server-side (5 atau 10 data per halaman).
- User hanya dapat mengedit dan menghapus post miliknya sendiri.
- Gunakan HTTP status code yang sesuai (`200`, `201`, `401`, `403`, `404`, `422`).

---

## Database Requirement

Database digunakan oleh Laravel backend.

### Ketentuan Umum

- Gunakan **MySQL** atau **PostgreSQL**.
- Semua tabel harus dibuat menggunakan **migration**.
- Sertakan `.env.example`.

---

## Tujuan Evaluasi

Anda harus mengimplementasikan fungsionalitas yang sama pada masing-masing stack tersebut.

Tujuan utama dari tugas ini adalah untuk menilai fleksibilitas serta kedalaman pemahaman teknis Anda dalam membangun solusi yang konsisten di berbagai framework backend dan frontend modern.

---

## Yang Harus Dikumpulkan

- Aplikasi yang berfungsi sepenuhnya sesuai dengan seluruh fitur yang telah dijelaskan.
- Antarmuka yang bersih dan rapi menggunakan komponen **DaisyUI**.
- File `README.md` yang berisi:
  - Cara menginstal dan menjalankan masing-masing stack
  - Catatan khusus terkait struktur proyek atau keputusan teknis yang digunakan

---

## Syarat Tambahan

- Letakkan seluruh implementasi dalam **satu repository Git** dengan struktur direktori yang jelas, misalnya: (`/laravel`, `/nextjs`).
- Menyediakan konfigurasi **Docker Compose** yang dapat menjalankan seluruh stack secara bersamaan akan menjadi nilai tambah (bonus).
