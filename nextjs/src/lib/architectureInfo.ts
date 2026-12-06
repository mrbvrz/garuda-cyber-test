import {
  CodeIcon,
  Database01Icon,
  Layers01Icon,
  Shield02Icon,
} from "@hugeicons/core-free-icons";

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export const HTTP_METHOD_BADGE_CLASS: Record<HttpMethod, string> = {
  GET: "badge-info",
  POST: "badge-success",
  PUT: "badge-warning",
  DELETE: "badge-error",
};

export interface ArchitectureLayerItem {
  layer: string;
  name: string;
  detail: string;
  badge: string;
  icon: typeof CodeIcon;
}

export interface ApiEndpointSummary {
  methods: HttpMethod[];
  path: string;
  note: string;
}

export const ARCHITECTURE_STACK: readonly ArchitectureLayerItem[] = [
  {
    layer: "Backend REST API",
    name: "Laravel 13 + FrankenPHP",
    detail:
      "REST API di atas PHP 8.4 Octane (FrankenPHP worker mode + cache APCu) dengan validasi FormRequest, otorisasi PostPolicy per kepemilikan, dan respons JSON standar RFC 9457.",
    icon: CodeIcon,
    badge: "PHP 8.4 · Octane",
  },
  {
    layer: "Frontend Web",
    name: "Next.js 16 + Caddy 2 + DaisyUI 5",
    detail:
      "App Router mode standalone di balik Caddy 2 (kompresi Zstd/Gzip & security headers), didukung React 19, TypeScript 5, SWR 2, validasi Zod 4, Tailwind CSS 4, dan tema Cukup Terang / Cukup Kopi.",
    icon: Layers01Icon,
    badge: "Next.js 16 · Caddy 2",
  },
  {
    layer: "Basis Data & Infrastruktur",
    name: "PostgreSQL 16 + Docker Compose",
    detail:
      "Penyimpanan relasional dengan persistent connection, migration terstruktur, pagination server-side, dan orkestrasi kontainer 3 layanan (database, backend, frontend).",
    icon: Database01Icon,
    badge: "PostgreSQL 16 · Docker",
  },
  {
    layer: "Keamanan & Tata Kelola",
    name: "Sanctum Auth, Caddy & Audit Log",
    detail:
      "Autentikasi token Laravel Sanctum, kontrol peran Admin & Penulis, rate limiting autentikasi, security headers (CSP, HSTS, COOP/COEP) pada layer Caddy, serta pencatatan riwayat aktivitas.",
    icon: Shield02Icon,
    badge: "RBAC · Security",
  },
];

export const EDITORIAL_PRINCIPLES: readonly string[] = [
  "Pemisahan tegas antara artikel draf, terjadwal, dan terbit sehingga hanya tulisan terbit yang muncul di jurnal publik (/posts).",
  "Publikasi terjadwal otomatis tepat saat tanggal terbit tercapai tanpa perlu publikasi ulang manual.",
  "Pagination server-side Laravel (5 atau 10 artikel per halaman) disertai pencarian, filter status, dan pengurutan.",
  "Otorisasi berbasis kepemilikan (PostPolicy) agar penulis hanya dapat menyunting atau menghapus tulisannya sendiri.",
  "Alur persetujuan akun penulis baru, undangan email terverifikasi, serta pemulihan kata sandi bertoken kedaluwarsa.",
  "Analitik pembacaan harian 14 hari terakhir, pencarian global Ctrl+K, serta pelacakan aktivitas redaksi secara menyeluruh.",
];

export const CORE_API_ENDPOINTS: readonly ApiEndpointSummary[] = [
  {
    methods: ["POST"],
    path: "/api/register & /api/login",
    note: "Autentikasi Sanctum & pendaftaran penulis baru",
  },
  {
    methods: ["GET"],
    path: "/api/posts",
    note: "Daftar artikel terbit dengan pagination server-side",
  },
  {
    methods: ["POST"],
    path: "/api/posts",
    note: "Buat artikel baru (terbit, draf, atau terjadwal)",
  },
  {
    methods: ["PUT", "DELETE"],
    path: "/api/posts/{key}",
    note: "Perbarui atau hapus artikel milik sendiri",
  },
  {
    methods: ["POST"],
    path: "/api/uploads",
    note: "Unggah media sampul artikel & avatar pengguna",
  },
  {
    methods: ["GET"],
    path: "/api/stats/*",
    note: "Statistik ringkasan dasbor & tren pembacaan harian",
  },
];
