"use client";

import { useSyncExternalStore } from "react";
import useSWR, { mutate as globalMutate, type Key } from "swr";
import {
  type ApiError,
  apiRequest,
  fetchActivityLogs,
  fetchPostById,
  fetchPosts,
  fetchProfileLoginHistory,
  fetchUsers,
} from "@/lib/api";
import {
  getServerNullSnapshot,
  getTokenSnapshot,
  subscribeAuth,
} from "@/lib/auth";
import { notifyApiError } from "@/lib/notify";
import type {
  ActivityLogQueryFilters,
  DashboardAuthors,
  DashboardDailyViews,
  DashboardMyArchive,
  DashboardMyPosts,
  DashboardRecentPosts,
  DashboardStatusCounts,
  DashboardTopPosts,
  DashboardTotalPosts,
  DashboardUsersCount,
  DashboardViews,
  PaginatedActivityLogsResponse,
  PaginatedPostsResponse,
  PaginatedUsersResponse,
  ProfileLoginHistoryResponse,
  SinglePostResponse,
  UserQueryFilters,
} from "@/lib/types";

export function swrFetcher<T>(endpoint: string): Promise<T> {
  return apiRequest<T>(endpoint);
}

function isListOrStatsKey(key: Key): boolean {
  if (typeof key === "string") return key.startsWith("/stats");
  if (!Array.isArray(key)) return false;
  return (
    key[0] === "/posts" || key[0] === "/users" || key[0] === "/activity-logs"
  );
}

function isPostEntryKey(key: Key): boolean {
  if (!Array.isArray(key)) return false;
  return key[0] === "/posts/detail" || key[0] === "/posts/edit";
}

/**
 * Revalidate list/analytics SWR caches and drop stale detail/edit caches without
 * prematurely triggering background detail requests that would increment views_count.
 */
export async function revalidatePostsAndStats(): Promise<void> {
  await Promise.all([
    globalMutate(isListOrStatsKey),
    globalMutate(isPostEntryKey, undefined, { revalidate: false }),
  ]);
}

/**
 * Clear all cached SWR entries when auth session changes (login, register, logout).
 */
export async function clearAllSWRCache(): Promise<void> {
  await globalMutate(() => true, undefined, { revalidate: false });
}

export type DashboardStatKey =
  | "/stats/total-posts"
  | "/stats/my-posts"
  | "/stats/views"
  | "/stats/users"
  | "/stats/daily-views"
  | "/stats/authors"
  | "/stats/my-archive"
  | "/stats/status"
  | "/stats/recent-posts"
  | "/stats/top-posts";

function useDashboardStat<T>(endpoint: DashboardStatKey, enabled = true) {
  return useSWR<{ data: T }, ApiError>(
    enabled ? endpoint : null,
    () => swrFetcher<{ data: T }>(endpoint),
    {
      revalidateOnFocus: true,
      shouldRetryOnError: false,
    },
  );
}

export const useDashboardTotalPosts = (enabled = true) =>
  useDashboardStat<DashboardTotalPosts>("/stats/total-posts", enabled);

export const useDashboardMyPosts = (enabled = true) =>
  useDashboardStat<DashboardMyPosts>("/stats/my-posts", enabled);

export const useDashboardViews = (enabled = true) =>
  useDashboardStat<DashboardViews>("/stats/views", enabled);

export const useDashboardUsersCount = (enabled = true) =>
  useDashboardStat<DashboardUsersCount>("/stats/users", enabled);

export const useDashboardDailyViews = (enabled = true) =>
  useDashboardStat<DashboardDailyViews>("/stats/daily-views", enabled);

export const useDashboardAuthors = (enabled = true) =>
  useDashboardStat<DashboardAuthors>("/stats/authors", enabled);

export const useDashboardMyArchive = (enabled = true) =>
  useDashboardStat<DashboardMyArchive>("/stats/my-archive", enabled);

export const useDashboardStatusCounts = (enabled = true) =>
  useDashboardStat<DashboardStatusCounts>("/stats/status", enabled);

export const useDashboardRecentPosts = (enabled = true) =>
  useDashboardStat<DashboardRecentPosts>("/stats/recent-posts", enabled);

export const useDashboardTopPosts = (enabled = true) =>
  useDashboardStat<DashboardTopPosts>("/stats/top-posts", enabled);

