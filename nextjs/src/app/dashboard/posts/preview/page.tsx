"use client";

import { ArrowLeft01Icon, CalendarClockIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MotionConfig, motion } from "framer-motion";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import AuthGuard from "@/components/AuthGuard";
import { POST_STATUS_OPTIONS } from "@/components/PostScheduleFields";
import { RichContentRenderer } from "@/components/RichTextEditor";
import { ApiError } from "@/lib/api";
import {
  estimateReadingMinutes,
  formatIndonesianDateTime,
  getWordCount,
  stripHtmlToText,
} from "@/lib/format";
import { fadeUpVariants } from "@/lib/motion";
import { usePostForEdit } from "@/lib/swr";
import { GLASS_BTN_PRIMARY, GLASS_BTN_SECONDARY } from "@/lib/ui";

function PreviewSidebarCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-base-content/10 bg-base-100 p-4 space-y-3">
      <h2 className="text-xs font-semibold text-base-content">{title}</h2>
      {children}
    </section>
  );
}

function DashboardPostPreviewContent() {
  const searchParams = useSearchParams();
  const rawKey = searchParams.get("slug") ?? searchParams.get("id") ?? "";
  const previewKey = /^[A-Za-z0-9_-]+$/.test(rawKey) ? rawKey : "";
  const isValidKey = previewKey.length > 0;

  const {
    data,
    error,
    isLoading: isSWRLoading,
    isValidating,
    mutate,
  } = usePostForEdit(previewKey, isValidKey);

  const isNotFound =
    !isValidKey || (error instanceof ApiError && error.status === 404);
  const post = !isNotFound ? (data?.data ?? null) : null;
  const isLoading =
    isValidKey && (isSWRLoading || (!data && !error && isValidating));

  const errorMessage =
    !isValidKey || isNotFound
      ? null
      : error
        ? error instanceof ApiError
          ? error.body
          : "Gagal memuat pratinjau artikel."
        : null;

  const activeStatus = post ? (post.raw_status ?? post.status) : "published";
  const statusLabel =
    activeStatus === "draft"
      ? "Draf"
      : activeStatus === "scheduled"
        ? "Terjadwal"
        : "Terbit";
  const wordCount = post ? getWordCount(post.content) : 0;
  const plainContentLength = post ? stripHtmlToText(post.content).length : 0;
  const readingMinutes = post ? estimateReadingMinutes(post.content) : 1;

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6">
        <div className="flex items-center justify-start">
          <Link
            href="/dashboard/posts"
            className={`${GLASS_BTN_SECONDARY} btn-sm h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
          >
            <HugeiconsIcon
              icon={ArrowLeft01Icon}
              size={14}
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <span>Kembali ke artikel</span>
          </Link>
        </div>

        {isLoading && (
          <div className="space-y-3 rounded-2xl border border-base-content/12 bg-base-200 p-6">
            <div className="skeleton h-8 w-48" />
            <div className="skeleton h-40 w-full" />
            <div className="skeleton h-12 w-full" />
          </div>
        )}

        {!isLoading && (isNotFound || errorMessage) && (
          <div
            role="alert"
            className="rounded-2xl border border-base-content/12 bg-base-200 p-8 text-center"
          >
            <h2 className="font-sans text-xl font-medium tracking-tight text-base-content">
              {isNotFound
                ? "Artikel tidak ditemukan"
                : "Pratinjau tidak dapat dimuat"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-base-content/75">
              {isNotFound
                ? previewKey
                  ? `Artikel "${previewKey}" tidak tersedia atau telah dihapus.`
                  : "Slug atau ID artikel tidak valid atau tidak disertakan."
                : errorMessage}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {errorMessage && (
                <button
                  type="button"
                  onClick={() => void mutate()}
                  className={`${GLASS_BTN_PRIMARY} h-9 min-h-9 px-4 text-xs font-medium`}
                >
                  Muat ulang
                </button>
              )}
              <Link
                href="/dashboard/posts"
                className={`${GLASS_BTN_SECONDARY} h-9 min-h-9 px-4 text-xs font-medium`}
              >
                Kembali ke artikel
              </Link>
            </div>
          </div>
        )}

        {!isLoading && !isNotFound && !errorMessage && post && (
          <motion.section
            variants={fadeUpVariants}
            initial="hidden"
            animate="visible"
            aria-labelledby="preview-post-heading"
            className="rounded-2xl border border-base-content/12 bg-base-200"
          >
            <div className="p-6 sm:p-8">
              <div className="border-b border-base-content/10 pb-5">
                <h1
                  id="preview-post-heading"
                  className="font-headline text-2xl leading-[1.12] font-normal tracking-tight text-base-content sm:text-3xl"
                >
                  Pratinjau artikel
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-base-content/70">
                  Mode pratinjau baca saja untuk meninjau sampul, naskah,
                  metadata SEO, dan status publikasi artikel.
                </p>
              </div>

              <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-stretch xl:grid-cols-[minmax(0,1fr)_24rem]">
                <div className="flex min-w-0 flex-col gap-6">
                  {/* Cover Image */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-base-content/80">
                      Gambar sampul artikel
                    </span>
                    {post.header_image ? (
                      <div className="aspect-video w-full overflow-hidden rounded-xl border border-base-content/12 bg-base-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={post.header_image}
                          alt={`Sampul ${post.title}`}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-video w-full items-center justify-center rounded-xl border border-dashed border-base-content/15 bg-base-100/70 text-xs text-base-content/55">
                        Tidak ada gambar sampul
                      </div>
                    )}
                  </div>

                  {/* Title */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-base-content/80">
                      Judul artikel
                    </span>
                    <div className="rounded-xl border border-base-content/12 bg-base-100 px-4 py-3 text-base font-medium text-base-content">
                      {post.title}
                    </div>
                  </div>

                  {/* Subtitle */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-xs font-medium text-base-content/80">
                      Subjudul
                    </span>
                    <div className="rounded-xl border border-base-content/12 bg-base-100 px-3.5 py-2.5 text-sm text-base-content/85">
                      {post.subtitle?.trim() || (
                        <span className="text-base-content/45">
                          Tidak ada subjudul
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Content */}
                  <div className="flex flex-1 flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-base-content/60">
                      <span className="font-medium text-base-content/80">
                        Konten artikel
                      </span>
                      <span className="font-mono tabular-nums">
                        {plainContentLength} karakter teks
                      </span>
                    </div>
                    <div className="flex-1 rounded-xl border border-base-content/12 bg-base-100 p-5">
                      <RichContentRenderer content={post.content} />
                    </div>
                  </div>
                </div>

                <aside className="min-w-0 space-y-4">
                  <PreviewSidebarCard title="Status publikasi">
                    <div className="grid grid-cols-3 gap-2">
                      {POST_STATUS_OPTIONS.map((option) => {
                        const isSelected = activeStatus === option.value;
                        return (
                          <div
                            key={option.value}
                            aria-current={isSelected ? "true" : undefined}
                            className={`flex flex-col items-start rounded-xl border px-2.5 py-2.5 ${
                              isSelected
                                ? option.activeCardClass
                                : "border-base-content/10 bg-base-200/70 opacity-60"
                            }`}
                          >
                            <div
                              className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
                                isSelected
                                  ? option.activeIconClass
                                  : `border-base-content/10 bg-base-100 ${option.idleIconClass}`
                              }`}
                            >
                              <HugeiconsIcon
                                icon={option.icon}
                                size={15}
                                strokeWidth={1.8}
                                aria-hidden="true"
                              />
                            </div>
                            <span
                              className={`mt-2 text-xs font-medium ${
                                isSelected
                                  ? option.activeLabelClass
                                  : "text-base-content/75"
                              }`}
                            >
                              {option.label}
                            </span>
                            <span className="mt-0.5 text-[10px] leading-tight text-base-content/60">
                              {option.desc}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {(activeStatus === "scheduled" || post.published_at) && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-base-content/10 bg-base-200 px-3 py-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-base-content/65">
                          <HugeiconsIcon
                            icon={CalendarClockIcon}
                            size={14}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
                          <span>Waktu publikasi</span>
                        </span>
                        <span className="font-mono text-[11px] font-medium text-base-content tabular-nums">
                          {post.published_at
                            ? formatIndonesianDateTime(post.published_at)
                            : "—"}
                        </span>
                      </div>
                    )}
                  </PreviewSidebarCard>

                  <PreviewSidebarCard title="Kategori">
                    <div className="rounded-lg border border-base-content/10 bg-base-200 px-3 py-2 text-sm text-base-content">
                      {post.category?.trim() || (
                        <span className="text-xs text-base-content/50">
                          Tidak ada kategori
                        </span>
                      )}
                    </div>
                  </PreviewSidebarCard>

                  <PreviewSidebarCard title="Tag">
                    {post.tags && post.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {post.tags.map((tag) => (
                          <span
                            key={tag}
                            className="badge badge-sm h-6 border-base-content/12 bg-base-200 font-normal text-base-content/80"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-base-content/50">
                        Tidak ada tag
                      </p>
                    )}
                  </PreviewSidebarCard>

                  <PreviewSidebarCard title="Pengaturan SEO">
                    <div className="space-y-2.5 text-xs">
                      <div>
                        <p className="font-medium text-base-content/70">
                          Judul SEO
                        </p>
                        <p className="mt-1 rounded-lg border border-base-content/10 bg-base-200 px-3 py-2 text-base-content">
                          {post.meta_title?.trim() || "—"}
                        </p>
                      </div>
                      <div>
                        <p className="font-medium text-base-content/70">
                          Deskripsi SEO
                        </p>
                        <p className="mt-1 rounded-lg border border-base-content/10 bg-base-200 px-3 py-2 leading-relaxed text-base-content">
                          {post.meta_description?.trim() || "—"}
                        </p>
                      </div>
                    </div>
                  </PreviewSidebarCard>

                  <PreviewSidebarCard title="Statistik">
                    <dl className="grid grid-cols-2 gap-3">
                      <div className="rounded-lg border border-base-content/10 bg-base-200 px-3 py-2">
                        <dt className="text-[11px] text-base-content/60">
                          Kata
                        </dt>
                        <dd className="mt-0.5 font-mono text-sm font-medium text-base-content tabular-nums">
                          {wordCount}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-base-content/10 bg-base-200 px-3 py-2">
                        <dt className="text-[11px] text-base-content/60">
                          Estimasi baca
                        </dt>
                        <dd className="mt-0.5 font-mono text-sm font-medium text-base-content tabular-nums">
                          {readingMinutes} mnt
                        </dd>
                      </div>
                      <div className="rounded-lg border border-base-content/10 bg-base-200 px-3 py-2">
                        <dt className="text-[11px] text-base-content/60">
                          Karakter
                        </dt>
                        <dd className="mt-0.5 font-mono text-sm font-medium text-base-content tabular-nums">
                          {plainContentLength}
                        </dd>
                      </div>
                      <div className="rounded-lg border border-base-content/10 bg-base-200 px-3 py-2">
                        <dt className="text-[11px] text-base-content/60">
                          Dilihat
                        </dt>
                        <dd className="mt-0.5 font-mono text-sm font-medium text-base-content tabular-nums">
                          {(post.views_count ?? 0).toLocaleString("id-ID")}
                        </dd>
                      </div>
                    </dl>
                    <div className="flex items-center justify-between gap-2 border-t border-base-content/10 pt-3 text-[11px] text-base-content/60">
                      <span>Status saat ini</span>
                      <span className="font-medium text-base-content">
                        {statusLabel}
                      </span>
                    </div>
                  </PreviewSidebarCard>
                </aside>
              </div>
            </div>
          </motion.section>
        )}
      </div>
    </MotionConfig>
  );
}

export default function DashboardPostPreviewPage() {
  return (
    <AuthGuard>
      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="skeleton h-10 w-44 rounded-xl" />
            <div className="skeleton h-64 w-full rounded-2xl" />
          </div>
        }
      >
        <DashboardPostPreviewContent />
      </Suspense>
    </AuthGuard>
  );
}
