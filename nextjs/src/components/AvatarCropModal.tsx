"use client";

import {
  CropIcon,
  RotateClockwiseIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  Cancel01Icon,
  CheckmarkCircle02Icon,
  RefreshIcon,
} from "@/components/hugeicons-animated";
import { Button } from "@/components/ui";
import { GLASS_BTN_SECONDARY } from "@/lib/ui";

const STAGE_HEIGHT = 288;
const CROP_SIZE = 224;
const EXPORT_SIZE = 400;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

interface AvatarCropModalProps {
  imageSrc: string;
  fileName?: string;
  isSaving?: boolean;
  onCancel: () => void;
  onConfirm: (croppedBlob: Blob) => Promise<void> | void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function drawCroppedToCanvas(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  targetSize: number,
  offsetX: number,
  offsetY: number,
  totalScale: number,
  rotationDeg: number,
) {
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const outScale = targetSize / CROP_SIZE;
  ctx.clearRect(0, 0, targetSize, targetSize);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.save();
  ctx.translate(
    targetSize / 2 + offsetX * outScale,
    targetSize / 2 + offsetY * outScale,
  );
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.scale(totalScale * outScale, totalScale * outScale);
  ctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  ctx.restore();
}

/** Dialog pemotongan foto avatar 1:1 interaktif (geser, zoom, rotasi, dan pratinjau langsung). */
export default function AvatarCropModal({
  imageSrc,
  fileName,
  isSaving = false,
  onCancel,
  onConfirm,
}: AvatarCropModalProps) {
  const titleId = useId();
  const zoomSliderId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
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
  const [rotationDeg, setRotationDeg] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const getScaleAndLimits = useCallback(
    (
      dims: { width: number; height: number } | null,
      nextZoom: number,
      nextRotation: number,
    ) => {
      if (!dims || dims.width === 0 || dims.height === 0) {
        return { totalScale: 1, maxX: 0, maxY: 0 };
      }
      const isQuarterTurn = nextRotation % 180 !== 0;
      const effW = isQuarterTurn ? dims.height : dims.width;
      const effH = isQuarterTurn ? dims.width : dims.height;
      const baseScale = Math.max(CROP_SIZE / effW, CROP_SIZE / effH);
      const totalScale = baseScale * nextZoom;
      const maxX = Math.max(0, (effW * totalScale - CROP_SIZE) / 2);
      const maxY = Math.max(0, (effH * totalScale - CROP_SIZE) / 2);
      return { totalScale, maxX, maxY };
    },
    [],
  );

  const { totalScale, maxX, maxY } = getScaleAndLimits(
    naturalSize,
    zoom,
    rotationDeg,
  );
  const clampedOffsetX = clamp(offset.x, -maxX, maxX);
  const clampedOffsetY = clamp(offset.y, -maxY, maxY);

  // Sync live circular preview canvas with current transform
  useEffect(() => {
    const img = imageRef.current;
    const previewCanvas = previewCanvasRef.current;
    if (!img || !previewCanvas || !naturalSize) return;
    drawCroppedToCanvas(
      previewCanvas,
      img,
      96,
      clampedOffsetX,
      clampedOffsetY,
      totalScale,
      rotationDeg,
    );
  }, [naturalSize, clampedOffsetX, clampedOffsetY, totalScale, rotationDeg]);

  const handleZoomChange = (nextRawZoom: number) => {
    const nextZoom = clamp(Number(nextRawZoom.toFixed(2)), MIN_ZOOM, MAX_ZOOM);
    const nextLimits = getScaleAndLimits(naturalSize, nextZoom, rotationDeg);
    setZoom(nextZoom);
    setOffset((prev) => ({
      x: clamp(prev.x, -nextLimits.maxX, nextLimits.maxX),
      y: clamp(prev.y, -nextLimits.maxY, nextLimits.maxY),
    }));
  };

  const handleRotate = () => {
    const nextRot = (rotationDeg + 90) % 360;
    const nextLimits = getScaleAndLimits(naturalSize, zoom, nextRot);
    setRotationDeg(nextRot);
    setOffset((prev) => ({
      x: clamp(prev.x, -nextLimits.maxX, nextLimits.maxX),
      y: clamp(prev.y, -nextLimits.maxY, nextLimits.maxY),
    }));
  };

  const handleReset = () => {
    setZoom(MIN_ZOOM);
    setRotationDeg(0);
    setOffset({ x: 0, y: 0 });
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
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    setOffset({
      x: clamp(drag.originX + dx, -maxX, maxX),
      y: clamp(drag.originY + dy, -maxY, maxY),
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
    const delta = -event.deltaY * 0.002;
    handleZoomChange(zoom + delta);
  };

  const handleConfirmCrop = async () => {
    const img = imageRef.current;
    if (!img || !naturalSize || isSaving) return;
    const outputCanvas = document.createElement("canvas");
    drawCroppedToCanvas(
      outputCanvas,
      img,
      EXPORT_SIZE,
      clampedOffsetX,
      clampedOffsetY,
      totalScale,
      rotationDeg,
    );
    const blob =
      (await new Promise<Blob | null>((resolve) =>
        outputCanvas.toBlob(resolve, "image/webp", 0.9),
      )) ??
      (await new Promise<Blob | null>((resolve) =>
        outputCanvas.toBlob(resolve, "image/png"),
      ));
    if (!blob) return;
    await onConfirm(blob);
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
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-primary">
              <HugeiconsIcon
                icon={CropIcon}
                size={13}
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <span>Rasio 1:1 · 400 × 400 px</span>
            </div>
            <h2
              id={titleId}
              className="mt-1 font-sans text-lg font-medium tracking-tight text-base-content"
            >
              Sesuaikan Foto Avatar
            </h2>
            <p className="mt-0.5 truncate text-xs text-base-content/60">
              {fileName
                ? `Seret untuk mengatur posisi dan zoom pada "${fileName}".`
                : "Seret foto untuk mengatur bingkai persegi 1:1 sebelum disimpan."}
            </p>
          </div>

          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            aria-label="Tutup jendela potong avatar"
            className="btn btn-ghost btn-sm btn-square h-8 w-8 rounded-xl text-base-content/60 hover:bg-base-300 hover:text-base-content"
          >
            <Cancel01Icon size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Interactive 1:1 Crop Stage */}
        <div
          data-avatar-crop-stage="true"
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
          {/* Transformed Image */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imageRef}
            src={imageSrc}
            alt="Pratinjau foto avatar yang akan dipotong"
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
                    transform: `translate3d(${clampedOffsetX}px, ${clampedOffsetY}px, 0) scale(${totalScale}) rotate(${rotationDeg}deg)`,
                    transformOrigin: "center center",
                    opacity: 1,
                  }
                : { opacity: 0 }
            }
            className="pointer-events-none"
          />

          {/* Centered 1:1 Crop Window & Backdrop Dimming */}
          <div
            aria-hidden="true"
            data-avatar-crop-window="true"
            style={{ width: `${CROP_SIZE}px`, height: `${CROP_SIZE}px` }}
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-2xl border-2 border-white/90 shadow-[0_0_0_9999px_rgba(17,16,14,0.62)]"
          >
            {/* Squircle Avatar Safe-Zone Guide */}
            <div className="absolute inset-0 rounded-xl border border-dashed border-white/70" />

            {/* Rule-of-Thirds Subtle Guides */}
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

            {/* Crisp Corner Handles */}
            <span className="absolute -top-0.5 -left-0.5 h-3.5 w-3.5 rounded-tl-xl border-t-2 border-l-2 border-primary" />
            <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-tr-xl border-t-2 border-r-2 border-primary" />
            <span className="absolute -bottom-0.5 -left-0.5 h-3.5 w-3.5 rounded-bl-xl border-b-2 border-l-2 border-primary" />
            <span className="absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-br-xl border-r-2 border-b-2 border-primary" />
          </div>
        </div>

        {/* Zoom Slider & Transform Toolbar */}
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

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3">
            {/* Live Circular Preview + Metadata */}
            <div className="flex items-center gap-2.5">
              <canvas
                ref={previewCanvasRef}
                width={96}
                height={96}
                aria-label="Pratinjau avatar"
                className="h-10 w-10 shrink-0 rounded-xl border border-base-content/15 bg-base-300 object-cover"
              />
              <div className="text-[11px] leading-tight">
                <p className="font-medium text-base-content">
                  Pratinjau avatar
                </p>
                <p className="text-base-content/60">
                  Hasil persegi membulat dari bidang 1:1
                </p>
              </div>
            </div>

            {/* Rotate & Reset Controls */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!naturalSize || isSaving}
                onClick={handleRotate}
                className={`${GLASS_BTN_SECONDARY} btn-xs h-8 min-h-8 gap-1.5 px-2.5 text-xs font-medium`}
              >
                <HugeiconsIcon
                  icon={RotateClockwiseIcon}
                  size={14}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span>Putar 90°</span>
              </button>
              <button
                type="button"
                disabled={!naturalSize || isSaving}
                onClick={handleReset}
                className={`${GLASS_BTN_SECONDARY} btn-xs h-8 min-h-8 gap-1.5 px-2.5 text-xs font-medium`}
              >
                <RefreshIcon size={14} aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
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
            <span>Terapkan foto 1:1</span>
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
