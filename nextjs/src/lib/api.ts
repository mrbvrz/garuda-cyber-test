import { clearAuthSession, getStoredToken } from "./auth";
import type {
  ActivityLogQueryFilters,
  ApiErrorResponse,
  ApiMessageFields,
  ApiMessagePayload,
  ApiStatusResponse,
  AuthResponse,
  MutatePostResponse,
  MutateUserResponse,
  PaginatedActivityLogsResponse,
  PaginatedPostsResponse,
  PaginatedUsersResponse,
  PostPayload,
  PostQueryFilters,
  ProfileLoginHistoryResponse,
  RegisterResponse,
  Rfc9457Fields,
  SinglePostResponse,
  User,
  UserQueryFilters,
  UserRole,
} from "./types";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  "http://localhost:8000/api";

const DEFAULT_MESSAGE_FALLBACK: ApiMessagePayload = {
  header: "Informasi",
  body: "Permintaan telah diproses.",
};

const DEVICE_ID_KEY = "hsr_device_id";

/**
 * Stable per-browser id used as a medium-strength rate-limit key on registration.
 * Client-supplied, so it complements but never replaces the server-side IP bucket.
 */
function getDeviceId(): string {
  if (typeof window === "undefined") {
    return "server";
  }

  try {
    const existing = window.localStorage.getItem(DEVICE_ID_KEY);
    if (existing) {
      return existing;
    }

    const generated =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

    window.localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return "unknown";
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Normalize RFC 9457 (`title`, `detail`) and legacy structured payloads into `{ header, body }`.
 */
export function resolveApiMessage(
  payload: unknown,
  fallback: ApiMessagePayload = DEFAULT_MESSAGE_FALLBACK,
): ApiMessagePayload {
  if (typeof payload === "string" && payload.trim().length > 0) {
    return { header: fallback.header, body: payload.trim() };
  }

  if (payload && typeof payload === "object") {
    const record = payload as ApiMessageFields & {
      title?: unknown;
      detail?: unknown;
      header?: unknown;
      body?: unknown;
      message?: unknown;
    };

    const nestedMessage =
      record.message && typeof record.message === "object"
        ? (record.message as { header?: unknown; body?: unknown })
        : null;

    const resolvedHeader = isNonEmptyString(record.title)
      ? record.title.trim()
      : isNonEmptyString(record.header)
        ? record.header.trim()
        : nestedMessage && isNonEmptyString(nestedMessage.header)
          ? nestedMessage.header.trim()
          : null;

    const resolvedBody = isNonEmptyString(record.detail)
      ? record.detail.trim()
      : isNonEmptyString(record.body)
        ? record.body.trim()
        : nestedMessage && isNonEmptyString(nestedMessage.body)
          ? nestedMessage.body.trim()
          : isNonEmptyString(record.message)
            ? record.message.trim()
            : null;

    if (resolvedHeader || resolvedBody) {
      return {
        header: resolvedHeader ?? fallback.header,
        body: resolvedBody ?? fallback.body,
      };
    }
  }

  return fallback;
}

export function getFallbackApiError(
  status: number,
  path = "",
): ApiMessagePayload {
  switch (status) {
    case 0:
      return {
        header: "Koneksi Terputus",
        body: "Tidak dapat terhubung saat ini. Periksa koneksi internet Anda, lalu coba lagi.",
      };
    case 401:
      return path === "/login"
        ? {
            header: "Gagal Masuk",
            body: "Email atau kata sandi yang Anda masukkan tidak sesuai.",
          }
        : {
            header: "Sesi Tidak Valid",
            body: "Sesi Anda telah berakhir. Silakan masuk kembali.",
          };
    case 403:
      return {
        header: "Akses Ditolak",
        body: "Anda tidak memiliki izin untuk melakukan aksi ini.",
      };
    case 404:
      return {
        header: "Data Tidak Ditemukan",
        body: "Data atau artikel yang Anda cari tidak tersedia.",
      };
    case 422:
      return {
        header: "Validasi Gagal",
        body: "Periksa kembali isian formulir Anda.",
      };
    case 429:
      return {
        header: "Terlalu Banyak Permintaan",
        body: "Anda telah mencoba terlalu sering. Tunggu beberapa saat sebelum mencoba lagi.",
      };
    case 500:
    default:
      return {
        header: "Gangguan Sementara",
        body: "Terjadi gangguan sementara pada sistem. Silakan coba beberapa saat lagi.",
      };
  }
}

export class ApiError extends Error {
  status: number;
  type: string;
  title: string;
  detail: string;
  instance?: string;
  header: string;
  body: string;
  errors?: Record<string, string[]>;

  constructor(
    status: number,
    message: string | ApiMessagePayload,
    errors?: Record<string, string[]>,
    problem?: Partial<Rfc9457Fields>,
  ) {
    const fallback = getFallbackApiError(status);
    const resolved: ApiMessagePayload =
      typeof message === "string"
        ? {
            header: fallback.header,
            body: message.trim() || fallback.body,
          }
        : {
            header: message.header.trim() || fallback.header,
            body: message.body.trim() || fallback.body,
          };

    super(resolved.body);
    this.name = "ApiError";
    this.status = problem?.status ?? status;
    this.type = problem?.type ?? "about:blank";
    this.title = problem?.title?.trim() || resolved.header;
    this.detail = problem?.detail?.trim() || resolved.body;
    this.instance = problem?.instance;
    this.header = this.title;
    this.body = this.detail;
    this.errors = errors;
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const token = getStoredToken();

  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (!(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  if (typeof window !== "undefined") {
    headers.set("X-Device-Id", getDeviceId());
  }

  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(0, getFallbackApiError(0, path));
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson =
    contentType.includes("application/json") ||
    contentType.includes("application/problem+json");
  let payload: (Partial<ApiErrorResponse> & T) | null = null;
  if (isJson) {
    try {
      payload = (await response.json()) as Partial<ApiErrorResponse> & T;
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && path !== "/login" && path !== "/register") {
      clearAuthSession();
    }

    const fallback = getFallbackApiError(response.status, path);
    // Error 5xx tidak pernah menampilkan isi respons mentah (bisa memuat SQL/trace).
    const isServerError = response.status >= 500;
    const resolvedMessage = isServerError
      ? fallback
      : resolveApiMessage(payload, fallback);
    throw new ApiError(
      response.status,
      resolvedMessage,
      isServerError ? undefined : payload?.errors,
      isServerError ? undefined : (payload ?? undefined),
    );
  }

  return (payload ?? ({} as T)) as T;
}

export async function registerUser(
  name: string,
  email: string,
  password: string,
  password_confirmation: string,
): Promise<RegisterResponse> {
  return apiRequest<RegisterResponse>("/register", {
    method: "POST",
    body: JSON.stringify({
      name,
      email,
      password,
      password_confirmation,
    }),
  });
}

export async function verifyInvitationToken(
  email: string,
  token: string,
): Promise<{ user: User } & ApiStatusResponse> {
  const params = new URLSearchParams({ email, token });
  return apiRequest<{ user: User } & ApiStatusResponse>(
    `/invitations/verify?${params.toString()}`,
  );
}

export async function acceptInvitationToken(payload: {
  email: string;
  token: string;
  password: string;
  password_confirmation: string;
}): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/invitations/accept", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function requestPasswordReset(
  email: string,
): Promise<ApiStatusResponse> {
  return apiRequest<ApiStatusResponse>("/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function confirmPasswordReset(payload: {
  email: string;
  token: string;
  password: string;
  password_confirmation: string;
}): Promise<ApiStatusResponse> {
  return apiRequest<ApiStatusResponse>("/reset-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function loginUser(
  email: string,
  password: string,
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function logoutUser(): Promise<ApiMessagePayload> {
  const fallback: ApiMessagePayload = {
    header: "Berhasil Keluar",
    body: "Anda telah keluar dari akun.",
  };

  try {
    if (getStoredToken()) {
      const response = await apiRequest<ApiStatusResponse>("/logout", {
        method: "POST",
      });
      return resolveApiMessage(response, fallback);
    }
    return fallback;
  } finally {
    clearAuthSession();
  }
}

export async function fetchPosts(
  page = 1,
  perPage: 5 | 9 | 10 = 10,
  filters: PostQueryFilters = {},
): Promise<PaginatedPostsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
  });

  const trimmedSearch = filters.search?.trim();
  if (trimmedSearch) {
    params.set("search", trimmedSearch);
  }

  if (filters.mine) {
    params.set("mine", "1");
  }

  if (filters.sort) {
    params.set("sort", filters.sort);
  }

  if (filters.status && filters.status !== "all") {
    params.set("status", filters.status);
  }

  if (filters.authorId) {
    params.set("author_id", String(filters.authorId));
  }

  return apiRequest<PaginatedPostsResponse>(`/posts?${params.toString()}`);
}

export async function fetchUsers(
  page = 1,
  perPage: 5 | 10 = 10,
  filters: UserQueryFilters = {},
): Promise<PaginatedUsersResponse> {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
  });

  const trimmedSearch = filters.search?.trim();
  if (trimmedSearch) {
    params.set("search", trimmedSearch);
  }

  if (filters.status && filters.status !== "all") {
    params.set("status", filters.status);
  }

  if (filters.role && filters.role !== "all") {
    params.set("role", filters.role);
  }

  if (filters.sort && filters.sort !== "default") {
    params.set("sort", filters.sort);
  }

  return apiRequest<PaginatedUsersResponse>(`/users?${params.toString()}`);
}

export async function inviteUserAccount(payload: {
  name: string;
  email: string;
  role: UserRole;
  avatar?: string | null;
}): Promise<MutateUserResponse> {
  return apiRequest<MutateUserResponse>("/users", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateUserAccount(
  id: number | string,
  payload: {
    name: string;
    email: string;
    role: UserRole;
    avatar?: string | null;
  },
): Promise<MutateUserResponse> {
  return apiRequest<MutateUserResponse>(`/users/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function approveUserAccount(
  id: number | string,
): Promise<MutateUserResponse> {
  return apiRequest<MutateUserResponse>(`/users/${id}/approve`, {
    method: "POST",
  });
}

export async function deactivateUserAccount(
  id: number | string,
): Promise<MutateUserResponse> {
  return apiRequest<MutateUserResponse>(`/users/${id}/deactivate`, {
    method: "POST",
  });
}

export async function reactivateUserAccount(
  id: number | string,
): Promise<MutateUserResponse> {
  return apiRequest<MutateUserResponse>(`/users/${id}/reactivate`, {
    method: "POST",
  });
}

export async function resendUserInvitation(
  id: number | string,
): Promise<MutateUserResponse> {
  return apiRequest<MutateUserResponse>(`/users/${id}/resend-invitation`, {
    method: "POST",
  });
}

export async function deleteUserAccount(
  id: number | string,
): Promise<ApiStatusResponse> {
  return apiRequest<ApiStatusResponse>(`/users/${id}`, {
    method: "DELETE",
  });
}

export async function fetchPostById(
  id: number | string,
  options?: { trackView?: boolean },
): Promise<SinglePostResponse> {
  const query = options?.trackView === false ? "?track_view=0" : "";
  return apiRequest<SinglePostResponse>(
    `/posts/${encodeURIComponent(String(id))}${query}`,
  );
}

export async function uploadImage(
  file: File,
  options:
    | "post"
    | "artikel"
    | "avatar"
    | { type?: "post" | "artikel" | "avatar"; postId?: string } = "artikel",
): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const resolvedType =
    typeof options === "string" ? options : (options.type ?? "artikel");
  form.append("type", resolvedType);
  if (typeof options === "object" && options.postId) {
    form.append("post_id", options.postId);
  }
  const response = await apiRequest<{ url: string }>("/uploads", {
    method: "POST",
    body: form,
  });
  return response.url;
}

export async function createPost(
  payload: PostPayload,
): Promise<MutatePostResponse> {
  return apiRequest<MutatePostResponse>("/posts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updatePost(
  id: number | string,
  payload: PostPayload,
): Promise<MutatePostResponse> {
  return apiRequest<MutatePostResponse>(
    `/posts/${encodeURIComponent(String(id))}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    },
  );
}

export async function deletePost(
  id: number | string,
): Promise<ApiStatusResponse> {
  return apiRequest<ApiStatusResponse>(
    `/posts/${encodeURIComponent(String(id))}`,
    {
      method: "DELETE",
    },
  );
}

export async function updateUserProfile(payload: {
  name: string;
  email: string;
  job_title?: string;
  bio?: string;
}): Promise<{ user: User } & ApiStatusResponse> {
  return apiRequest<{ user: User } & ApiStatusResponse>("/profile", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function updateUserAvatar(payload: {
  avatar: string | null;
  source: "upload" | "preset" | "reset";
}): Promise<{ user: User } & ApiStatusResponse> {
  return apiRequest<{ user: User } & ApiStatusResponse>("/profile/avatar", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function updateUserPassword(payload: {
  current_password: string;
  password: string;
  password_confirmation: string;
}): Promise<ApiStatusResponse> {
  return apiRequest<ApiStatusResponse>("/profile/password", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function fetchProfileLoginHistory(): Promise<ProfileLoginHistoryResponse> {
  return apiRequest<ProfileLoginHistoryResponse>("/profile/login-history");
}

export async function fetchActivityLogs(
  page = 1,
  perPage: 5 | 10 | 20 = 10,
  filters: ActivityLogQueryFilters = {},
): Promise<PaginatedActivityLogsResponse> {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
  });

  if (filters.category && filters.category !== "all") {
    params.set("category", filters.category);
  }

  if (filters.action && filters.action !== "all") {
    params.set("action", filters.action);
  }

  if (filters.user_id && filters.user_id !== "all") {
    params.set("user_id", String(filters.user_id));
  }

  const trimmedSearch = filters.search?.trim();
  if (trimmedSearch) {
    params.set("search", trimmedSearch);
  }

  return apiRequest<PaginatedActivityLogsResponse>(
    `/activity-logs?${params.toString()}`,
  );
}
