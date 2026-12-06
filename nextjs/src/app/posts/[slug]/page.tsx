"use client";

import {
  ArrowLeft01Icon,
  ArrowUp01Icon,
  ArrowUpRight01Icon,
  BookOpen01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Copy01Icon,
  Delete02Icon,
  Linkedin01Icon,
  Mail01Icon,
  NewTwitterIcon,
  PencilEdit01Icon,
  Share08Icon,
  ViewIcon,
  WhatsappIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MotionConfig, motion } from "framer-motion";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArchitecturalVerticalGridAndGlow,
  useResolvedIsDark,
} from "@/components/ArchitecturalFlutedBackdrop";
import DeletePostModal from "@/components/DeletePostModal";
import EditorialCtaCard from "@/components/EditorialCtaCard";
import { FallbackCoverArtwork } from "@/components/PostCoverArtwork";
import PostStatusCard, { PostPageSkeleton } from "@/components/PostStatusCard";
import PublicFooter from "@/components/PublicFooter";
import PublicNavbar from "@/components/PublicNavbar";
import { RichContentRenderer } from "@/components/RichTextEditor";
import { Button } from "@/components/ui";
import UserAvatar from "@/components/UserAvatar";
import { ApiError, deletePost } from "@/lib/api";
import {
  estimateReadingMinutes,
  formatIndonesianDate,
  formatIndonesianDateTime,
  getPostStatusBadgeMeta,
} from "@/lib/format";
import { fadeUpVariants, FAST_TRANSITION, TAP_SCALE } from "@/lib/motion";
import { notifyApiError, notifyApiSuccess } from "@/lib/notify";
import {
  revalidatePostsAndStats,
  useAuthorPosts,
  usePostDetail,
} from "@/lib/swr";
import type { PostItem } from "@/lib/types";
import { GLASS_BTN_DANGER, GLASS_BTN_PRIMARY } from "@/lib/ui";

interface TocHeading {
  id: string;
  text: string;
  level: number;
}

function slugifyHeading(text: string, index: number): string {
  const base = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 48);
  return base ? `${base}-${index + 1}` : `bagian-${index + 1}`;
}

