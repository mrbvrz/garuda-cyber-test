"use client";

import {
  CloudUploadIcon,
  Delete02Icon,
  Image01Icon,
  ImageUpload01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useId, useRef, useState } from "react";
import FieldErrorMessage from "@/components/FieldErrorMessage";
import HeaderImageCropModal from "@/components/HeaderImageCropModal";
import { uploadImage } from "@/lib/api";
import { TABLE_BTN_DANGER, TABLE_BTN_SECONDARY } from "@/lib/ui";

interface HeaderImageDropzoneProps {
  id?: string;
  postId?: string;
  value: string | null;
  onChange: (nextValue: string | null) => void;
  disabled?: boolean;
  error?: string;
  describedBy?: string;
}

const ACCEPTED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

const MAX_RAW_FILE_BYTES = 5 * 1024 * 1024;

export default function HeaderImageDropzone({
  id,
  postId,
  value,
  onChange,
  disabled = false,
  error,
  describedBy,
}: HeaderImageDropzoneProps) {
  const generatedId = useId();
  const inputId = id ?? `header-image-input-${generatedId}`;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [cropDraft, setCropDraft] = useState<{
    url: string;
    fileName: string;
  } | null>(null);

  const effectiveError = error || localError || "";

  useEffect(() => {
    return () => {
      if (cropDraft) URL.revokeObjectURL(cropDraft.url);
    };
  }, [cropDraft]);

  const closeCropModal = () => {
    setCropDraft(null);
  };

  const handleConfirmCrop = async (blob: Blob) => {
    setIsProcessing(true);
    setLocalError(null);
    try {
      const url = await uploadImage(
        new File([blob], "sampul.webp", { type: "image/webp" }),
        { type: "artikel", postId },
      );
      onChange(url);
      setCropDraft(null);
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : "Gagal mengunggah berkas gambar sampul.",
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const processSelectedFile = (file: File) => {
    setLocalError(null);

    if (!ACCEPTED_MIME_TYPES.has(file.type)) {
      setLocalError(
        "Format file tidak didukung. Gunakan gambar PNG, JPG, atau WebP.",
      );
      return;
    }

    if (file.size > MAX_RAW_FILE_BYTES) {
      setLocalError(
        "Ukuran file mentah maksimal 5 MB. Pilih file gambar yang lebih kecil.",
      );
      return;
    }

    setCropDraft({ url: URL.createObjectURL(file), fileName: file.name });
  };

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
    event.target.value = "";
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);

    if (disabled || isProcessing) return;
    const file = event.dataTransfer.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const handleTriggerFilePicker = () => {
    if (disabled || isProcessing) return;
    fileInputRef.current?.click();
  };

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={disabled || isProcessing}
        onChange={handleFileInputChange}
        aria-describedby={describedBy}
        className="sr-only"
      />

      {value ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`relative aspect-video w-full overflow-hidden rounded-xl border bg-base-300 transition-colors duration-150 ${
            isDragging
              ? "border-primary ring-2 ring-primary/30"
              : effectiveError
                ? "border-error"
                : "border-base-content/15"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt="Pratinjau gambar sampul artikel"
            className="h-full w-full object-cover"
          />

          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-2 bg-linear-to-t from-black/75 via-black/45 to-transparent px-3.5 py-3">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-black/45 px-2.5 py-1 font-mono text-[11px] text-white backdrop-blur-xs">
              <HugeiconsIcon
                icon={Image01Icon}
                size={13}
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <span>Sampul artikel aktif (16:9)</span>
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={disabled || isProcessing}
                onClick={handleTriggerFilePicker}
                className={`${TABLE_BTN_SECONDARY} bg-base-200/95 text-base-content`}
              >
                <HugeiconsIcon
                  icon={ImageUpload01Icon}
                  size={14}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span>{isProcessing ? "Mengunggah..." : "Ganti gambar"}</span>
              </button>
              <button
                type="button"
                disabled={disabled || isProcessing}
                onClick={() => {
                  setLocalError(null);
                  onChange(null);
                }}
                className={`${TABLE_BTN_DANGER} bg-error/90 text-error-content`}
              >
                <HugeiconsIcon
                  icon={Delete02Icon}
                  size={14}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span>Hapus sampul</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-disabled={disabled}
          onClick={handleTriggerFilePicker}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleTriggerFilePicker();
            }
          }}
          onDragEnter={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed px-4 py-7 text-center transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            disabled
              ? "cursor-not-allowed border-base-content/10 bg-base-300/40 opacity-60"
              : isDragging
                ? "border-primary bg-primary/8"
                : effectiveError
                  ? "border-error bg-error/5"
                  : "border-base-content/20 bg-base-100 hover:border-primary/60 hover:bg-base-300/35"
          }`}
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-base-content/12 bg-base-200 text-primary">
            {isProcessing ? (
              <span
                className="loading loading-spinner loading-sm"
                aria-hidden="true"
              />
            ) : (
              <HugeiconsIcon
                icon={CloudUploadIcon}
                size={20}
                strokeWidth={1.6}
                aria-hidden="true"
              />
            )}
          </div>

          <div className="space-y-1">
            <p className="text-sm font-medium text-base-content">
              {isProcessing
                ? "Mengunggah gambar sampul..."
                : "Seret gambar ke sini atau klik untuk memilih"}
            </p>
            <p className="text-xs text-base-content/60">
              PNG, JPG, atau WebP (maks. 5 MB) · dipotong ke rasio 16:9
            </p>
          </div>
        </div>
      )}

      <FieldErrorMessage error={effectiveError} role="alert" />

      {cropDraft && (
        <HeaderImageCropModal
          key={cropDraft.url}
          imageSrc={cropDraft.url}
          fileName={cropDraft.fileName}
          isSaving={isProcessing}
          onCancel={closeCropModal}
          onConfirm={handleConfirmCrop}
        />
      )}
    </div>
  );
}
