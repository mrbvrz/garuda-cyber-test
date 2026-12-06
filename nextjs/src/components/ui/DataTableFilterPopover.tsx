"use client";

import { FilterResetIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  CheckmarkCircle02Icon,
  FilterIcon,
} from "@/components/hugeicons-animated";
import { Button } from "@/components/ui";
import { FAST_TRANSITION } from "@/lib/motion";

/** Pilihan radio ringkas untuk menu filter DataTable. */
export function FilterChoice({
  label,
  badge,
  active,
  onClick,
}: {
  label: string;
  badge?: ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-all duration-150 ${
        active
          ? "border-primary/35 bg-primary/12 font-medium text-primary shadow-sm"
          : "border-base-content/10 bg-base-200 text-base-content/80 hover:border-base-content/20 hover:bg-base-300/50"
      }`}
    >
      <span className="truncate">{label}</span>
      <span className="flex shrink-0 items-center gap-1.5">
        {badge}
        {active && (
          <CheckmarkCircle02Icon
            size={13}
            className="shrink-0"
            aria-hidden="true"
          />
        )}
      </span>
    </button>
  );
}

interface FilterPopoverProps {
  title: string;
  ariaLabel: string;
  activeCount: number;
  onReset: () => void;
  children: ReactNode;
}

/** Tombol & panel popover filter seragam untuk DataTable Artikel, Pengguna, dan Riwayat. */
export function FilterPopover({
  title,
  ariaLabel,
  activeCount,
  onReset,
  children,
}: FilterPopoverProps) {
  const panelId = useId();
  const triggerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    maxHeight: number;
  } | null>(null);

  const computeCoords = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const panelWidth = Math.min(336, window.innerWidth - 24);
    const preferredLeft =
      window.innerWidth >= 640 ? rect.right - panelWidth : rect.left;
    const left = Math.max(
      12,
      Math.min(preferredLeft, window.innerWidth - panelWidth - 12),
    );
    const spaceBelow = window.innerHeight - rect.bottom - 16;
    const desiredHeight = 356;
    const top =
      spaceBelow >= desiredHeight
        ? rect.bottom + 8
        : Math.max(12, window.innerHeight - desiredHeight - 12);
    const maxHeight = Math.max(240, window.innerHeight - top - 12);
    setCoords({ top, left, maxHeight });
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-dropdown-portal="true"]')) {
        return;
      }
      if (
        !triggerRef.current?.contains(target) &&
        !panelRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", computeCoords);
    window.addEventListener("scroll", computeCoords, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", computeCoords);
      window.removeEventListener("scroll", computeCoords, true);
    };
  }, [open, computeCoords]);

  return (
    <div ref={triggerRef} className="relative z-30">
      <Button
        variant={activeCount > 0 ? "primary" : "secondary"}
        size="sm"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          if (!open) {
            computeCoords();
            setOpen(true);
          } else {
            setOpen(false);
          }
        }}
        leftIcon={<FilterIcon size={15} />}
      >
        Filter
        {activeCount > 0 && (
          <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-base-100 px-1 font-mono text-[10px] font-semibold text-primary">
            {activeCount}
          </span>
        )}
      </Button>

      <AnimatePresence>
        {open && coords && (
          <motion.div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={FAST_TRANSITION}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              maxHeight: coords.maxHeight,
            }}
            className="z-50 w-[21rem] max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border border-base-content/12 bg-base-200 p-3 shadow-[0_24px_48px_-16px_rgba(0,0,0,0.28)] ring-1 ring-base-content/5"
          >
            <div className="mb-2 flex items-center gap-2.5 border-b border-base-content/10 pb-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-primary/12 text-primary">
                <FilterIcon size={15} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="text-xs font-semibold text-base-content">
                  {title}
                </p>
                <p className="text-[10px] text-base-content/55">
                  {activeCount > 0
                    ? `${activeCount} filter aktif`
                    : "Pilih filter yang diinginkan"}
                </p>
              </div>
            </div>

            {children}

            <div className="flex items-center justify-between border-t border-base-content/10 pt-2.5">
              <Button
                variant="secondary"
                size="sm"
                disabled={activeCount === 0}
                onClick={onReset}
                leftIcon={
                  <HugeiconsIcon
                    icon={FilterResetIcon}
                    size={14}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                }
              >
                Reset
              </Button>
              <Button
                variant="dark"
                size="sm"
                onClick={() => setOpen(false)}
              >
                Selesai
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
