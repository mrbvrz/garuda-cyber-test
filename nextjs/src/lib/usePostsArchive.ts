"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import useSWR from "swr";
import { ApiError, deletePost, fetchPosts } from "@/lib/api";
import {
  getServerNullSnapshot,
  getTokenSnapshot,
  subscribeAuth,
} from "@/lib/auth";
import { notifyApiError, notifyApiSuccess } from "@/lib/notify";
import { revalidatePostsAndStats } from "@/lib/swr";
import type {
  PaginatedPostsResponse,
  PostItem,
  PostSortOrder,
  PostStatus,
} from "@/lib/types";

export interface UsePostsArchiveOptions {
  initialSearch?: string;
  initialStatus?: PostStatus | "all";
  lockStatus?: boolean;
}

export function usePostsArchive(
  defaultPerPage: 5 | 9 | 10 = 5,
  options?: UsePostsArchiveOptions,
) {
  const initialSearch = options?.initialSearch?.trim() ?? "";
  const initialStatus = options?.initialStatus ?? "all";
  const lockStatus = options?.lockStatus ?? false;

  const [perPage, setPerPage] = useState<5 | 9 | 10>(defaultPerPage);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [mineOnly, setMineOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState<PostStatus | "all">(
    initialStatus,
  );
  const [authorFilter, setAuthorFilter] = useState<number | "all">("all");
  const [sortOrder, setSortOrder] = useState<PostSortOrder>("latest");

  const [deletingPost, setDeletingPost] = useState<PostItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const token = useSyncExternalStore(
    subscribeAuth,
    getTokenSnapshot,
    getServerNullSnapshot,
  );
  const isAuthenticated = Boolean(token);
  const effectiveMineOnly = isAuthenticated && mineOnly;

  // Sync searchInput -> debouncedSearch after ~350ms and reset to page 1.
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return;

    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setCurrentPage(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  const {
    data,
    error,
    isLoading: isSWRLoading,
    isValidating,
    mutate,
  } = useSWR<PaginatedPostsResponse, ApiError>(
    [
      "/posts",
      currentPage,
      perPage,
      debouncedSearch,
      effectiveMineOnly,
      statusFilter,
      authorFilter,
      sortOrder,
      isAuthenticated,
    ],
    () =>
      fetchPosts(currentPage, perPage, {
        search: debouncedSearch,
        mine: effectiveMineOnly,
        sort: sortOrder,
        status: statusFilter,
        authorId: authorFilter === "all" ? undefined : authorFilter,
      }),
    {
      revalidateOnFocus: false,
      shouldRetryOnError: false,
      onSuccess: (res) => {
        if (
          res.data.length === 0 &&
          res.meta.last_page >= 1 &&
          currentPage > res.meta.last_page
        ) {
          setCurrentPage(res.meta.last_page);
        }
      },
      onError: (err) => {
        notifyApiError(err, {
          header: "Gagal Memuat Artikel",
          body: "Gagal memuat daftar artikel. Silakan coba beberapa saat lagi.",
        });
      },
    },
  );

  const posts = data?.data ?? [];
  const meta = data?.meta ?? null;
  const isLoading = isSWRLoading || (!data && isValidating);
  const errorMessage = error
    ? error instanceof ApiError
      ? error.body
      : "Gagal memuat daftar artikel. Silakan coba beberapa saat lagi."
    : null;

  const hasActiveFilters =
    searchInput.trim() !== "" ||
    debouncedSearch !== "" ||
    effectiveMineOnly ||
    (!lockStatus && statusFilter !== "all") ||
    authorFilter !== "all" ||
    sortOrder !== "latest";

  const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
    if (trimmed !== debouncedSearch) {
      setDebouncedSearch(trimmed);
      setCurrentPage(1);
    }
  };

  const handleClearSearch = () => {
    setSearchInput("");
    if (debouncedSearch !== "") {
      setDebouncedSearch("");
      setCurrentPage(1);
    }
  };

  const handleMineChange = (nextMine: boolean) => {
    if (nextMine === mineOnly) return;
    setMineOnly(nextMine);
    setCurrentPage(1);
  };

  const handleStatusChange = (nextStatus: PostStatus | "all") => {
    if (lockStatus || nextStatus === statusFilter) return;
    setStatusFilter(nextStatus);
    setCurrentPage(1);
  };

  const handleAuthorChange = (nextAuthor: number | "all") => {
    if (nextAuthor === authorFilter) return;
    setAuthorFilter(nextAuthor);
    setCurrentPage(1);
  };

  const handleSortChange = (nextSort: PostSortOrder) => {
    if (nextSort === sortOrder) return;
    setSortOrder(nextSort);
    setCurrentPage(1);
  };

  const handlePerPageChange = (value: number) => {
    const nextPerPage = value === 10 ? 10 : value === 9 ? 9 : 5;
    if (nextPerPage === perPage && currentPage === 1) return;
    setPerPage(nextPerPage);
    setCurrentPage(1);
  };

  const handlePageChange = (page: number) => {
    if (page === currentPage) return;
    setCurrentPage(page);
  };

  const handleResetFilters = () => {
    const resetStatus = lockStatus ? initialStatus : "all";
    const willRefetch =
      debouncedSearch !== "" ||
      mineOnly !== false ||
      statusFilter !== resetStatus ||
      authorFilter !== "all" ||
      sortOrder !== "latest" ||
      currentPage !== 1;

    setSearchInput("");
    setDebouncedSearch("");
    setMineOnly(false);
    setStatusFilter(resetStatus);
    setAuthorFilter("all");
    setSortOrder("latest");
    setCurrentPage(1);

    if (!willRefetch && errorMessage) {
      void mutate();
    }
  };

  const handleRetry = () => {
    void mutate();
  };

  const reloadFromStart = () => {
    if (currentPage === 1) {
      void mutate();
    } else {
      setCurrentPage(1);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingPost) return;
    const target = deletingPost;
    setIsDeleting(true);
    try {
      const response = await deletePost(target.id);
      notifyApiSuccess(response, {
        header: "Artikel Dihapus",
        body: `Artikel "${target.title}" berhasil dihapus.`,
      });
      setDeletingPost(null);
      if (posts.length === 1 && currentPage > 1) {
        setCurrentPage((prev) => Math.max(1, prev - 1));
      }
      await revalidatePostsAndStats();
    } catch (err) {
      notifyApiError(err, {
        header: "Gagal Menghapus Artikel",
        body: "Gagal menghapus artikel dari server.",
      });
      if (err instanceof ApiError && err.status === 404) {
        setDeletingPost(null);
        await revalidatePostsAndStats();
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const applyQueryFilters = (next: {
    search?: string;
    status?: PostStatus | "all";
  }) => {
    const trimmed = next.search?.trim() ?? "";
    const nextStatus = next.status ?? "all";
    setSearchInput(trimmed);
    setDebouncedSearch(trimmed);
    setStatusFilter(nextStatus);
    setCurrentPage(1);
  };

  return {
    posts,
    meta,
    perPage,
    currentPage,
    searchInput,
    debouncedSearch,
    isAuthenticated,
    mineOnly: effectiveMineOnly,
    statusFilter,
    authorFilter,
    sortOrder,
    isLoading,
    errorMessage,
    deletingPost,
    isDeleting,
    hasActiveFilters,
    setSearchInput,
    setDeletingPost,
    applyQueryFilters,
    handleSearchSubmit,
    handleClearSearch,
    handleMineChange,
    handleStatusChange,
    handleAuthorChange,
    handleSortChange,
    handlePerPageChange,
    handlePageChange,
    handleResetFilters,
    handleRetry,
    reloadFromStart,
    handleConfirmDelete,
  };
}
