"use client";

import {
  Add01Icon,
  AlertCircleIcon,
  ArrowUpRight01Icon,
  Cancel01Icon,
  Delete02Icon,
  FilterResetIcon,
  Note01Icon,
  PencilEdit01Icon,
  RefreshIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MotionConfig, motion } from "framer-motion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useSyncExternalStore } from "react";
import DeletePostModal from "@/components/DeletePostModal";
import {
  ArchitecturalVerticalGridAndGlow,
  useResolvedIsDark,
} from "@/components/ArchitecturalFlutedBackdrop";
import EditorialCtaCard from "@/components/EditorialCtaCard";
import PaginationBar from "@/components/PaginationBar";
import { FallbackCoverArtwork } from "@/components/PostCoverArtwork";
import PublicFooter from "@/components/PublicFooter";
import PublicNavbar from "@/components/PublicNavbar";
import UserAvatar from "@/components/UserAvatar";
import { Button } from "@/components/ui";
import {
  getServerNullSnapshot,
  getTokenSnapshot,
  subscribeAuth,
} from "@/lib/auth";
import {
  estimateReadingMinutes,
  formatIndonesianDate,
  getPostExcerpt,
} from "@/lib/format";
import { fadeUpVariants, UNSLOP_EASE } from "@/lib/motion";
import type { PostItem } from "@/lib/types";
import {
  GLASS_BTN_PRIMARY,
  TABLE_BTN_DANGER,
  TABLE_BTN_SECONDARY,
} from "@/lib/ui";
import { usePostsArchive } from "@/lib/usePostsArchive";

function PostCoverVisual({ post }: { post: PostItem }) {
  return (
    <Link
      href={`/posts/${post.slug || post.id}`}
      className="relative block aspect-[16/9] overflow-hidden rounded-xl border border-base-content/10 bg-base-300"
    >
      {post.header_image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={post.header_image}
          alt={`Sampul ${post.title}`}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      ) : (
        <FallbackCoverArtwork variant={post.id} />
      )}
    </Link>
  );
}

