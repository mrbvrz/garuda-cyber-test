"use client";

import { useEffect, useRef } from "react";
import { Delete02Icon } from "@/components/hugeicons-animated";
import {
  ModalActions,
  ModalButton,
  ModalHeader,
  ModalShell,
} from "@/components/ui/ModalShell";
import type { PostItem } from "@/lib/types";

interface DeletePostModalProps {
  post: PostItem | null;
  isDeleting: boolean;
  modalId?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export default function DeletePostModal({
  post,
  isDeleting,
  modalId = "delete-post-modal",
  onCancel,
  onConfirm,
}: DeletePostModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = `${modalId}-title`;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (post && !dialog.open) {
      dialog.showModal();
    } else if (!post && dialog.open) {
      dialog.close();
    }
  }, [post]);

  return (
    <ModalShell
      dialogRef={dialogRef}
      id={modalId}
      labelledBy={titleId}
      preventClose={isDeleting}
      onCancel={onCancel}
      onClose={() => {
        if (post && !isDeleting) {
          onCancel();
        }
      }}
    >
      <ModalHeader
        titleId={titleId}
        tone="danger"
        icon={<Delete02Icon size={18} aria-hidden="true" />}
        title="Hapus artikel ini?"
        description={
          <>
            Artikel{" "}
            <span className="font-medium text-base-content">
              {post?.title ?? ""}
            </span>{" "}
            akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.
          </>
        }
      />

      <ModalActions>
        <ModalButton disabled={isDeleting} onClick={onCancel}>
          Batal
        </ModalButton>
        <ModalButton
          variant="danger"
          loading={isDeleting}
          disabled={isDeleting}
          onClick={onConfirm}
          icon={<Delete02Icon size={14} aria-hidden="true" />}
        >
          {isDeleting ? "Menghapus..." : "Ya, hapus artikel"}
        </ModalButton>
      </ModalActions>
    </ModalShell>
  );
}
