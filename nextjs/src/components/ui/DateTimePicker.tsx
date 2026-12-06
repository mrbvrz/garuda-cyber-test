"use client";

import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Calendar03Icon,
  Cancel01Icon,
  Clock01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, motion } from "framer-motion";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import FieldErrorMessage from "@/components/FieldErrorMessage";
import Button from "@/components/ui/Button";
import { FAST_TRANSITION } from "@/lib/motion";

export interface DateTimePreset {
  label: string;
  value: string | (() => string);
  icon?: ReactNode;
}

export interface DateTimePickerProps {
  id?: string;
  name?: string;
  label?: ReactNode;
  value: string;
  onChange: (nextLocalValue: string) => void;
  disabled?: boolean;
  error?: string;
  errorId?: string;
  placeholder?: string;
  presets?: DateTimePreset[];
  className?: string;
}

const MONTH_NAMES_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

const SHORT_MONTH_NAMES_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

const WEEKDAY_HEADERS_ID = [
  "Sen",
  "Sel",
  "Rab",
  "Kam",
  "Jum",
  "Sab",
  "Min",
] as const;

interface ParsedDateTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function parseLocalDateTimeValue(localVal: string): ParsedDateTime | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(
    localVal.trim(),
  );
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);

  if (
    Number.isNaN(year) ||
    month < 0 ||
    month > 11 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  return { year, month, day, hour, minute };
}

