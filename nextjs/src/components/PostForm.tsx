"use client";

import {
  ArrowLeft01Icon,
  CheckmarkCircle02Icon,
  FloppyDiskIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Delete02Icon } from "@/components/hugeicons-animated";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import FieldErrorMessage from "@/components/FieldErrorMessage";
import HeaderImageDropzone from "@/components/HeaderImageDropzone";
import PostScheduleFields from "@/components/PostScheduleFields";
import RichTextEditor, {
  type RichTextEditorHandle,
} from "@/components/RichTextEditor";
import { Button, InputField } from "@/components/ui";
import { ApiError } from "@/lib/api";
import {
  estimateReadingMinutes,
  fromDateTimeLocalValue,
  getWordCount,
  stripHtmlToText,
  toDateTimeLocalValue,
} from "@/lib/format";
import { fadeUpVariants } from "@/lib/motion";
import { notifyApiError } from "@/lib/notify";
import type { PostPayload, PostStatus } from "@/lib/types";
import { ROUNDED_TEXTAREA } from "@/lib/ui";
import {
  extractZodFieldErrors,
  postPayloadSchema,
  validatePostField,
} from "@/lib/validations";

interface PostFormProps {
  mode: "create" | "edit";
  postId?: string;
  initialTitle?: string;
  initialSubtitle?: string;
  initialContent?: string;
  initialHeaderImage?: string | null;
  initialCategory?: string;
  initialTags?: string[];
  initialMetaTitle?: string;
  initialMetaDescription?: string;
  initialViewsCount?: number;
  initialStatus?: PostStatus;
  initialPublishedAt?: string | null;
  cancelHref: string;
  onSubmitPayload: (payload: PostPayload) => Promise<void>;
  onForbidden?: (message: string) => void;
  onNotFound?: (message: string) => void;
  onDeleteClick?: () => void;
  isDeleting?: boolean;
}

type FieldKey =
  | "title"
  | "subtitle"
  | "content"
  | "header_image"
  | "category"
  | "tags"
  | "meta_title"
  | "meta_description"
  | "status"
  | "published_at";

function SidebarCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-base-content/12 bg-base-100 p-4">
      <h2 className="text-xs font-semibold tracking-tight text-base-content">
        {title}
      </h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

