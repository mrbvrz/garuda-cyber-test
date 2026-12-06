"use client";

import {
  CalendarClockIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Globe02Icon,
  NoteEditIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, motion } from "framer-motion";
import { useMemo } from "react";
import FieldErrorMessage from "@/components/FieldErrorMessage";
import { DateTimePicker, type DateTimePreset } from "@/components/ui";
import { toDateTimeLocalValue } from "@/lib/format";
import { FAST_TRANSITION, TAP_SCALE } from "@/lib/motion";
import type { PostStatus } from "@/lib/types";

export const POST_STATUS_OPTIONS: {
  value: PostStatus;
  label: string;
  desc: string;
  icon: typeof Globe02Icon;
  activeCardClass: string;
  activeIconClass: string;
  activeLabelClass: string;
  idleIconClass: string;
  activeIndicatorClass: string;
}[] = [
  {
    value: "published",
    label: "Terbit",
    desc: "Langsung tampil",
    icon: Globe02Icon,
    activeCardClass: "border-success/50 bg-success/10 ring-1 ring-success/25",
    activeIconClass: "border-success/40 bg-success text-success-content",
    activeLabelClass: "text-success",
    idleIconClass: "text-success/80",
    activeIndicatorClass: "bg-success/12 border-success/40",
  },
  {
    value: "draft",
    label: "Draft",
    desc: "Konsep pribadi",
    icon: NoteEditIcon,
    activeCardClass: "border-warning/50 bg-warning/10 ring-1 ring-warning/25",
    activeIconClass: "border-warning/40 bg-warning text-warning-content",
    activeLabelClass: "text-warning",
    idleIconClass: "text-warning/85",
    activeIndicatorClass: "bg-warning/12 border-warning/40",
  },
  {
    value: "scheduled",
    label: "Terjadwal",
    desc: "Sesuai jadwal",
    icon: CalendarClockIcon,
    activeCardClass: "border-info/50 bg-info/10 ring-1 ring-info/25",
    activeIconClass: "border-info/40 bg-info text-info-content",
    activeLabelClass: "text-info",
    idleIconClass: "text-info/85",
    activeIndicatorClass: "bg-info/12 border-info/40",
  },
];

export function getPresetDateTimeLocal(
  preset: "now" | "tomorrow_9am" | "plus_3_days",
): string {
  const target = new Date();
  if (preset === "tomorrow_9am") {
    target.setDate(target.getDate() + 1);
    target.setHours(9, 0, 0, 0);
  } else if (preset === "plus_3_days") {
    target.setDate(target.getDate() + 3);
    target.setHours(9, 0, 0, 0);
  }
  return toDateTimeLocalValue(target.toISOString());
}

export function isFutureLocalDateTime(localValue: string): boolean {
  if (!localValue.trim()) return false;
  const parsed = new Date(localValue);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() > Date.now() + 60_000;
}

interface PostScheduleFieldsProps {
  status: PostStatus;
  publishedAtLocal: string;
  disabled?: boolean;
  statusError?: string;
  publishedAtError?: string;
  onStatusChange: (nextStatus: PostStatus) => void;
  onPublishedAtChange: (nextLocalValue: string) => void;
}

export default function PostScheduleFields({
  status,
  publishedAtLocal,
  disabled = false,
  statusError,
  publishedAtError,
  onStatusChange,
  onPublishedAtChange,
}: PostScheduleFieldsProps) {
  const handleSelectStatus = (nextStatus: PostStatus) => {
    onStatusChange(nextStatus);
    if (
      nextStatus === "scheduled" &&
      !isFutureLocalDateTime(publishedAtLocal)
    ) {
      onPublishedAtChange(getPresetDateTimeLocal("tomorrow_9am"));
    }
  };

  const schedulePresets = useMemo<DateTimePreset[]>(
    () => [
      {
        label: "Sekarang",
        value: () => getPresetDateTimeLocal("now"),
        icon: (
          <HugeiconsIcon
            icon={Clock01Icon}
            size={12}
            strokeWidth={1.6}
            aria-hidden="true"
          />
        ),
      },
      {
        label: "Besok 09:00",
        value: () => getPresetDateTimeLocal("tomorrow_9am"),
      },
      {
        label: "+3 Hari",
        value: () => getPresetDateTimeLocal("plus_3_days"),
      },
    ],
    [],
  );

  return (
    <div className="space-y-3">
      {/* Status Publikasi Horizontal Cards (Terbit | Draft | Terjadwal) */}
      <div
        role="radiogroup"
        aria-label="Pilih status publikasi artikel"
        className="grid grid-cols-3 gap-2"
      >
        {POST_STATUS_OPTIONS.map((option) => {
          const active = status === option.value;
          return (
            <motion.button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              whileTap={disabled ? undefined : TAP_SCALE}
              transition={FAST_TRANSITION}
              onClick={() => handleSelectStatus(option.value)}
              className={`relative flex flex-col items-start rounded-xl border p-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-55 ${
                active
                  ? option.activeCardClass
                  : "border-base-content/12 bg-base-200 hover:border-base-content/25 hover:bg-base-300/45"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="post-status-active-ring"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 rounded-xl border ${option.activeIndicatorClass}`}
                />
              )}

              <div className="relative z-10 flex w-full items-center justify-between gap-1">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150 ${
                    active
                      ? option.activeIconClass
                      : `border-base-content/12 bg-base-100 ${option.idleIconClass}`
                  }`}
                >
                  <HugeiconsIcon
                    icon={option.icon}
                    size={14}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                </span>

                <AnimatePresence initial={false}>
                  {active && (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.6 }}
                      transition={FAST_TRANSITION}
                      className={option.activeLabelClass}
                    >
                      <HugeiconsIcon
                        icon={CheckmarkCircle02Icon}
                        size={14}
                        strokeWidth={2.2}
                        aria-hidden="true"
                      />
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>

              <span
                className={`relative z-10 mt-2 text-xs font-semibold ${
                  active ? option.activeLabelClass : "text-base-content"
                }`}
              >
                {option.label}
              </span>
              <span className="relative z-10 mt-0.5 text-[10px] leading-tight text-base-content/65">
                {option.desc}
              </span>
            </motion.button>
          );
        })}
      </div>

      <FieldErrorMessage error={statusError} />

      {/* Tanggal & Waktu Publikasi hanya aktif & muncul dengan animasi saat Terjadwal */}
      <AnimatePresence initial={false}>
        {status === "scheduled" && (
          <motion.div
            key="scheduled-datetime-panel"
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={FAST_TRANSITION}
            className="space-y-2 border-t border-base-content/10 pt-3"
          >
            <DateTimePicker
              name="published_at"
              value={publishedAtLocal}
              onChange={onPublishedAtChange}
              disabled={disabled}
              error={publishedAtError}
              presets={schedulePresets}
              label={
                <>
                  <HugeiconsIcon
                    icon={CalendarClockIcon}
                    size={14}
                    strokeWidth={1.6}
                    className="text-info"
                    aria-hidden="true"
                  />
                  <span>Tanggal &amp; waktu publikasi</span>
                </>
              }
            />

            <p className="font-mono text-[11px] text-info">
              Artikel akan otomatis berstatus Terbit saat waktu jadwal tiba.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