export async function revalidateDashboardStats(): Promise<void> {
  await globalMutate(
    (key) => typeof key === "string" && key.startsWith("/stats"),
    undefined,
    { revalidate: true },
  );
}

export function useUsersDirectory(
  page: number,
  perPage: 5 | 10,
  filters: UserQueryFilters = {},
  options?: {
    enabled?: boolean;
    onSuccess?: (data: PaginatedUsersResponse) => void;
  },
) {
  const enabled = options?.enabled ?? true;
  const search = filters.search ?? "";
  const status = filters.status ?? "all";
  const role = filters.role ?? "all";
  const sort = filters.sort ?? "latest";

  return useSWR<PaginatedUsersResponse, ApiError>(
    enabled ? ["/users", page, perPage, search, status, role, sort] : null,
    () => fetchUsers(page, perPage, { search, status, role, sort }),
    {
      revalidateOnFocus: true,
      refreshInterval: 30_000,
      shouldRetryOnError: false,
      onSuccess: options?.onSuccess,
      onError: (error) => {
        notifyApiError(error, {
          header: "Gagal Memuat Pengguna",
          body: "Gagal memuat daftar pengguna. Silakan coba beberapa saat lagi.",
        });
      },
    },
  );
}

export function useActivityLogs(
  page: number,
  perPage: 5 | 10 | 20,
  filters: ActivityLogQueryFilters = {},
  options?: {
    enabled?: boolean;
    onSuccess?: (data: PaginatedActivityLogsResponse) => void;
  },
) {
  const enabled = options?.enabled ?? true;
  const category = filters.category ?? "all";
  const action = filters.action ?? "all";
  const userId = filters.user_id ?? "all";
  const search = filters.search ?? "";

  return useSWR<PaginatedActivityLogsResponse, ApiError>(
    enabled
      ? ["/activity-logs", page, perPage, category, action, userId, search]
      : null,
    () =>
      fetchActivityLogs(page, perPage, {
        category,
        action,
        user_id: userId,
        search,
      }),
    {
      revalidateOnFocus: true,
      shouldRetryOnError: false,
      onSuccess: options?.onSuccess,
      onError: (error) => {
        notifyApiError(error, {
          header: "Gagal Memuat Riwayat",
          body: "Gagal memuat riwayat aktivitas. Silakan coba beberapa saat lagi.",
        });
      },
    },
  );
}

export function usePostDetail(id: string, isValidId: boolean) {
  const token = useSyncExternalStore(
    subscribeAuth,
    getTokenSnapshot,
    getServerNullSnapshot,
  );
  const isAuthenticated = Boolean(token);

  return useSWR<SinglePostResponse, ApiError>(
    isValidId ? ["/posts/detail", id, isAuthenticated] : null,
    () => fetchPostById(id),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
      dedupingInterval: 600,
      revalidateOnMount: true,
      onError: (error) => {
        if (error.status !== 404) {
          notifyApiError(error, {
            header: "Gagal Memuat Artikel",
            body: "Gagal memuat detail artikel. Silakan coba beberapa saat lagi.",
          });
        }
      },
    },
  );
}

export function usePostForEdit(id: string, isValidId: boolean) {
  return useSWR<SinglePostResponse, ApiError>(
    isValidId ? ["/posts/edit", id] : null,
    () => fetchPostById(id, { trackView: false }),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      shouldRetryOnError: false,
      dedupingInterval: 600,
      revalidateOnMount: true,
      onError: (error) => {
        if (error.status !== 404 && error.status !== 403) {
          notifyApiError(error, {
            header: "Gagal Memuat Artikel",
            body: "Gagal memuat artikel yang akan disunting.",
          });
        }
      },
    },
  );
}

export function useAuthorPosts(authorId?: number) {
  return useSWR<PaginatedPostsResponse, ApiError>(
    authorId ? ["/posts", "author-other", authorId] : null,
    () =>
      fetchPosts(1, 10, {
        status: "published",
        sort: "latest",
        authorId,
      }),
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    },
  );
}

export function useProfileLoginHistory(enabled = true) {
  const token = useSyncExternalStore(
    subscribeAuth,
    getTokenSnapshot,
    getServerNullSnapshot,
  );

  return useSWR<ProfileLoginHistoryResponse, ApiError>(
    enabled && token ? ["/profile/login-history", token] : null,
    () => fetchProfileLoginHistory(),
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      shouldRetryOnError: false,
      dedupingInterval: 1000,
    },
  );
}