function DashboardStyledPostCard({
  post,
  index,
  onDelete,
}: {
  post: PostItem;
  index: number;
  onDelete: (post: PostItem) => void;
}) {
  const readingMinutes =
    post.reading_time_minutes ||
    Math.max(1, estimateReadingMinutes(post.content));

  return (
    <motion.article
      id={`post-${post.id}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.3,
        delay: Math.min(index, 6) * 0.04,
        ease: UNSLOP_EASE,
      }}
      className="group flex h-full flex-col justify-between rounded-2xl border border-base-content/12 bg-base-200 p-4 transition-[border-color,box-shadow] duration-150 hover:border-primary/35 hover:shadow-[0_14px_30px_-20px_rgba(217,107,39,0.28)]"
    >
      <div className="flex flex-1 flex-col">
        <PostCoverVisual post={post} />

        <div className="mt-4 flex items-center gap-2.5">
          <UserAvatar
            name={post.user?.name ?? "Penulis"}
            avatar={post.user?.avatar}
            sizeClass="h-8 w-8"
            highlightPrimary={post.is_owner}
          />
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-base-content">
              {post.user?.name ?? "Penulis"}
            </p>
            <p className="font-mono text-[11px] text-base-content/55 tabular-nums">
              {formatIndonesianDate(post.published_at ?? post.created_at)} ·{" "}
              {readingMinutes} mnt
            </p>
          </div>
        </div>

        <h2 className="mt-3">
          <Link
            href={`/posts/${post.slug || post.id}`}
            className="flex items-start justify-between gap-2.5 text-left transition-colors duration-150 focus-visible:outline-none"
          >
            <span className="font-sans text-base leading-snug font-semibold tracking-tight text-base-content transition-colors duration-150 group-hover:text-primary sm:text-lg">
              {post.title}
            </span>
            <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-base-content/10 bg-base-100 text-base-content/60 transition-colors duration-150 group-hover:border-primary/30 group-hover:bg-primary group-hover:text-primary-content">
              <HugeiconsIcon
                icon={ArrowUpRight01Icon}
                size={15}
                strokeWidth={1.8}
                aria-hidden="true"
              />
            </span>
          </Link>
        </h2>

        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-base-content/65 sm:text-sm">
          {getPostExcerpt(post.content, 140)}
        </p>
      </div>

      {(post.category || post.is_owner) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-base-content/10 pt-3">
          {post.category ? (
            <span className="text-xs font-medium text-base-content/70">
              {post.category}
            </span>
          ) : (
            <span />
          )}

          {post.is_owner && (
            <div className="flex items-center gap-1.5">
              <Link
                href={`/dashboard/posts/create?slug=${post.slug || post.id}`}
                className={`${TABLE_BTN_SECONDARY} h-7 min-h-7 gap-1 px-2.5 text-[11px]`}
              >
                <HugeiconsIcon
                  icon={PencilEdit01Icon}
                  size={13}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span>Edit</span>
              </Link>
              <button
                type="button"
                onClick={() => onDelete(post)}
                className={`${TABLE_BTN_DANGER} h-7 min-h-7 gap-1 px-2.5 text-[11px]`}
              >
                <HugeiconsIcon
                  icon={Delete02Icon}
                  size={13}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span>Hapus</span>
              </button>
            </div>
          )}
        </div>
      )}
    </motion.article>
  );
}

function PostsPageContent() {
  const searchParams = useSearchParams();
  const initialSearchQuery = searchParams.get("search") ?? "";
  const heroSearchId = useId();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const isDark = useResolvedIsDark();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const token = useSyncExternalStore(
    subscribeAuth,
    getTokenSnapshot,
    getServerNullSnapshot,
  );
  const hasSession = Boolean(token);

  const {
    posts: rawPosts,
    meta,
    perPage,
    currentPage,
    searchInput,
    debouncedSearch,
    isLoading,
    errorMessage,
    deletingPost,
    isDeleting,
    hasActiveFilters,
    setSearchInput,
    setDeletingPost,
    handleSearchSubmit,
    handleClearSearch,
    handlePageChange,
    handleResetFilters,
    handleRetry,
    handleConfirmDelete,
  } = usePostsArchive(9, {
    initialSearch: initialSearchQuery,
    initialStatus: "published",
    lockStatus: true,
  });

  // Public /posts view strictly displays published articles (due scheduled posts are promoted by Laravel)
  const posts = rawPosts.filter((post) => post.status === "published");

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-base-100 text-base-content">
        {/* Contained Top Orange Gradient Wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-80 max-w-7xl overflow-hidden"
        >
          <div className="dashboard-header-wash absolute inset-0" />
        </div>

        {/* Full-Width Architectural Vertical Lines matching Beranda */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <ArchitecturalVerticalGridAndGlow isDark={isDark} />
        </div>

        <PublicNavbar />

        <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 pt-8 pb-10 md:px-7 md:pt-10">
            {/* Editorial Page Header matching /tentang scale and rhythm */}
            <motion.section
              variants={fadeUpVariants}
              initial="hidden"
              animate="visible"
              className="max-w-2xl space-y-2.5"
            >
              <h1 className="font-headline text-3xl leading-[1.05] font-normal tracking-tight text-base-content sm:text-5xl">
                Daftar Artikel Terbit
              </h1>
              <p className="text-sm leading-relaxed text-base-content/75 sm:text-base">
                Kumpulan tulisan resmi seputar pengembangan produk, arsitektur
                web, dan praktik teknis.
              </p>
            </motion.section>

            {/* Centered Unified Search Bar with kbd shortcut */}
            <section
              id="blog"
              aria-label="Pencarian artikel"
              className="mt-8 scroll-mt-20"
            >
              <form
                onSubmit={handleSearchSubmit}
                className="mx-auto flex w-full max-w-xl items-center gap-2 rounded-xl border border-base-content/15 bg-base-200/90 bg-linear-to-b from-white/10 to-black/4 py-1.5 pr-1.5 pl-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_10px_28px_-14px_rgba(0,0,0,0.2)] backdrop-blur-md transition-[border-color,box-shadow] duration-150 focus-within:border-primary/50"
              >
                <label htmlFor={heroSearchId} className="sr-only">
                  Cari judul atau konten artikel
                </label>
                <HugeiconsIcon
                  icon={Search01Icon}
                  size={16}
                  strokeWidth={1.6}
                  className="shrink-0 text-base-content/45"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  id={heroSearchId}
                  name="search"
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari judul atau topik artikel..."
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="search"
                  className="h-9 min-w-0 flex-1 bg-transparent text-xs text-base-content placeholder:text-base-content/45 focus:outline-none sm:text-sm [&::-webkit-search-cancel-button]:appearance-none"
                />
                {searchInput.length > 0 ? (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Hapus kata kunci pencarian"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-base-content/55 transition-colors hover:bg-base-300 hover:text-base-content"
                  >
                    <HugeiconsIcon
                      icon={Cancel01Icon}
                      size={14}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  <kbd
                    aria-hidden="true"
                    className="kbd kbd-xs hidden border-base-content/15 bg-base-100/80 px-1.5 font-mono text-[10px] text-base-content/55 sm:inline-flex"
                  >
                    /
                  </kbd>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  aria-label="Cari artikel"
                >
                  Cari
                </Button>
              </form>
            </section>

            {/* Loading State (3x3 uniform grid matching 9 per page) */}
            {isLoading && (
              <section
                aria-label="Memuat daftar artikel"
                className="mt-8 grid grid-cols-1 gap-6 sm:mt-10 md:grid-cols-2 lg:grid-cols-3"
              >
                {Array.from({ length: 6 }, (_, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-base-content/12 bg-base-200 p-4"
                  >
                    <div className="skeleton aspect-[16/9] w-full rounded-xl" />
                    <div className="mt-4 space-y-2.5">
                      <div className="skeleton h-3.5 w-32" />
                      <div className="skeleton h-6 w-4/5" />
                      <div className="skeleton h-4 w-full" />
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* Error State */}
            {!isLoading && errorMessage && (
              <section aria-label="Gagal memuat artikel" className="mt-8 sm:mt-10">
                <div
                  role="alert"
                  className="mx-auto max-w-xl rounded-2xl border border-error/30 bg-base-200 p-8 text-center"
                >
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-error/10 text-error">
                    <HugeiconsIcon
                      icon={AlertCircleIcon}
                      size={18}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  </div>
                  <h2 className="mt-4 font-sans text-xl font-semibold tracking-tight text-base-content">
                    Gagal memuat daftar artikel
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-base-content/75">
                    {errorMessage}
                  </p>
                  <div className="mt-6 flex justify-center">
                    <button
                      type="button"
                      onClick={handleRetry}
                      className={`${GLASS_BTN_PRIMARY} h-10 min-h-10 gap-2 px-5 text-sm font-medium`}
                    >
                      <HugeiconsIcon
                        icon={RefreshIcon}
                        size={16}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                      <span>Muat ulang</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Empty State */}
            {!isLoading && !errorMessage && posts.length === 0 && (
              <section aria-label="Arsip kosong" className="mt-8 sm:mt-10">
                <div className="mx-auto max-w-xl rounded-2xl border border-base-content/12 bg-base-200 p-10 text-center">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-base-300 text-base-content/70">
                    <HugeiconsIcon
                      icon={Note01Icon}
                      size={18}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                  </div>
                  <h2 className="mt-4 font-sans text-xl font-semibold tracking-tight text-base-content">
                    {hasActiveFilters
                      ? "Tidak ada artikel terbit yang cocok"
                      : "Belum ada artikel yang terbit"}
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-base-content/70">
                    {hasActiveFilters
                      ? debouncedSearch
                        ? `Tidak ditemukan artikel terbit untuk kata kunci "${debouncedSearch}".`
                        : "Tidak ada artikel terbit yang sesuai dengan filter aktif saat ini."
                      : "Artikel berstatus terbit atau terjadwal yang sudah jatuh tempo akan tampil otomatis di sini."}
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    {hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className={`${GLASS_BTN_PRIMARY} h-10 min-h-10 gap-2 px-5 text-sm font-medium`}
                      >
                        <HugeiconsIcon
                          icon={FilterResetIcon}
                          size={16}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <span>Reset filter</span>
                      </button>
                    ) : (
                      <Link
                        href={hasSession ? "/dashboard/posts/create" : "/login"}
                        className={`${GLASS_BTN_PRIMARY} h-10 min-h-10 gap-2 px-5 text-sm font-medium`}
                      >
                        <HugeiconsIcon
                          icon={Add01Icon}
                          size={16}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <span>Tulis artikel</span>
                      </Link>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Published Articles 3-Column Grid (9 per page) */}
            {!isLoading && !errorMessage && posts.length > 0 && (
              <section
                aria-label="Daftar artikel terbit"
                className="mt-8 space-y-10 sm:mt-10"
              >
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {posts.map((post, idx) => (
                    <DashboardStyledPostCard
                      key={`${currentPage}-${perPage}-${debouncedSearch}-${post.id}`}
                      post={post}
                      index={idx}
                      onDelete={setDeletingPost}
                    />
                  ))}
                </div>

                {meta && (
                  <PaginationBar
                    currentPage={meta.current_page}
                    lastPage={meta.last_page}
                    total={meta.total}
                    isLoading={isLoading}
                    showSummary={false}
                    align="center"
                    onPageChange={handlePageChange}
                  />
                )}
              </section>
            )}

            <EditorialCtaCard />
          </main>

          <PublicFooter />

          <DeletePostModal
            post={deletingPost}
            isDeleting={isDeleting}
            modalId="posts-delete-modal"
            onCancel={() => setDeletingPost(null)}
            onConfirm={handleConfirmDelete}
          />
      </div>
    </MotionConfig>
  );
}

export default function PostsPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-base-100" />}>
      <PostsPageContent />
    </Suspense>
  );
}
