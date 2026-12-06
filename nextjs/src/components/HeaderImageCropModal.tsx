"use client";

import { CropIcon, ZoomInIcon, ZoomOutIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  Cancel01Icon,
  CheckmarkCircle02Icon,
  RefreshIcon,
} from "@/components/hugeicons-animated";
import { Button } from "@/components/ui";
import { GLASS_BTN_SECONDARY } from "@/lib/ui";

const STAGE_HEIGHT = 208;
const CROP_W = 288;
const CROP_H = 162;
const EXPORT_W = 1600;
const EXPORT_H = 900;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

interface HeaderImageCropModalProps {
  imageSrc: string;
  fileName?: string;
  isSaving?: boolean;
  onCancel: () => void;
  onConfirm: (cropped: Blob) => Promise<void> | void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function drawCroppedToCanvas(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  targetW: number,
  targetH: number,
  offsetX: number,
  offsetY: number,
  totalScale: number,
) {
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const outScale = targetW / CROP_W;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.save();
  ctx.translate(targetW / 2 + offsetX * outScale, targetH / 2 + offsetY * outScale);
  ctx.scale(totalScale * outScale, totalScale * outScale);
  ctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  ctx.restore();
}

/** Dialog pemotongan gambar sampul 16:9 (geser dan zoom sebelum diunggah). */
export default function HeaderImageCropModal({
  imageSrc,
  fileName,
  isSaving = false,
  onCancel,
  onConfirm,
}: HeaderImageCropModalProps) {
  const titleId = useId();
  const zoomSliderId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const [naturalSize, setNaturalSize] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const getScaleAndLimits = useCallback(
    (dims: { width: number; height: number } | null, nextZoom: number) => {
      if (!dims || dims.width === 0 || dims.height === 0) {
        return { totalScale: 1, maxX: 0, maxY: 0 };
      }
      const baseScale = Math.max(CROP_W / dims.width, CROP_H / dims.height);
      const totalScale = baseScale * nextZoom;
      const maxX = Math.max(0, (dims.width * totalScale - CROP_W) / 2);
      const maxY = Math.max(0, (dims.height * totalScale - CROP_H) / 2);
      return { totalScale, maxX, maxY };
    },
    [],
  );

  const { totalScale, maxX, maxY } = getScaleAndLimits(naturalSize, zoom);
  const clampedOffsetX = clamp(offset.x, -maxX, maxX);
  const clampedOffsetY = clamp(offset.y, -maxY, maxY);

  const handleZoomChange = (nextRawZoom: number) => {
    const nextZoom = clamp(Number(nextRawZoom.toFixed(2)), MIN_ZOOM, MAX_ZOOM);
    const nextLimits = getScaleAndLimits(naturalSize, nextZoom);
    setZoom(nextZoom);
    setOffset((prev) => ({
      x: clamp(prev.x, -nextLimits.maxX, nextLimits.maxX),
      y: clamp(prev.y, -nextLimits.maxY, nextLimits.maxY),
    }));
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize || isSaving) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: clampedOffsetX,
      originY: clampedOffsetY,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setOffset({
      x: clamp(drag.originX + (event.clientX - drag.startX), -maxX, maxX),
      y: clamp(drag.originY + (event.clientY - drag.startY), -maxY, maxY),
    });
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragStateRef.current = null;
    setIsDragging(false);
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (!naturalSize || isSaving) return;
    event.preventDefault();
    handleZoomChange(zoom - event.deltaY * 0.002);
  };

