"use client";

import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MotionConfig } from "framer-motion";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import AuthGuard from "@/components/AuthGuard";
import DeletePostModal from "@/components/DeletePostModal";
import PostForm from "@/components/PostForm";
import { ApiError, createPost, deletePost, updatePost } from "@/lib/api";
import { notifyApiError, notifyApiSuccess } from "@/lib/notify";
import { revalidatePostsAndStats, usePostForEdit } from "@/lib/swr";
import type { PostItem, PostPayload } from "@/lib/types";
import { GLASS_BTN_PRIMARY, GLASS_BTN_SECONDARY } from "@/lib/ui";

const FORBIDDEN_MESSAGE =
  "Anda tidak memiliki izin untuk mengedit artikel milik penulis lain.";

function DashboardPostEditorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawKey = searchParams.get("slug") ?? searchParams.get("id") ?? "";
  const editKey = /^[A-Za-z0-9_-]+$/.test(rawKey) ? rawKey : "";
  const isEdit = editKey.length > 0;

  const [forcedForbidden, setForcedForbidden] = useState<string | null>(null);
  const [forcedNotFound, setForcedNotFound] = useState(false);
  const [deletingPost, setDeletingPost] = useState<PostItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const {
    data,
    error,
    isLoading: isSWRLoading,
    isValidating,
    mutate,
  } = usePostForEdit(editKey, isEdit && !forcedNotFound);

  const isNotFound =
    isEdit &&
    (forcedNotFound || (error instanceof ApiError && error.status === 404));
  const post = isEdit && !isNotFound ? (data?.data ?? null) : null;
  const isLoadingPost =
    isEdit &&
    !forcedNotFound &&
    (isSWRLoading || (!data && !error && isValidating));

  const forbiddenMessage = !isEdit
    ? null
    : (forcedForbidden ??
      (error instanceof ApiError && error.status === 403
        ? error.body
        : post !== null && !post.is_owner
          ? FORBIDDEN_MESSAGE
          : null));

  const errorMessage =
    !isEdit || isNotFound || forbiddenMessage
      ? null
      : error
        ? error instanceof ApiError
          ? error.body
          : "Gagal memuat artikel yang akan disunting."
        : null;

  const canRenderForm =
    !isEdit ||
    (!isLoadingPost &&
      !isNotFound &&
      !forbiddenMessage &&
      !errorMessage &&
      post !== null &&
      post.is_owner);

  const handleRetry = () => {
    setForcedForbidden(null);
    setForcedNotFound(false);
    void mutate();
  };

  const handleSubmit = async (payload: PostPayload) => {
    if (isEdit) {
      if (!post || !post.is_owner) {
        setForcedForbidden(FORBIDDEN_MESSAGE);
        return;
      }
      const response = await updatePost(post.id, payload);
      notifyApiSuccess(response, {
        header: "Artikel Diperbarui",
        body: `Artikel "${response.data.title}" berhasil diperbarui.`,
      });
    } else {
      const response = await createPost(payload);
      const statusText =
        response.data.status === "draft"
          ? "disimpan sebagai draf"
          : response.data.status === "scheduled"
            ? "dijadwalkan"
            : "diterbitkan";
      notifyApiSuccess(response, {
        header: "Artikel Tersimpan",
        body: `Artikel "${response.data.title}" berhasil ${statusText}.`,
      });
    }

    await revalidatePostsAndStats();
    router.push("/dashboard/posts");
  };

  const handleConfirmDelete = async () => {
    if (!deletingPost) return;
    setIsDeleting(true);
    try {
      const response = await deletePost(deletingPost.id);
      notifyApiSuccess(response, {
        header: "Artikel Dihapus",
        body: `Artikel "${deletingPost.title}" berhasil dihapus.`,
      });
      setDeletingPost(null);
      await revalidatePostsAndStats();
      router.push("/dashboard/posts");
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setDeletingPost(null);
        setForcedForbidden(err.body);
      } else if (err instanceof ApiError && err.status === 404) {
        setDeletingPost(null);
        setForcedNotFound(true);
        void mutate(undefined, { revalidate: false });
      } else {
        notifyApiError(err, {
          header: "Gagal Menghapus Artikel",
          body: "Terjadi kesalahan saat menghapus artikel.",
        });
      }
    } finally {
      setIsDeleting(false);
    }
  };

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

        {isLoadingPost && (
          <div className="space-y-3 rounded-2xl border border-base-content/12 bg-base-200 p-6">
            <div className="skeleton h-8 w-48" />
            <div className="skeleton h-40 w-full" />
            <div className="skeleton h-12 w-full" />
          </div>
        )}

        {!isLoadingPost && (isNotFound || forbiddenMessage || errorMessage) && (
          <div
            role="alert"
            className="rounded-2xl border border-base-content/12 bg-base-200 p-8 text-center"
          >
            <h2 className="font-sans text-xl font-medium tracking-tight text-base-content">
              {isNotFound
                ? "Artikel tidak ditemukan"
                : forbiddenMessage
                  ? "Akses ditolak"
                  : "Artikel tidak dapat dimuat"}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-base-content/75">
              {isNotFound
                ? `Artikel "${editKey}" tidak tersedia atau telah dihapus.`
                : (forbiddenMessage ?? errorMessage)}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {errorMessage && (
                <button
                  type="button"
                  onClick={handleRetry}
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

        {canRenderForm && (
          <PostForm
            key={isEdit ? (post?.id ?? "edit") : "create"}
            mode={isEdit ? "edit" : "create"}
            postId={post?.id}
            initialTitle={post?.title}
            initialSubtitle={post?.subtitle ?? ""}
            initialContent={post?.content}
            initialHeaderImage={post?.header_image ?? null}
            initialCategory={post?.category ?? ""}
            initialTags={post?.tags ?? []}
            initialMetaTitle={post?.meta_title ?? ""}
            initialMetaDescription={post?.meta_description ?? ""}
            initialViewsCount={post?.views_count ?? 0}
            initialStatus={post ? (post.raw_status ?? post.status) : undefined}
            initialPublishedAt={post?.published_at ?? null}
            cancelHref="/dashboard/posts"
            onSubmitPayload={handleSubmit}
            onForbidden={(message) => setForcedForbidden(message)}
            onNotFound={() => {
              setForcedNotFound(true);
              void mutate(undefined, { revalidate: false });
            }}
            isDeleting={isDeleting}
            onDeleteClick={
              isEdit && post ? () => setDeletingPost(post) : undefined
            }
          />
        )}

        <DeletePostModal
          post={deletingPost}
          isDeleting={isDeleting}
          modalId="delete-editor-post-modal"
          onCancel={() => {
            if (!isDeleting) setDeletingPost(null);
          }}
          onConfirm={handleConfirmDelete}
        />
      </div>
    </MotionConfig>
  );
}

export default function DashboardPostEditorPage() {
  return (
    <AuthGuard>
      <Suspense
        fallback={
          <div className="space-y-3 rounded-2xl border border-base-content/12 bg-base-200 p-6">
            <div className="skeleton h-8 w-48" />
            <div className="skeleton h-40 w-full" />
          </div>
        }
      >
        <DashboardPostEditorContent />
      </Suspense>
    </AuthGuard>
  );
}
