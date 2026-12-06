"use client";

import {
  FilterResetIcon,
  LinkSquare02Icon,
  MoreVerticalIcon,
  Note01Icon,
  ViewIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import AuthGuard from "@/components/AuthGuard";
import DeletePostModal from "@/components/DeletePostModal";
import {
  Delete02Icon,
  Edit02Icon,
  PlusSignIcon,
} from "@/components/hugeicons-animated";
import PaginationBar from "@/components/PaginationBar";
import PostFilterToolbar from "@/components/PostFilterToolbar";
import StatKpiCard, {
  toOverlaySeries,
  type StatKpiCardProps,
} from "@/components/StatKpiCard";
import DataTable, {
  DataTableDateTimeCell,
  DataTableSortHeader,
  type DataTableSortDirection,
} from "@/components/ui/DataTable";
import UserAvatar from "@/components/UserAvatar";
import { getPostExcerpt, getPostStatusBadgeMeta } from "@/lib/format";
import {
  fadeUpVariants,
  FAST_TRANSITION,
  staggerContainerVariants,
} from "@/lib/motion";
import { useDashboardStatusCounts, useDashboardTotalPosts } from "@/lib/swr";
import type { PostItem, PostStatus } from "@/lib/types";
import { GLASS_BTN_PRIMARY, GLASS_BTN_SECONDARY } from "@/lib/ui";
import { usePostsArchive } from "@/lib/usePostsArchive";

type PostColumnSortKey =
  | "title"
  | "author"
  | "status"
  | "views"
  | "owner"
  | "created_at"
  | "published_at";

function parseStatusQuery(raw: string | null): PostStatus | "all" {
  if (raw === "published" || raw === "draft" || raw === "scheduled") {
    return raw;
  }
  return "all";
}

function DashboardPostsContent() {
  const searchParams = useSearchParams();
  const querySearch = searchParams.get("search") ?? "";
  const queryStatus = parseStatusQuery(searchParams.get("status"));

  const {
    posts,
    meta,
    perPage,
    searchInput,
    debouncedSearch,
    mineOnly,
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
    handleConfirmDelete,
  } = usePostsArchive(5, {
    initialSearch: querySearch,
    initialStatus: queryStatus,
  });

  const lastSyncedQueryRef = useRef(`${querySearch}|${queryStatus}`);
  useEffect(() => {
    const key = `${querySearch}|${queryStatus}`;
    if (key === lastSyncedQueryRef.current) return;
    lastSyncedQueryRef.current = key;
    applyQueryFilters({ search: querySearch, status: queryStatus });
  }, [querySearch, queryStatus, applyQueryFilters]);

  const totalPostsQuery = useDashboardTotalPosts();
  const statusQuery = useDashboardStatusCounts();
  const totalPosts = totalPostsQuery.data?.data ?? null;
  const statusCounts = statusQuery.data?.data ?? null;

  const statCards: StatKpiCardProps[] = [
    {
      label: "Total artikel",
      value: (totalPosts?.total_posts ?? 0).toLocaleString("id-ID"),
      loading: totalPostsQuery.isLoading,
      desc: totalPosts
        ? `${totalPosts.scheduled_posts} terjadwal · ${totalPosts.draft_posts} draf`
        : "Ringkasan seluruh arsip",
      chartStroke: "var(--color-base-content)",
      chartStrokeOpacity: 0.34,
      chartFillOpacity: 0.14,
      chartData: toOverlaySeries(
        (totalPosts?.total_posts ?? 0) > 0
          ? [28, 44, 38, 60, 54, 76, 86]
          : [22, 32, 26, 38, 30, 36, 28],
      ),
    },
    {
      label: "Terbit",
      value: (statusCounts?.published_posts ?? 0).toLocaleString("id-ID"),
      loading: statusQuery.isLoading,
      desc: "Artikel tayang di jurnal publik",
      valueClassName: "text-success",
      cardClassName: "border-success/25 bg-base-200 p-5",
      chartStroke: "var(--color-success)",
      chartStrokeOpacity: 0.68,
      chartFillOpacity: 0.24,
      chartData: toOverlaySeries([34, 42, 38, 56, 62, 58, 74]),
    },
    {
      label: "Draf",
      value: (statusCounts?.draft_posts ?? 0).toLocaleString("id-ID"),
      loading: statusQuery.isLoading,
      desc: "Belum dipublikasikan",
      chartStroke: "var(--color-base-content)",
      chartStrokeOpacity: 0.34,
      chartFillOpacity: 0.14,
      chartData: toOverlaySeries([26, 30, 24, 32, 28, 34, 30]),
    },
    {
      label: "Terjadwal",
      value: (statusCounts?.scheduled_posts ?? 0).toLocaleString("id-ID"),
      loading: statusQuery.isLoading,
      desc: "Menunggu jadwal terbit",
      valueClassName: "text-warning",
      cardClassName: "border-warning/25 bg-base-200 p-5",
      chartStroke: "var(--color-warning)",
      chartStrokeOpacity: 0.68,
      chartFillOpacity: 0.24,
      chartData: toOverlaySeries([22, 34, 30, 44, 40, 52, 48]),
    },
  ];

  const [columnSort, setColumnSort] = useState<{
    key: PostColumnSortKey;
    dir: "asc" | "desc";
  } | null>(null);

  const toggleColumnSort = (key: PostColumnSortKey) => {
    setColumnSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };

  const sortedPosts = useMemo(() => {
    if (!columnSort) return posts;
    const factor = columnSort.dir === "asc" ? 1 : -1;
    return [...posts].sort((a, b) => {
      switch (columnSort.key) {
        case "title":
          return (
            a.title.localeCompare(b.title, "id", { sensitivity: "base" }) *
            factor
          );
        case "author":
          return (
            (a.user?.name ?? "Penulis").localeCompare(
              b.user?.name ?? "Penulis",
              "id",
              { sensitivity: "base" },
            ) * factor
          );
        case "status":
          return a.status.localeCompare(b.status, "id") * factor;
        case "views":
          return ((a.views_count ?? 0) - (b.views_count ?? 0)) * factor;
        case "owner":
          return (Number(a.is_owner) - Number(b.is_owner)) * factor;
        case "created_at": {
          const timeA = new Date(a.created_at ?? 0).getTime();
          const timeB = new Date(b.created_at ?? 0).getTime();
          return (timeA - timeB) * factor;
        }
        case "published_at": {
          const timeA = new Date(a.published_at ?? a.created_at ?? 0).getTime();
          const timeB = new Date(b.published_at ?? b.created_at ?? 0).getTime();
          return (timeA - timeB) * factor;
        }
      }
    });
  }, [posts, columnSort]);

  const getAriaSort = (key: PostColumnSortKey): DataTableSortDirection => {
    if (columnSort?.key !== key) return "none";
    return columnSort.dir === "asc" ? "ascending" : "descending";
  };

  const renderSortHeader = (label: string, key: PostColumnSortKey) => (
    <DataTableSortHeader
      label={label}
      sortDirection={getAriaSort(key)}
      onToggle={() => toggleColumnSort(key)}
    />
  );

  const [actionMenuState, setActionMenuState] = useState<{
    post: PostItem;
    top: number;
    left: number;
    openUp: boolean;
  } | null>(null);
  const actionMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!actionMenuState) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (actionMenuRef.current?.contains(target)) return;
      if (target?.closest("[data-post-action-trigger]")) return;
      setActionMenuState(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActionMenuState(null);
    };
    const handleResize = () => setActionMenuState(null);

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [actionMenuState]);

  const toggleActionMenu = (
    post: PostItem,
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (actionMenuState?.post.id === post.id) {
      setActionMenuState(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const menuWidth = 176;
    const estimatedHeight = post.is_owner ? 136 : 56;
    const openUp = window.innerHeight - rect.bottom < estimatedHeight + 16;
    const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
    const top = openUp ? rect.top - 6 : rect.bottom + 6;
    setActionMenuState({ post, top, left, openUp });
  };

  const createHref = "/dashboard/posts/create";

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        variants={staggerContainerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        <motion.div
          variants={fadeUpVariants}
          className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
        >
          <div>
            <h1
              id="manage-posts-heading"
              className="font-headline text-2xl leading-[1.12] font-normal tracking-tight text-base-content sm:text-3xl"
            >
              Artikel
            </h1>
            <p className="mt-1.5 text-sm text-base-content/70">
              Kelola sampul, status publikasi, jadwal terbit, serta pemantauan
              keterbacaan setiap artikel
            </p>
          </div>

          <Link
            href={createHref}
            className={`${GLASS_BTN_PRIMARY} btn-sm h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
          >
            <PlusSignIcon size={15} aria-hidden="true" />
            <span>Tulis artikel baru</span>
          </Link>
        </motion.div>

        <motion.section
          variants={staggerContainerVariants}
          aria-label="Ringkasan statistik artikel"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {statCards.map((stat) => (
            <motion.div
              key={stat.label}
              variants={fadeUpVariants}
              className="min-w-0"
            >
              <StatKpiCard
                label={stat.label}
                value={stat.value}
                desc={stat.desc}
                loading={stat.loading}
                valueClassName={stat.valueClassName}
                cardClassName={stat.cardClassName}
                chartData={stat.chartData}
                chartStroke={stat.chartStroke}
                chartStrokeOpacity={stat.chartStrokeOpacity}
                chartFillOpacity={stat.chartFillOpacity}
              />
            </motion.div>
          ))}
        </motion.section>

        <motion.div variants={fadeUpVariants}>
          <DataTable
            labelledBy="manage-posts-heading"
            isLoading={isLoading}
            error={
              errorMessage
                ? {
                    title: "Gagal memuat daftar artikel",
                    message: errorMessage,
                    onRetry: handleRetry,
                  }
                : null
            }
            empty={
              posts.length === 0
                ? {
                    icon: (
                      <HugeiconsIcon
                        icon={Note01Icon}
                        size={18}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    ),
                    title: hasActiveFilters
                      ? "Tidak ada artikel yang cocok"
                      : "Belum ada artikel tersedia",
                    message: hasActiveFilters
                      ? debouncedSearch
                        ? `Tidak ditemukan artikel untuk kata kunci "${debouncedSearch}".`
                        : "Tidak ada artikel yang sesuai dengan filter aktif saat ini."
                      : "Mulai terbitkan artikel pertama Anda ke dalam arsip HSR Blog.",
                    action: hasActiveFilters ? (
                      <>
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className={`${GLASS_BTN_PRIMARY} h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
                        >
                          <HugeiconsIcon
                            icon={FilterResetIcon}
                            size={15}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                          <span>Reset filter</span>
                        </button>
                        <Link
                          href={createHref}
                          className={`${GLASS_BTN_SECONDARY} h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
                        >
                          <PlusSignIcon size={15} aria-hidden="true" />
                          <span>Tulis artikel baru</span>
                        </Link>
                      </>
                    ) : (
                      <Link
                        href={createHref}
                        className={`${GLASS_BTN_PRIMARY} h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
                      >
                        <PlusSignIcon size={15} aria-hidden="true" />
                        <span>Tulis artikel baru</span>
                      </Link>
                    ),
                  }
                : null
            }
            columns={[
              {
                header: renderSortHeader("Judul artikel", "title"),
                className: "pl-5",
                sortDirection: getAriaSort("title"),
              },
              {
                header: renderSortHeader("Penulis", "author"),
                sortDirection: getAriaSort("author"),
              },
              {
                header: renderSortHeader("Status", "status"),
                sortDirection: getAriaSort("status"),
              },
              {
                header: renderSortHeader("Dibaca", "views"),
                sortDirection: getAriaSort("views"),
              },
              {
                header: renderSortHeader("Kepemilikan", "owner"),
                sortDirection: getAriaSort("owner"),
              },
              {
                header: renderSortHeader("Ditambahkan", "created_at"),
                sortDirection: getAriaSort("created_at"),
              },
              {
                header: renderSortHeader("Publikasi", "published_at"),
                sortDirection: getAriaSort("published_at"),
              },
              {
                header: <span className="sr-only">Aksi</span>,
                className: "w-14 pr-5 text-right",
              },
            ]}
            toolbar={
              <PostFilterToolbar
                postsCount={posts.length}
                meta={meta}
                isLoading={isLoading}
                searchInput={searchInput}
                debouncedSearch={debouncedSearch}
                mineOnly={mineOnly}
                statusFilter={statusFilter}
                authorFilter={authorFilter}
                sortOrder={sortOrder}
                perPage={perPage}
                hasActiveFilters={hasActiveFilters}
                showSummary={false}
                onSearchInputChange={setSearchInput}
                onSearchSubmit={handleSearchSubmit}
                onClearSearch={handleClearSearch}
                onMineChange={handleMineChange}
                onStatusChange={handleStatusChange}
                onAuthorChange={handleAuthorChange}
                onSortChange={handleSortChange}
                onPerPageChange={handlePerPageChange}
                onResetFilters={handleResetFilters}
              />
            }
            footer={
              meta ? (
                <PaginationBar
                  currentPage={meta.current_page}
                  lastPage={meta.last_page}
                  total={meta.total}
                  isLoading={isLoading}
                  onPageChange={handlePageChange}
                />
              ) : null
            }
          >
            {sortedPosts.map((post) => {
              const statusMeta = getPostStatusBadgeMeta(
                post.status,
                post.published_at,
              );
              return (
                <tr
                  key={post.id}
                  className="border-b border-base-content/10 transition-colors duration-150 last:border-b-0 hover:bg-base-300/35"
                >
                  <th scope="row" className="max-w-sm pl-5 font-medium">
                    <div className="flex items-center gap-3">
                      {post.header_image && (
                        <div className="hidden h-10 w-16 shrink-0 overflow-hidden rounded-lg border border-base-content/10 bg-base-300 sm:block">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={post.header_image}
                            alt={`Sampul ${post.title}`}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                      <div className="min-w-0">
                        <Link
                          href={`/dashboard/posts/preview?slug=${post.slug || post.id}`}
                          className="line-clamp-1 text-sm transition-colors duration-150 hover:text-primary"
                        >
                          {post.title}
                        </Link>
                        <p className="mt-0.5 line-clamp-1 text-xs font-normal text-base-content/60">
                          {post.subtitle?.trim() ||
                            getPostExcerpt(post.content, 100)}
                        </p>
                      </div>
                    </div>
                  </th>
                  <td className="whitespace-nowrap">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar
                        name={post.user?.name ?? "Penulis"}
                        avatar={post.user?.avatar}
                        sizeClass="h-8 w-8"
                        alt={`Avatar ${post.user?.name ?? "Penulis"}`}
                      />
                      <div className="min-w-0 leading-tight">
                        <p className="truncate text-sm font-medium text-base-content">
                          {post.user?.name ?? "Penulis"}
                        </p>
                        {post.user?.email && (
                          <p className="truncate text-xs text-base-content/60">
                            {post.user.email}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap text-xs">
                    <span
                      className={`badge badge-sm gap-1.5 font-medium ${statusMeta.badgeClass}`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                        aria-hidden="true"
                      />
                      <span>{statusMeta.label}</span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap font-mono text-xs text-base-content/75 tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <HugeiconsIcon
                        icon={ViewIcon}
                        size={14}
                        strokeWidth={1.6}
                        className="text-base-content/55"
                        aria-hidden="true"
                      />
                      <span>
                        {(post.views_count ?? 0).toLocaleString("id-ID")} dibaca
                      </span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-xs">
                    <span
                      className={`badge badge-sm gap-1.5 font-medium ${
                        post.is_owner
                          ? "badge-primary badge-soft"
                          : "badge-secondary badge-soft"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          post.is_owner ? "bg-primary" : "bg-secondary"
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        {post.is_owner ? "Milik Anda" : "Penulis lain"}
                      </span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap">
                    <DataTableDateTimeCell value={post.created_at} />
                  </td>
                  <td className="whitespace-nowrap">
                    <DataTableDateTimeCell
                      value={post.published_at ?? post.created_at}
                    />
                  </td>
                  <td className="pr-5 text-right">
                    <button
                      type="button"
                      data-post-action-trigger="true"
                      onClick={(event) => toggleActionMenu(post, event)}
                      aria-label={`Menu aksi untuk ${post.title}`}
                      aria-haspopup="menu"
                      aria-expanded={actionMenuState?.post.id === post.id}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-base-content/65 transition-colors duration-150 hover:border-base-content/15 hover:bg-base-300/60 hover:text-base-content"
                    >
                      <HugeiconsIcon
                        icon={MoreVerticalIcon}
                        size={16}
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                    </button>
                  </td>
                </tr>
              );
            })}
          </DataTable>
        </motion.div>

        <AnimatePresence>
          {actionMenuState && (
            <motion.div
              ref={actionMenuRef}
              role="menu"
              aria-label={`Aksi untuk ${actionMenuState.post.title}`}
              initial={{ opacity: 0, scale: 0.96, y: actionMenuState.openUp ? 4 : -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: actionMenuState.openUp ? 4 : -4 }}
              transition={FAST_TRANSITION}
              style={{
                position: "fixed",
                top: actionMenuState.top,
                left: actionMenuState.left,
                transform: actionMenuState.openUp ? "translateY(-100%)" : undefined,
              }}
              className="z-50 w-44 rounded-xl border border-base-content/12 bg-base-200 p-1.5 shadow-xl"
            >
              <Link
                role="menuitem"
                href={`/posts/${actionMenuState.post.slug || actionMenuState.post.id}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setActionMenuState(null)}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-base-content/85 transition-colors hover:bg-base-300/65 hover:text-base-content"
              >
                <HugeiconsIcon
                  icon={ViewIcon}
                  size={14}
                  strokeWidth={1.7}
                  className="text-base-content/65"
                  aria-hidden="true"
                />
                <span className="flex-1">Lihat artikel</span>
                <HugeiconsIcon
                  icon={LinkSquare02Icon}
                  size={13}
                  strokeWidth={1.7}
                  className="shrink-0 text-base-content/45"
                  aria-hidden="true"
                />
              </Link>
              {actionMenuState.post.is_owner && (
                <>
                  <Link
                    role="menuitem"
                    href={`/dashboard/posts/create?slug=${actionMenuState.post.slug || actionMenuState.post.id}`}
                    onClick={() => setActionMenuState(null)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-base-content/85 transition-colors hover:bg-base-300/65 hover:text-base-content"
                  >
                    <Edit02Icon size={14} className="text-base-content/65" aria-hidden="true" />
                    <span>Sunting</span>
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      const target = actionMenuState.post;
                      setActionMenuState(null);
                      setDeletingPost(target);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-error transition-colors hover:bg-error/10"
                  >
                    <Delete02Icon size={14} aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <DeletePostModal
          post={deletingPost}
          isDeleting={isDeleting}
          modalId="dashboard-delete-post-modal"
          onCancel={() => setDeletingPost(null)}
          onConfirm={handleConfirmDelete}
        />
      </motion.div>
    </MotionConfig>
  );
}

export default function DashboardPostsPage() {
  return (
    <AuthGuard>
      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="skeleton h-10 w-64 rounded-xl" />
            <div className="skeleton h-48 w-full rounded-2xl" />
          </div>
        }
      >
        <DashboardPostsContent />
      </Suspense>
    </AuthGuard>
  );
}