  const handleConfirmCrop = async () => {
    const img = imageRef.current;
    if (!img || !naturalSize || isSaving) return;
    const outputCanvas = document.createElement("canvas");
    drawCroppedToCanvas(
      outputCanvas,
      img,
      EXPORT_W,
      EXPORT_H,
      clampedOffsetX,
      clampedOffsetY,
      totalScale,
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      outputCanvas.toBlob(resolve, "image/webp", 0.85),
    );
    if (blob) await onConfirm(blob);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (!isSaving) onCancel();
      }}
      className="modal modal-middle"
    >
      <div className="modal-box w-11/12 max-w-lg rounded-2xl border border-base-content/12 bg-base-200 p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-primary">
              <HugeiconsIcon
                icon={CropIcon}
                size={13}
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <span>Rasio 16:9 · 1600 × 900 px</span>
            </div>
            <h2
              id={titleId}
              className="mt-1 font-sans text-lg font-medium tracking-tight text-base-content"
            >
              Sesuaikan Gambar Sampul
            </h2>
            <p className="mt-0.5 truncate text-xs text-base-content/60">
              {fileName
                ? `Seret untuk mengatur posisi dan zoom pada "${fileName}".`
                : "Seret gambar untuk mengatur bingkai 16:9 sebelum disimpan."}
            </p>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            aria-label="Tutup jendela potong sampul"
            className="btn btn-ghost btn-sm btn-square h-8 w-8 rounded-xl text-base-content/60 hover:bg-base-300 hover:text-base-content"
          >
            <Cancel01Icon size={16} aria-hidden="true" />
          </button>
        </div>

        <div
          data-header-crop-stage="true"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          style={{ height: `${STAGE_HEIGHT}px` }}
          className={`relative mt-4 w-full touch-none overflow-hidden rounded-2xl border border-base-content/15 bg-neutral select-none ${
            isDragging ? "cursor-grabbing" : "cursor-grab"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imageRef}
            src={imageSrc}
            alt="Pratinjau gambar sampul yang akan dipotong"
            draggable={false}
            onLoad={(event) => {
              const el = event.currentTarget;
              setNaturalSize({
                width: el.naturalWidth,
                height: el.naturalHeight,
              });
            }}
            style={
              naturalSize
                ? {
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    width: `${naturalSize.width}px`,
                    height: `${naturalSize.height}px`,
                    maxWidth: "none",
                    maxHeight: "none",
                    marginLeft: `${-naturalSize.width / 2}px`,
                    marginTop: `${-naturalSize.height / 2}px`,
                    transform: `translate3d(${clampedOffsetX}px, ${clampedOffsetY}px, 0) scale(${totalScale})`,
                    transformOrigin: "center center",
                  }
                : { opacity: 0 }
            }
            className="pointer-events-none"
          />

          <div
            aria-hidden="true"
            data-header-crop-window="true"
            style={{ width: `${CROP_W}px`, height: `${CROP_H}px` }}
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-lg border-2 border-white/90 shadow-[0_0_0_9999px_rgba(17,16,14,0.62)]"
          >
            <div
              className={`absolute inset-0 transition-opacity duration-150 ${
                isDragging ? "opacity-80" : "opacity-30"
              }`}
            >
              <span className="absolute inset-y-0 left-1/3 w-px bg-white/35" />
              <span className="absolute inset-y-0 left-2/3 w-px bg-white/35" />
              <span className="absolute inset-x-0 top-1/3 h-px bg-white/35" />
              <span className="absolute inset-x-0 top-2/3 h-px bg-white/35" />
            </div>

            <span className="absolute -top-0.5 -left-0.5 h-3.5 w-3.5 rounded-tl-lg border-t-2 border-l-2 border-primary" />
            <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-tr-lg border-t-2 border-r-2 border-primary" />
            <span className="absolute -bottom-0.5 -left-0.5 h-3.5 w-3.5 rounded-bl-lg border-b-2 border-l-2 border-primary" />
            <span className="absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-br-lg border-r-2 border-b-2 border-primary" />
          </div>
        </div>

        <div className="mt-4 space-y-3 rounded-2xl border border-base-content/10 bg-base-100/80 p-3.5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={!naturalSize || zoom <= MIN_ZOOM || isSaving}
              onClick={() => handleZoomChange(zoom - 0.15)}
              aria-label="Perkecil gambar"
              className="btn btn-ghost btn-xs btn-square h-7 w-7 rounded-lg text-base-content/70 disabled:opacity-35"
            >
              <HugeiconsIcon
                icon={ZoomOutIcon}
                size={15}
                strokeWidth={1.7}
                aria-hidden="true"
              />
            </button>

            <label htmlFor={zoomSliderId} className="sr-only">
              Tingkat perbesaran gambar
            </label>
            <input
              id={zoomSliderId}
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              disabled={!naturalSize || isSaving}
              onChange={(event) => handleZoomChange(Number(event.target.value))}
              className="range range-primary range-xs flex-1"
            />

            <button
              type="button"
              disabled={!naturalSize || zoom >= MAX_ZOOM || isSaving}
              onClick={() => handleZoomChange(zoom + 0.15)}
              aria-label="Perbesar gambar"
              className="btn btn-ghost btn-xs btn-square h-7 w-7 rounded-lg text-base-content/70 disabled:opacity-35"
            >
              <HugeiconsIcon
                icon={ZoomInIcon}
                size={15}
                strokeWidth={1.7}
                aria-hidden="true"
              />
            </button>

            <span className="w-11 text-right font-mono text-xs font-medium text-base-content/75 tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-base-content/10 pt-3">
            <p className="text-[11px] text-base-content/60">
              Seret gambar untuk menggeser, gunakan penggeser untuk zoom.
            </p>
            <button
              type="button"
              disabled={!naturalSize || isSaving}
              onClick={() => {
                setZoom(MIN_ZOOM);
                setOffset({ x: 0, y: 0 });
              }}
              className={`${GLASS_BTN_SECONDARY} btn-xs h-8 min-h-8 shrink-0 gap-1.5 px-2.5 text-xs font-medium`}
            >
              <RefreshIcon size={14} aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className={`${GLASS_BTN_SECONDARY} btn-sm h-9 min-h-9 px-4 text-xs font-medium`}
          >
            <span>Batal</span>
          </button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={isSaving}
            disabled={!naturalSize || isSaving}
            onClick={() => void handleConfirmCrop()}
            leftIcon={
              !isSaving ? (
                <CheckmarkCircle02Icon size={15} aria-hidden="true" />
              ) : undefined
            }
          >
            <span>Terapkan &amp; unggah</span>
          </Button>
        </div>
      </div>

      <div className="modal-backdrop">
        <button
          type="button"
          onClick={() => {
            if (!isSaving) onCancel();
          }}
        >
          Tutup
        </button>
      </div>
    </dialog>
  );
}