function formatLocalDateTimeValue(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): string {
  const y = String(year).padStart(4, "0");
  const m = String(month + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

function formatReadableIndonesian(parsed: ParsedDateTime): string {
  const hh = String(parsed.hour).padStart(2, "0");
  const mm = String(parsed.minute).padStart(2, "0");
  return `${parsed.day} ${SHORT_MONTH_NAMES_ID[parsed.month]} ${parsed.year}, ${hh}:${mm}`;
}

export default function DateTimePicker({
  id,
  name,
  label,
  value,
  onChange,
  disabled = false,
  error,
  errorId,
  placeholder = "Pilih tanggal & waktu publikasi",
  presets = [],
  className = "",
}: DateTimePickerProps) {
  const generatedId = useId();
  const triggerId = id ?? `datetime-${generatedId}`;
  const resolvedErrorId = errorId ?? `${triggerId}-error`;
  const rootRef = useRef<HTMLDivElement>(null);

  const parsedValue = useMemo(() => parseLocalDateTimeValue(value), [value]);

  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(
    () => {
      if (parsedValue) {
        return { year: parsedValue.year, month: parsedValue.month };
      }
      const now = new Date();
      return { year: now.getFullYear(), month: now.getMonth() };
    },
  );

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const toggleOpen = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        if (parsedValue) {
          setViewMonth({ year: parsedValue.year, month: parsedValue.month });
        } else {
          const now = new Date();
          setViewMonth({ year: now.getFullYear(), month: now.getMonth() });
        }
      }
      return next;
    });
  };

  const navigateMonth = (delta: -1 | 1) => {
    setViewMonth((prev) => {
      const target = new Date(prev.year, prev.month + delta, 1);
      return { year: target.getFullYear(), month: target.getMonth() };
    });
  };

  const handleSelectDay = (day: number) => {
    const hour = parsedValue ? parsedValue.hour : 9;
    const minute = parsedValue ? parsedValue.minute : 0;
    onChange(
      formatLocalDateTimeValue(
        viewMonth.year,
        viewMonth.month,
        day,
        hour,
        minute,
      ),
    );
  };

  const handleTimeChange = (nextHour: number, nextMinute: number) => {
    const base = parsedValue ?? {
      year: viewMonth.year,
      month: viewMonth.month,
      day: new Date().getDate(),
    };
    onChange(
      formatLocalDateTimeValue(
        base.year,
        base.month,
        base.day,
        nextHour,
        nextMinute,
      ),
    );
  };

  const handlePresetClick = (preset: DateTimePreset) => {
    const nextVal =
      typeof preset.value === "function" ? preset.value() : preset.value;
    const nextParsed = parseLocalDateTimeValue(nextVal);
    if (nextParsed) {
      setViewMonth({ year: nextParsed.year, month: nextParsed.month });
    }
    onChange(nextVal);
  };

  const today = new Date();
  const daysInMonth = new Date(
    viewMonth.year,
    viewMonth.month + 1,
    0,
  ).getDate();
  const firstDayOffset =
    (new Date(viewMonth.year, viewMonth.month, 1).getDay() + 6) % 7;

  const calendarCells = useMemo(() => {
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDayOffset; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(d);
    }
    return cells;
  }, [firstDayOffset, daysInMonth]);

  const activeHour = parsedValue?.hour ?? 9;
  const activeMinute = parsedValue?.minute ?? 0;

  const minuteOptions = useMemo(() => {
    const base = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
    if (!base.includes(activeMinute)) {
      return [...base, activeMinute].sort((a, b) => a - b);
    }
    return base;
  }, [activeMinute]);

  const hasError = Boolean(error && error.trim().length > 0);

  return (
    <div ref={rootRef} className={`relative space-y-2 ${className}`.trim()}>
      {name && <input type="hidden" name={name} value={value} />}

      {label && (
        <label
          htmlFor={triggerId}
          className="flex items-center gap-1.5 text-xs font-medium text-base-content/80"
        >
          {label}
        </label>
      )}

      <div className="flex items-center gap-1.5">
        <button
          id={triggerId}
          type="button"
          disabled={disabled}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-describedby={hasError ? resolvedErrorId : undefined}
          onClick={toggleOpen}
          className={`flex h-10 min-h-10 w-full items-center justify-between gap-2 rounded-xl border bg-base-200 px-3 text-left text-xs transition-colors duration-150 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${
            hasError
              ? "border-error focus-visible:border-error"
              : "border-base-content/15 hover:border-base-content/25 focus-visible:border-primary"
          }`}
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            <HugeiconsIcon
              icon={Calendar03Icon}
              size={15}
              strokeWidth={1.6}
              className="shrink-0 text-primary"
              aria-hidden="true"
            />
            <span
              className={`truncate font-mono tabular-nums ${
                parsedValue
                  ? "font-medium text-base-content"
                  : "font-sans text-base-content/45"
              }`}
            >
              {parsedValue
                ? formatReadableIndonesian(parsedValue)
                : placeholder}
            </span>
          </span>
          <HugeiconsIcon
            icon={Clock01Icon}
            size={14}
            strokeWidth={1.6}
            className="shrink-0 text-base-content/50"
            aria-hidden="true"
          />
        </button>

        {value && !disabled && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Kosongkan tanggal dan waktu"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-base-content/15 bg-base-200 text-base-content/60 transition-colors duration-150 hover:border-base-content/25 hover:bg-base-300 hover:text-base-content"
          >
            <HugeiconsIcon
              icon={Cancel01Icon}
              size={14}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map((preset) => (
            <Button
              key={preset.label}
              type="button"
              variant="table-secondary"
              size="xs"
              disabled={disabled}
              leftIcon={preset.icon}
              onClick={() => handlePresetClick(preset)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Pemilih tanggal dan waktu"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={FAST_TRANSITION}
            className="absolute top-18 left-0 z-50 w-72 rounded-2xl border border-base-content/14 bg-base-200 p-3.5 shadow-[0_20px_44px_-16px_rgba(0,0,0,0.32)] sm:w-80"
          >
            {/* Month Header */}
            <div className="mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Bulan sebelumnya"
                onClick={() => navigateMonth(-1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-base-content/12 bg-base-100 text-base-content/75 transition-colors hover:bg-base-300"
              >
                <HugeiconsIcon
                  icon={ArrowLeft01Icon}
                  size={14}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              </button>
              <span className="font-sans text-xs font-semibold text-base-content">
                {MONTH_NAMES_ID[viewMonth.month]} {viewMonth.year}
              </span>
              <button
                type="button"
                aria-label="Bulan berikutnya"
                onClick={() => navigateMonth(1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-base-content/12 bg-base-100 text-base-content/75 transition-colors hover:bg-base-300"
              >
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={14}
                  strokeWidth={1.7}
                  aria-hidden="true"
                />
              </button>
            </div>

            {/* Weekday Headers */}
            <div className="mb-1.5 grid grid-cols-7 text-center font-mono text-[10px] font-medium text-base-content/55">
              {WEEKDAY_HEADERS_ID.map((dayName) => (
                <span key={dayName}>{dayName}</span>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7 gap-1">
              {calendarCells.map((day, idx) => {
                if (day === null) {
                  return <span key={`empty-${idx}`} className="h-8" />;
                }

                const isSelected =
                  parsedValue?.year === viewMonth.year &&
                  parsedValue?.month === viewMonth.month &&
                  parsedValue?.day === day;

                const isToday =
                  today.getFullYear() === viewMonth.year &&
                  today.getMonth() === viewMonth.month &&
                  today.getDate() === day;

                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectDay(day)}
                    className={`relative inline-flex h-8 w-full items-center justify-center rounded-lg font-mono text-xs tabular-nums transition-colors duration-100 ${
                      isSelected
                        ? "bg-primary font-semibold text-primary-content shadow-xs"
                        : isToday
                          ? "border border-primary/40 bg-primary/8 font-medium text-primary hover:bg-primary/15"
                          : "text-base-content/85 hover:bg-base-300"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            {/* Time Controls */}
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-base-content/10 pt-3">
              <div className="flex items-center gap-1.5">
                <HugeiconsIcon
                  icon={Clock01Icon}
                  size={14}
                  strokeWidth={1.6}
                  className="text-base-content/55"
                  aria-hidden="true"
                />
                <span className="text-xs font-medium text-base-content/75">
                  Jam
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Pilih jam publikasi"
                  value={activeHour}
                  onChange={(e) =>
                    handleTimeChange(Number(e.target.value), activeMinute)
                  }
                  className="select select-bordered h-8 min-h-8 w-16 rounded-lg border-base-content/14 bg-base-100 px-2 font-mono text-xs text-base-content focus:border-primary focus:outline-none"
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, "0")}
                    </option>
                  ))}
                </select>
                <span className="font-mono text-xs font-semibold text-base-content/60">
                  :
                </span>
                <select
                  aria-label="Pilih menit publikasi"
                  value={activeMinute}
                  onChange={(e) =>
                    handleTimeChange(activeHour, Number(e.target.value))
                  }
                  className="select select-bordered h-8 min-h-8 w-16 rounded-lg border-base-content/14 bg-base-100 px-2 font-mono text-xs text-base-content focus:border-primary focus:outline-none"
                >
                  {minuteOptions.map((m) => (
                    <option key={m} value={m}>
                      {String(m).padStart(2, "0")}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-base-content/10 pt-2.5">
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="text-xs font-medium text-base-content/60 transition-colors hover:text-base-content"
              >
                Kosongkan
              </button>
              <Button
                type="button"
                variant="primary"
                size="xs"
                onClick={() => setOpen(false)}
              >
                Selesai
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <FieldErrorMessage id={resolvedErrorId} error={error} />
    </div>
  );
}