export default function PostForm({
  mode,
  postId: initialPostId,
  initialTitle = "",
  initialSubtitle = "",
  initialContent = "",
  initialHeaderImage = null,
  initialCategory = "",
  initialTags = [],
  initialMetaTitle = "",
  initialMetaDescription = "",
  initialViewsCount = 0,
  initialStatus = "published",
  initialPublishedAt = null,
  cancelHref,
  onSubmitPayload,
  onForbidden,
  onNotFound,
  onDeleteClick,
  isDeleting = false,
}: PostFormProps) {
  const [draftPostId] = useState<string>(
    () => initialPostId ?? crypto.randomUUID(),
  );
  const [title, setTitle] = useState(initialTitle);
  const [subtitle, setSubtitle] = useState(initialSubtitle);
  const [content, setContent] = useState(initialContent);
  const [headerImage, setHeaderImage] = useState<string | null>(
    initialHeaderImage,
  );
  const [status, setStatus] = useState<PostStatus>(initialStatus);
  const [publishedAtLocal, setPublishedAtLocal] = useState<string>(() =>
    toDateTimeLocalValue(initialPublishedAt),
  );
  const [category, setCategory] = useState(initialCategory);
  const [tagsInput, setTagsInput] = useState(initialTags.join(", "));
  const [metaTitle, setMetaTitle] = useState(initialMetaTitle);
  const [metaDescription, setMetaDescription] = useState(
    initialMetaDescription,
  );

  const [interacted, setInteracted] = useState({
    title: false,
    content: false,
  });
  const [submitErrors, setSubmitErrors] = useState<Record<string, string>>({});
  const [serverErrors, setServerErrors] = useState<Record<string, string[]>>(
    {},
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  const titleRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<RichTextEditorHandle>(null);
  const announceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (announceTimerRef.current) {
        clearTimeout(announceTimerRef.current);
      }
    };
  }, []);

  const titleClientError = interacted.title
    ? validatePostField("title", title)
    : null;
  const contentClientError = interacted.content
    ? validatePostField("content", content)
    : null;

  const titleError =
    serverErrors.title?.[0] ?? submitErrors.title ?? titleClientError ?? "";
  const subtitleError =
    serverErrors.subtitle?.[0] ?? submitErrors.subtitle ?? "";
  const contentError =
    serverErrors.content?.[0] ??
    submitErrors.content ??
    contentClientError ??
    "";
  const headerImageError =
    serverErrors.header_image?.[0] ?? submitErrors.header_image ?? "";
  const categoryError =
    serverErrors.category?.[0] ?? submitErrors.category ?? "";
  const tagsError = serverErrors.tags?.[0] ?? submitErrors.tags ?? "";
  const metaTitleError =
    serverErrors.meta_title?.[0] ?? submitErrors.meta_title ?? "";
  const metaDescriptionError =
    serverErrors.meta_description?.[0] ?? submitErrors.meta_description ?? "";
  const statusError = serverErrors.status?.[0] ?? submitErrors.status ?? "";
  const publishedAtError =
    serverErrors.published_at?.[0] ?? submitErrors.published_at ?? "";

  const scheduleAnnouncement = (label: string, message: string) => {
    if (announceTimerRef.current) {
      clearTimeout(announceTimerRef.current);
    }
    setLiveAnnouncement("");
    announceTimerRef.current = setTimeout(() => {
      setLiveAnnouncement(`${label}: ${message}`);
    }, 500);
  };

  const clearFieldErrors = (field: FieldKey) => {
    if (submitErrors[field]) {
      setSubmitErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (serverErrors[field]) {
      setServerErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleTitleChange = (value: string) => {
    setTitle(value);
    clearFieldErrors("title");
    if (interacted.title && !validatePostField("title", value)) {
      setLiveAnnouncement("");
    }
  };

  const handleContentChange = (value: string) => {
    setContent(value);
    clearFieldErrors("content");
    if (interacted.content && !validatePostField("content", value)) {
      setLiveAnnouncement("");
    }
  };

  const tags = Array.from(
    new Set(
      tagsInput
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitErrors({});
    setServerErrors({});
    setInteracted({ title: true, content: true });

    const resolvedPublishedAt =
      status === "scheduled"
        ? fromDateTimeLocalValue(publishedAtLocal)
        : status === "draft"
          ? null
          : initialPublishedAt;

    const parsed = postPayloadSchema.safeParse({
      title,
      subtitle: subtitle.trim() || null,
      content,
      header_image: headerImage,
      category: category.trim() || null,
      tags: tags.length > 0 ? tags : null,
      meta_title: metaTitle.trim() || null,
      meta_description: metaDescription.trim() || null,
      status,
      published_at: resolvedPublishedAt,
    });

    if (!parsed.success) {
      const zodErrors = extractZodFieldErrors(parsed.error);
      setSubmitErrors(zodErrors);
      if (zodErrors.title) {
        titleRef.current?.focus();
      } else if (zodErrors.content) {
        contentRef.current?.focus();
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitPayload({
        ...(mode === "create" ? { id: draftPostId } : {}),
        title: parsed.data.title,
        subtitle: parsed.data.subtitle ?? null,
        content: parsed.data.content,
        header_image: parsed.data.header_image ?? null,
        category: parsed.data.category ?? null,
        tags: parsed.data.tags ?? null,
        meta_title: parsed.data.meta_title ?? null,
        meta_description: parsed.data.meta_description ?? null,
        status: parsed.data.status,
        published_at: parsed.data.published_at ?? null,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status === 422 && error.errors) {
          setServerErrors(error.errors);
          if (error.errors.title) {
            titleRef.current?.focus();
          } else if (error.errors.content) {
            contentRef.current?.focus();
          }
        } else if (error.status === 403 && onForbidden) {
          notifyApiError(error);
          onForbidden(error.body);
        } else if (error.status === 404 && onNotFound) {
          notifyApiError(error);
          onNotFound(error.body);
        } else {
          notifyApiError(error);
        }
      } else {
        const fallback = {
          header:
            mode === "edit"
              ? "Gagal Memperbarui Artikel"
              : "Gagal Menerbitkan Artikel",
          body:
            mode === "edit"
              ? "Terjadi gangguan tak terduga saat memperbarui artikel."
              : "Terjadi gangguan tak terduga saat menerbitkan artikel.",
        };
        notifyApiError(error, fallback);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const headingId =
    mode === "edit" ? "edit-post-heading" : "create-post-heading";
  const isEdit = mode === "edit";

  const contentDescribedBy = [
    "post-content-hint",
    contentError ? "post-content-error" : null,
  ]
    .filter(Boolean)
    .join(" ");

  const plainContentLength = stripHtmlToText(content).length;
  const wordCount = getWordCount(content);
  const readingMinutes = estimateReadingMinutes(content);
  const statusLabel =
    status === "draft"
      ? "Draf"
      : status === "scheduled"
        ? "Terjadwal"
        : "Terbit";

  const submitLabel = isSubmitting
    ? isEdit
      ? "Menyimpan..."
      : status === "draft"
        ? "Menyimpan draf..."
        : status === "scheduled"
          ? "Menjadwalkan..."
          : "Menerbitkan..."
    : isEdit
      ? "Simpan perubahan"
      : status === "draft"
        ? "Simpan sebagai draf"
        : status === "scheduled"
          ? "Jadwalkan artikel"
          : "Terbitkan artikel";

  return (
    <motion.section
      variants={fadeUpVariants}
      initial="hidden"
      animate="visible"
      aria-labelledby={headingId}
      className="card rounded-2xl border border-base-content/12 bg-base-200"
    >
      <div aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      <div className="card-body p-6 md:p-8">
        <div className="pb-2">
          <h1
            id={headingId}
            className="font-headline text-2xl leading-[1.15] font-normal tracking-tight text-base-content sm:text-3xl"
          >
            {isEdit ? "Sunting artikel" : "Tulis artikel baru"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-base-content/70">
            {isEdit
              ? "Perbarui sampul, judul, naskah kaya teks, atau jadwal publikasi artikel milik Anda."
              : "Lengkapi sampul editorial, naskah kaya teks, dan jadwal terbit untuk arsip HSR Blog."}
          </p>
        </div>

        <form onSubmit={handleSubmit} aria-labelledby={headingId} noValidate className="mt-6">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-stretch xl:grid-cols-[minmax(0,1fr)_24rem]">
            <div className="flex min-w-0 flex-col gap-6">
              {/* Header Cover Image Dropzone */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="post-header-image"
                  className="text-xs font-medium text-base-content/80"
                >
                  Gambar sampul artikel (opsional)
                </label>
                <p className="text-xs text-base-content/60">
                  Unggah banner 16:9. Setelah file dipilih, sesuaikan bingkai
                  potongannya sebelum disimpan.
                </p>
                <HeaderImageDropzone
                  id="post-header-image"
                  postId={draftPostId}
                  value={headerImage}
                  disabled={isSubmitting}
                  error={headerImageError}
                  onChange={(next) => {
                    setHeaderImage(next);
                    clearFieldErrors("header_image");
                  }}
                />
              </div>

              {/* Title */}
              <InputField
                ref={titleRef}
                id="post-title"
                name="title"
                type="text"
                label="Judul artikel"
                requiredMark
                required
                minLength={3}
                enterKeyHint="next"
                disabled={isSubmitting}
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                onBlur={() => {
                  setInteracted((prev) => ({ ...prev, title: true }));
                  const err = validatePostField("title", title);
                  if (err) scheduleAnnouncement("Judul artikel", err);
                }}
                hint="Minimal 3 karakter, maksimal 255 karakter."
                hintId="post-title-hint"
                hintRight={
                  <span
                    className="shrink-0 font-mono tabular-nums"
                    aria-hidden="true"
                  >
                    {title.trim().length}/255
                  </span>
                }
                error={titleError}
                errorId="post-title-error"
                surface="base-100"
                size="lg"
                placeholder="Contoh: Membangun REST API Laravel dengan Sanctum"
              />

              {/* Subtitle */}
              <InputField
                id="post-subtitle"
                name="subtitle"
                type="text"
                label="Subjudul (opsional)"
                maxLength={255}
                enterKeyHint="next"
                disabled={isSubmitting}
                value={subtitle}
                onChange={(e) => {
                  setSubtitle(e.target.value);
                  clearFieldErrors("subtitle");
                }}
                hint="Ringkasan pendek atau dek artikel di bawah judul."
                hintRight={
                  <span
                    className="shrink-0 font-mono tabular-nums"
                    aria-hidden="true"
                  >
                    {subtitle.trim().length}/255
                  </span>
                }
                error={subtitleError}
                surface="base-100"
                size="md"
                placeholder="Contoh: Panduan arsitektur autentikasi dan validasi kontrak API"
              />

              {/* Rich Text Content Editor */}
              <div className="flex flex-1 flex-col gap-1.5">
                <label
                  htmlFor="post-content"
                  className="text-xs font-medium text-base-content/80"
                >
                  Konten artikel{" "}
                  <span aria-hidden="true" className="text-error">
                    *
                  </span>
                </label>
                <div className="flex items-center justify-between gap-2 text-xs text-base-content/60">
                  <span id="post-content-hint">
                    Minimal 10 karakter teks. Gunakan toolbar untuk heading,
                    gambar, daftar, kutipan, atau kode.
                  </span>
                  <span
                    className="shrink-0 font-mono tabular-nums"
                    aria-hidden="true"
                  >
                    {plainContentLength} karakter teks
                  </span>
                </div>
                <RichTextEditor
                  ref={contentRef}
                  id="post-content"
                  postId={draftPostId}
                  value={content}
                  disabled={isSubmitting}
                  error={contentError}
                  describedBy={contentDescribedBy}
                  onChange={handleContentChange}
                  onBlur={() => {
                    setInteracted((prev) => ({ ...prev, content: true }));
                    const err = validatePostField("content", content);
                    if (err) scheduleAnnouncement("Konten artikel", err);
                  }}
                />
                <FieldErrorMessage id="post-content-error" error={contentError} />
              </div>
            </div>

            <aside className="min-w-0 space-y-4">
              <SidebarCard title="Status publikasi">
                <PostScheduleFields
                  status={status}
                  publishedAtLocal={publishedAtLocal}
                  disabled={isSubmitting}
                  statusError={statusError}
                  publishedAtError={publishedAtError}
                  onStatusChange={(nextStatus) => {
                    setStatus(nextStatus);
                    clearFieldErrors("status");
                  }}
                  onPublishedAtChange={(nextLocal) => {
                    setPublishedAtLocal(nextLocal);
                    clearFieldErrors("published_at");
                  }}
                />
              </SidebarCard>

              <SidebarCard title="Kategori">
                <InputField
                  id="post-category"
                  name="category"
                  type="text"
                  disabled={isSubmitting}
                  value={category}
                  maxLength={100}
                  size="md"
                  surface="base-200"
                  placeholder="Contoh: Teknologi"
                  onChange={(e) => {
                    setCategory(e.target.value);
                    clearFieldErrors("category");
                  }}
                  error={categoryError}
                  hint="Satu kategori utama untuk artikel ini."
                />
              </SidebarCard>

              <SidebarCard title="Tag">
                <InputField
                  id="post-tags"
                  name="tags"
                  type="text"
                  disabled={isSubmitting}
                  value={tagsInput}
                  size="md"
                  surface="base-200"
                  placeholder="laravel, api, keamanan"
                  onChange={(e) => {
                    setTagsInput(e.target.value);
                    clearFieldErrors("tags");
                  }}
                  error={tagsError}
                  hint="Pisahkan antar tag dengan koma, maksimal 10 tag."
                />
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="badge badge-sm h-6 border-base-content/12 bg-base-200 font-normal text-base-content/75"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </SidebarCard>

              <SidebarCard title="Pengaturan SEO">
                <InputField
                  id="post-meta-title"
                  name="meta_title"
                  type="text"
                  label="Judul SEO"
                  disabled={isSubmitting}
                  value={metaTitle}
                  maxLength={255}
                  size="md"
                  surface="base-200"
                  placeholder="Judul untuk mesin pencari"
                  onChange={(e) => {
                    setMetaTitle(e.target.value);
                    clearFieldErrors("meta_title");
                  }}
                  error={metaTitleError}
                  hintRight={
                    <span className="font-mono tabular-nums" aria-hidden="true">
                      {metaTitle.length}/255
                    </span>
                  }
                />

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="post-meta-description"
                    className="text-xs font-medium text-base-content/80"
                  >
                    Deskripsi SEO
                  </label>
                  <textarea
                    id="post-meta-description"
                    name="meta_description"
                    rows={3}
                    maxLength={320}
                    disabled={isSubmitting}
                    value={metaDescription}
                    onChange={(e) => {
                      setMetaDescription(e.target.value);
                      clearFieldErrors("meta_description");
                    }}
                    placeholder="Ringkasan singkat artikel untuk hasil pencarian."
                    className={`${ROUNDED_TEXTAREA} min-h-20 resize-y text-xs`}
                    aria-invalid={metaDescriptionError ? "true" : "false"}
                  />
                  <div className="flex items-start justify-between gap-2 text-[11px] text-base-content/60">
                    <span>Idealnya 120 sampai 160 karakter.</span>
                    <span
                      className="shrink-0 font-mono tabular-nums"
                      aria-hidden="true"
                    >
                      {metaDescription.length}/320
                    </span>
                  </div>
                  <FieldErrorMessage error={metaDescriptionError} />
                </div>
              </SidebarCard>

              <SidebarCard title="Statistik">
                <dl className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-base-content/10 bg-base-200 px-3 py-2">
                    <dt className="text-[11px] text-base-content/60">Kata</dt>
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
                    <dt className="text-[11px] text-base-content/60">Karakter</dt>
                    <dd className="mt-0.5 font-mono text-sm font-medium text-base-content tabular-nums">
                      {plainContentLength}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-base-content/10 bg-base-200 px-3 py-2">
                    <dt className="text-[11px] text-base-content/60">
                      Dilihat
                    </dt>
                    <dd className="mt-0.5 font-mono text-sm font-medium text-base-content tabular-nums">
                      {initialViewsCount.toLocaleString("id-ID")}
                    </dd>
                  </div>
                </dl>
                <div className="flex items-center justify-between gap-2 border-t border-base-content/10 pt-3 text-[11px] text-base-content/60">
                  <span>Status saat ini</span>
                  <span className="font-medium text-base-content">
                    {statusLabel}
                  </span>
                </div>
              </SidebarCard>

              {mode === "edit" && onDeleteClick && (
                <div className="rounded-xl border border-error/25 bg-error/8 p-4">
                  <h3 className="text-xs font-semibold text-error">
                    Hapus artikel
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-base-content/70">
                    Menghapus artikel bersifat permanen dan tidak dapat
                    dikembalikan.
                  </p>
                  <div className="mt-3">
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      disabled={isSubmitting || isDeleting}
                      loading={isDeleting}
                      onClick={onDeleteClick}
                      leftIcon={<Delete02Icon size={14} />}
                    >
                      Hapus artikel
                    </Button>
                  </div>
                </div>
              )}
            </aside>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-base-content/10 pt-5">
            <Button
              href={cancelHref}
              variant="secondary"
              size="sm"
              leftIcon={
                <HugeiconsIcon
                  icon={ArrowLeft01Icon}
                  size={14}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
              }
            >
              Batal
            </Button>

            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={isSubmitting}
              leftIcon={
                <HugeiconsIcon
                  icon={isEdit ? FloppyDiskIcon : CheckmarkCircle02Icon}
                  size={14}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
              }
            >
              {submitLabel}
            </Button>
          </div>
        </form>
      </div>
    </motion.section>
  );
}