function PostDetailContent({ slug }: { slug: string }) {
  const router = useRouter();
  const isDark = useResolvedIsDark();
  const isValidKey = /^[A-Za-z0-9_-]+$/.test(slug);

  const [forcedNotFound, setForcedNotFound] = useState(false);
  const [deletingPost, setDeletingPost] = useState<PostItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [headings, setHeadings] = useState<TocHeading[]>([]);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const contentRef = useRef<HTMLDivElement>(null);

  const {
    data,
    error,
    isLoading: isSWRLoading,
    isValidating,
    mutate,
  } = usePostDetail(slug, isValidKey && !forcedNotFound);

  const isNotFound =
    !isValidKey ||
    forcedNotFound ||
    (error instanceof ApiError && error.status === 404);
  const post = isNotFound ? null : (data?.data ?? null);
  const { data: authorPostsData } = useAuthorPosts(post?.user?.id);
  const otherAuthorPosts = (authorPostsData?.data ?? [])
    .filter((item) => item.id !== post?.id && item.status === "published")
    .slice(0, 5);
  const isLoading =
    isValidKey &&
    !forcedNotFound &&
    (isSWRLoading || (!data && !error && isValidating));
  const errorMessage =
    !isNotFound && error
      ? error instanceof ApiError
        ? error.body
        : "Gagal memuat detail artikel. Silakan coba beberapa saat lagi."
      : null;

  // Build heading index + observe active section in viewport
  useEffect(() => {
    const container = contentRef.current;
    if (!container || !post?.content) {
      return;
    }

    let observer: IntersectionObserver | null = null;
    const rafId = window.requestAnimationFrame(() => {
      const elements = Array.from(
        container.querySelectorAll<HTMLElement>("h1, h2, h3, h4"),
      );
      const extracted: TocHeading[] = [];

      elements.forEach((el, idx) => {
        const text = el.textContent?.trim() ?? "";
        if (!text) return;
        const id = el.id || slugifyHeading(text, idx);
        el.id = id;
        el.classList.add("scroll-mt-24");
        extracted.push({
          id,
          text,
          level: Number(el.tagName.replace("H", "")) || 2,
        });
      });

      setHeadings(extracted);
      setActiveHeadingId(extracted[0]?.id ?? null);

      if (extracted.length > 0 && "IntersectionObserver" in window) {
        observer = new IntersectionObserver(
          (entries) => {
            const visible = entries
              .filter((entry) => entry.isIntersecting)
              .sort(
                (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
              );
            if (visible[0]?.target.id) {
              setActiveHeadingId(visible[0].target.id);
            }
          },
          { rootMargin: "-90px 0px -65% 0px", threshold: 0.1 },
        );

        extracted.forEach((item) => {
          const target = document.getElementById(item.id);
          if (target) observer?.observe(target);
        });
      }
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [post?.id, post?.content]);

  const handleRetry = () => {
    if (!isValidKey) return;
    setForcedNotFound(false);
    void mutate();
  };

  const handleCopyLink = async () => {
    if (typeof window === "undefined") return;
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      toast.success("Tautan disalin", {
        description: "Alamat artikel siap Anda bagikan.",
      });
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error("Gagal menyalin tautan", {
        description: "Silakan salin URL langsung dari bilah alamat browser.",
      });
    }
  };

  const handleShareChannel = (channel: "x" | "linkedin" | "whatsapp" | "email") => {
    if (typeof window === "undefined" || !post) return;
    const url = encodeURIComponent(window.location.href);
    const title = encodeURIComponent(post.title);

    const targets: Record<typeof channel, string> = {
      x: `https://twitter.com/intent/tweet?text=${title}&url=${url}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      whatsapp: `https://wa.me/?text=${title}%20${url}`,
      email: `mailto:?subject=${title}&body=${url}`,
    };

    if (channel === "email") {
      window.location.href = targets.email;
      return;
    }

    window.open(targets[channel], "_blank", "noopener,noreferrer");
  };

  const handleJumpToHeading = (headingId: string) => {
    const el = document.getElementById(headingId);
    if (!el) return;
    setActiveHeadingId(headingId);
    el.scrollIntoView({ behavior: "smooth", block: "start" });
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
      await revalidatePostsAndStats();
      router.push("/posts");
    } catch (err) {
      notifyApiError(err, {
        header: "Gagal Menghapus Artikel",
        body: "Gagal menghapus artikel dari server.",
      });
      if (err instanceof ApiError && err.status === 404) {
        setDeletingPost(null);
        setForcedNotFound(true);
        void mutate(undefined, { revalidate: false });
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const statusMeta = post
    ? getPostStatusBadgeMeta(post.status, post.published_at)
    : null;
  const readingMinutes = post
    ? post.reading_time_minutes ||
      Math.max(1, estimateReadingMinutes(post.content))
    : 1;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-base-100 text-base-content">
        {/* Contained Top Orange Wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-80 max-w-7xl overflow-hidden"
        >
          <div className="dashboard-header-wash absolute inset-0" />
        </div>

        {/* Full-Width Vertical Architectural Stripes */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <ArchitecturalVerticalGridAndGlow isDark={isDark} />
        </div>

        <PublicNavbar />

        <main
          id="artikel-atas"
          className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 pt-6 pb-10 md:px-7"
        >
          <div className="mb-6">
            <Button
              href="/posts"
              variant="secondary"
              size="sm"
              leftIcon={
                <HugeiconsIcon
                  icon={ArrowLeft01Icon}
                  size={15}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              }
            >
              Kembali
            </Button>
          </div>

          {isLoading && <PostPageSkeleton variant="detail" />}

          {!isLoading && isNotFound && (
            <PostStatusCard
              variant="not-found"
              codeLabel="404 Not Found"
              title="Artikel tidak ditemukan"
              description={`Artikel${slug ? ` "${slug}"` : ""} tidak tersedia di arsip atau telah dihapus oleh penulisnya.`}
              backHref="/posts"
              backLabel="Kembali ke daftar artikel"
            />
          )}

          {!isLoading && !isNotFound && errorMessage && (
            <PostStatusCard
              variant="error"
              codeLabel="Gagal memuat data"
              title="Detail artikel tidak dapat dimuat"
              description="Terjadi kesalahan saat menghubungi endpoint detail artikel Laravel API. Silakan coba muat ulang."
              onRetry={handleRetry}
              backHref="/posts"
              backLabel="Kembali ke daftar artikel"
            />
          )}

          {!isLoading && !isNotFound && !errorMessage && post && statusMeta && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Left Column: Full Editorial Article */}
              <motion.article
                variants={fadeUpVariants}
                initial="hidden"
                animate="visible"
                className="min-w-0 rounded-2xl border border-base-content/12 bg-base-200/92 p-6 sm:p-8 lg:col-span-8 lg:p-10"
              >
                {post.header_image && (
                  <figure className="mb-7 aspect-[21/9] w-full overflow-hidden rounded-xl border border-base-content/10 bg-base-300">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={post.header_image}
                      alt={`Gambar sampul artikel ${post.title}`}
                      className="h-full w-full object-cover"
                    />
                  </figure>
                )}

                <header className="border-b border-base-content/10 pb-6">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-base-content/65">
                    {post.category && (
                      <span className="font-medium text-primary">
                        {post.category}
                      </span>
                    )}
                    {post.status !== "published" && (
                      <span
                        className={`badge badge-sm gap-1.5 font-sans font-medium ${statusMeta.badgeClass}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                          aria-hidden="true"
                        />
                        <span>{statusMeta.label}</span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <HugeiconsIcon
                        icon={Calendar03Icon}
                        size={14}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                      <span>
                        {formatIndonesianDateTime(
                          post.published_at ?? post.created_at,
                        )}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <HugeiconsIcon
                        icon={Clock01Icon}
                        size={14}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                      <span>{readingMinutes} mnt baca</span>
                    </span>
                  </div>

                  <h1 className="mt-4 font-headline text-3xl leading-[1.08] font-normal tracking-tight text-base-content sm:text-5xl">
                    {post.title}
                  </h1>

                  {post.subtitle && (
                    <p className="mt-3 max-w-3xl text-sm leading-relaxed text-base-content/75 sm:text-base">
                      {post.subtitle}
                    </p>
                  )}
                </header>

                <div ref={contentRef} className="pt-7 pb-2 md:pt-9">
                  <RichContentRenderer content={post.content} />
                </div>

                {post.is_owner === true && (
                  <footer className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-base-content/10 pt-6">
                    <Link
                      href={`/dashboard/posts/create?slug=${post.slug || post.id}`}
                      className={`${GLASS_BTN_PRIMARY} h-10 min-h-10 gap-2 px-4 text-sm font-medium`}
                    >
                      <HugeiconsIcon
                        icon={PencilEdit01Icon}
                        size={16}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                      <span>Edit artikel</span>
                    </Link>

                    <motion.button
                      type="button"
                      whileTap={TAP_SCALE}
                      transition={FAST_TRANSITION}
                      onClick={() => setDeletingPost(post)}
                      className={`${GLASS_BTN_DANGER} h-10 min-h-10 gap-2 px-4 text-sm font-medium`}
                    >
                      <HugeiconsIcon
                        icon={Delete02Icon}
                        size={16}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                      <span>Hapus artikel</span>
                    </motion.button>
                  </footer>
                )}
              </motion.article>

              {/* Right Column: Floating Sticky Index, Share & Author Info */}
              <aside
                aria-label="Indeks dan bagikan artikel"
                className="space-y-5 lg:col-span-4 lg:sticky lg:top-22 lg:self-start"
              >
                {/* Indeks Artikel */}
                <section className="rounded-2xl border border-base-content/14 bg-base-200/90 bg-linear-to-b from-white/10 to-black/4 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_12px_30px_-16px_rgba(0,0,0,0.22)] backdrop-blur-md">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="inline-flex items-center gap-2 font-sans text-sm font-semibold text-base-content">
                      <HugeiconsIcon
                        icon={BookOpen01Icon}
                        size={16}
                        strokeWidth={1.7}
                        className="text-primary"
                        aria-hidden="true"
                      />
                      <span>Indeks Artikel</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        window.scrollTo({ top: 0, behavior: "smooth" })
                      }
                      aria-label="Kembali ke atas halaman"
                      className="inline-flex items-center gap-1 font-mono text-[11px] text-base-content/60 transition-colors hover:text-primary"
                    >
                      <span>Ke atas</span>
                      <HugeiconsIcon
                        icon={ArrowUp01Icon}
                        size={13}
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {headings.length > 0 ? (
                    <nav aria-label="Daftar isi artikel" className="mt-4">
                      <ul className="space-y-1 border-l border-base-content/12">
                        {headings.map((item) => {
                          const isActive = activeHeadingId === item.id;
                          const indentClass =
                            item.level >= 3 ? "pl-6 text-xs" : "pl-3.5 text-xs";
                          return (
                            <li key={item.id}>
                              <button
                                type="button"
                                onClick={() => handleJumpToHeading(item.id)}
                                className={`-ml-px block w-full border-l-2 py-1.5 text-left leading-snug transition-colors duration-150 ${indentClass} ${
                                  isActive
                                    ? "border-primary font-medium text-primary"
                                    : "border-transparent text-base-content/70 hover:border-base-content/35 hover:text-base-content"
                                }`}
                              >
                                {item.text}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </nav>
                  ) : (
                    <div className="mt-4 space-y-2 rounded-xl border border-base-content/10 bg-base-100/75 p-3.5 text-xs text-base-content/70">
                      <p className="font-medium text-base-content">
                        {post.title}
                      </p>
                      <p className="font-mono text-[11px] text-base-content/55">
                        Estimasi membaca sekitar {readingMinutes} menit
                      </p>
                    </div>
                  )}
                </section>

                {/* Bagikan Postingan */}
                <section className="rounded-2xl border border-base-content/14 bg-base-200/90 bg-linear-to-b from-white/10 to-black/4 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_12px_30px_-16px_rgba(0,0,0,0.22)] backdrop-blur-md">
                  <h2 className="inline-flex items-center gap-2 font-sans text-sm font-semibold text-base-content">
                    <HugeiconsIcon
                      icon={Share08Icon}
                      size={16}
                      strokeWidth={1.7}
                      className="text-primary"
                      aria-hidden="true"
                    />
                    <span>Bagikan Postingan</span>
                  </h2>
                  <p className="mt-1 text-xs text-base-content/65">
                    Salin tautan artikel atau bagikan langsung ke media sosial.
                  </p>

                  <div className="mt-4 space-y-2.5">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      fullWidth
                      onClick={() => void handleCopyLink()}
                      leftIcon={
                        <HugeiconsIcon
                          icon={copiedLink ? CheckmarkCircle02Icon : Copy01Icon}
                          size={15}
                          strokeWidth={1.7}
                          className={copiedLink ? "text-success" : undefined}
                          aria-hidden="true"
                        />
                      }
                    >
                      {copiedLink ? "Tautan Tersalin" : "Salin Tautan"}
                    </Button>

                    <div className="grid grid-cols-4 gap-2">
                      <button
                        type="button"
                        onClick={() => handleShareChannel("x")}
                        aria-label="Bagikan ke X"
                        title="Bagikan ke X"
                        className="inline-flex h-9 items-center justify-center rounded-xl border border-base-content/14 bg-base-100/80 text-base-content/75 transition-colors duration-150 hover:border-primary/40 hover:text-primary"
                      >
                        <HugeiconsIcon
                          icon={NewTwitterIcon}
                          size={16}
                          strokeWidth={1.7}
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShareChannel("linkedin")}
                        aria-label="Bagikan ke LinkedIn"
                        title="Bagikan ke LinkedIn"
                        className="inline-flex h-9 items-center justify-center rounded-xl border border-base-content/14 bg-base-100/80 text-base-content/75 transition-colors duration-150 hover:border-primary/40 hover:text-primary"
                      >
                        <HugeiconsIcon
                          icon={Linkedin01Icon}
                          size={16}
                          strokeWidth={1.7}
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShareChannel("whatsapp")}
                        aria-label="Bagikan ke WhatsApp"
                        title="Bagikan ke WhatsApp"
                        className="inline-flex h-9 items-center justify-center rounded-xl border border-base-content/14 bg-base-100/80 text-base-content/75 transition-colors duration-150 hover:border-primary/40 hover:text-primary"
                      >
                        <HugeiconsIcon
                          icon={WhatsappIcon}
                          size={16}
                          strokeWidth={1.7}
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleShareChannel("email")}
                        aria-label="Bagikan melalui Email"
                        title="Bagikan melalui Email"
                        className="inline-flex h-9 items-center justify-center rounded-xl border border-base-content/14 bg-base-100/80 text-base-content/75 transition-colors duration-150 hover:border-primary/40 hover:text-primary"
                      >
                        <HugeiconsIcon
                          icon={Mail01Icon}
                          size={16}
                          strokeWidth={1.7}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>
                </section>

                {/* Info Penulis */}
                <section className="rounded-2xl border border-base-content/14 bg-base-200/90 bg-linear-to-b from-white/10 to-black/4 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_12px_30px_-16px_rgba(0,0,0,0.22)] backdrop-blur-md">
                  <div className="flex items-center gap-3">
                    <UserAvatar
                      name={post.user?.name ?? "Penulis"}
                      avatar={post.user?.avatar}
                      sizeClass="h-10 w-10"
                      highlightPrimary={post.is_owner}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-base-content">
                        {post.user?.name ?? "Penulis"}
                      </p>
                      {post.user?.email && (
                        <p className="truncate font-mono text-[11px] text-base-content/60">
                          {post.user.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-base-content/10 pt-4 text-xs">
                    <div>
                      <dt className="text-base-content/55">Terbit</dt>
                      <dd className="mt-0.5 font-mono text-base-content tabular-nums">
                        {formatIndonesianDate(
                          post.published_at ?? post.created_at,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-base-content/55">Dibaca</dt>
                      <dd className="mt-0.5 inline-flex items-center gap-1.5 font-mono text-base-content tabular-nums">
                        <HugeiconsIcon
                          icon={ViewIcon}
                          size={13}
                          strokeWidth={1.7}
                          className="text-primary"
                          aria-hidden="true"
                        />
                        <span>
                          {(post.views_count ?? 0).toLocaleString("id-ID")}
                        </span>
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-4 border-t border-base-content/10 pt-4">
                    <h3 className="text-xs font-semibold text-base-content">
                      Tulisan lainnya
                    </h3>
                    {otherAuthorPosts.length > 0 ? (
                      <ul className="mt-3 space-y-2.5">
                        {otherAuthorPosts.map((other) => (
                          <li key={other.id}>
                            <Link
                              href={`/posts/${other.slug || other.id}`}
                              className="group -mx-2 flex items-center gap-3 rounded-xl px-2 py-1.5 text-xs transition-colors duration-150 hover:bg-base-content/5"
                            >
                              <div className="relative h-12 w-18 shrink-0 overflow-hidden rounded-lg border border-base-content/10 bg-base-300">
                                {other.header_image ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={other.header_image}
                                    alt={`Sampul ${other.title}`}
                                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                                  />
                                ) : (
                                  <FallbackCoverArtwork variant={other.id} />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-2 font-medium leading-snug text-base-content/85 transition-colors group-hover:text-primary">
                                  {other.title}
                                </p>
                                <p className="mt-0.5 font-mono text-[10px] text-base-content/50 tabular-nums">
                                  {formatIndonesianDate(
                                    other.published_at ?? other.created_at,
                                  )}
                                </p>
                              </div>
                              <HugeiconsIcon
                                icon={ArrowUpRight01Icon}
                                size={13}
                                strokeWidth={1.7}
                                className="shrink-0 text-base-content/35 transition-colors group-hover:text-primary"
                                aria-hidden="true"
                              />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-base-content/55">
                        Belum ada tulisan terbit lainnya dari penulis ini.
                      </p>
                    )}
                  </div>
                </section>
              </aside>
            </div>
          )}

          <EditorialCtaCard />
        </main>

        <PublicFooter />

        <DeletePostModal
          post={deletingPost}
          isDeleting={isDeleting}
          modalId="post-detail-delete-modal"
          onCancel={() => setDeletingPost(null)}
          onConfirm={handleConfirmDelete}
        />
      </div>
    </MotionConfig>
  );
}

function PostDetailRoute() {
  const params = useParams<{ slug: string }>();
  const rawSlug = typeof params?.slug === "string" ? params.slug : "";

  return <PostDetailContent key={rawSlug} slug={rawSlug} />;
}

export default function PostDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-base-100 text-base-content">
          <main className="mx-auto w-full max-w-7xl px-4 py-10 md:px-7">
            <PostPageSkeleton variant="detail" />
          </main>
        </div>
      }
    >
      <PostDetailRoute />
    </Suspense>
  );
}
