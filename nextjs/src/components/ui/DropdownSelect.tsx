"use client";

import { ArrowDown01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  type CSSProperties,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { FAST_TRANSITION } from "@/lib/motion";

export interface DropdownOption<T extends string | number> {
  value: T;
  label: string;
  description?: string;
  badge?: string;
  icon?: ReactNode;
}

export interface DropdownSelectProps<T extends string | number> {
  options: DropdownOption<T>[];
  value: T;
  onChange: (value: T) => void;
  id?: string;
  ariaLabel?: string;
  label?: ReactNode;
  placeholder?: string;
  leadingIcon?: ReactNode;
  size?: "sm" | "md";
  shape?: "rounded" | "pill";
  align?: "left" | "right";
  placement?: "bottom" | "top";
  surface?: "muted" | "field";
  invalid?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  className?: string;
}

const TRIGGER_SIZE_CLASSES: Record<"sm" | "md", string> = {
  sm: "h-9 min-h-9 px-3 text-xs",
  md: "h-10 min-h-10 px-3.5 text-xs",
};

const TRIGGER_SURFACE_CLASSES: Record<"muted" | "field", string> = {
  muted: "bg-base-200",
  field: "bg-base-100 text-sm",
};

export default function DropdownSelect<T extends string | number>({
  options,
  value,
  onChange,
  id,
  ariaLabel,
  label,
  placeholder = "Pilih opsi",
  leadingIcon,
  size = "sm",
  shape = "rounded",
  align = "left",
  placement = "bottom",
  surface = "muted",
  invalid = false,
  disabled = false,
  fullWidth = false,
  className = "",
}: DropdownSelectProps<T>) {
  const controlId = useId();
  const listboxId = `listbox-${controlId}`;
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [portalTarget, setPortalTarget] = useState<Element | null>(null);
  const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null);

  const selectedIndex = options.findIndex((item) => item.value === value);
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : null;

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") return;
    const rect = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openTop =
      placement === "top" || (spaceBelow < 220 && spaceAbove > spaceBelow);
    const maxHeight = Math.min(
      288,
      Math.max(120, openTop ? spaceAbove : spaceBelow),
    );
    const minWidth = Math.max(rect.width, 160);
    const dialogHost = trigger.closest("dialog");
    setPortalTarget(dialogHost ?? document.body);

    const nextStyle: CSSProperties = {
      position: "fixed",
      minWidth: rect.width,
      maxWidth: Math.min(288, window.innerWidth - 24),
      maxHeight,
      zIndex: 70,
    };

    if (openTop) {
      nextStyle.bottom = window.innerHeight - rect.top + 4;
    } else {
      nextStyle.top = rect.bottom + 4;
    }

    if (align === "right") {
      nextStyle.right = Math.max(
        12,
        Math.min(
          window.innerWidth - rect.right,
          window.innerWidth - minWidth - 12,
        ),
      );
    } else {
      nextStyle.left = Math.max(
        12,
        Math.min(rect.left, window.innerWidth - minWidth - 12),
      );
    }

    setMenuStyle(nextStyle);
  }, [align, placement]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !rootRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
    };
  }, [open, updateMenuPosition]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open) {
      updateMenuPosition();
      setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  const selectIndex = (idx: number) => {
    const target = options[idx];
    if (!target) return;
    onChange(target.value);
    setOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (disabled || options.length === 0) return;

    if (event.key === "Escape") {
      if (open) {
        event.stopPropagation();
        event.nativeEvent.stopImmediatePropagation();
        setOpen(false);
      }
      return;
    }

    if (event.key === "Home" && open) {
      event.preventDefault();
      setHighlightedIndex(0);
      return;
    }

    if (event.key === "End" && open) {
      event.preventDefault();
      setHighlightedIndex(options.length - 1);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        updateMenuPosition();
        setHighlightedIndex(selectedIndex >= 0 ? selectedIndex : 0);
        setOpen(true);
      } else {
        setHighlightedIndex((prev) => (prev + 1) % options.length);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        updateMenuPosition();
        setHighlightedIndex(
          selectedIndex >= 0 ? selectedIndex : options.length - 1,
        );
        setOpen(true);
      } else {
        setHighlightedIndex(
          (prev) => (prev - 1 + options.length) % options.length,
        );
      }
      return;
    }

    if (event.key === "Enter" && open) {
      event.preventDefault();
      selectIndex(highlightedIndex);
    }
  };

  const shapeClass = shape === "pill" ? "rounded-full" : "rounded-xl";
  const widthClass = fullWidth ? "w-full" : "w-auto";

  return (
    <div
      ref={rootRef}
      onKeyDown={handleKeyDown}
      className={`relative inline-flex flex-col gap-1.5 ${widthClass} ${className}`.trim()}
    >
      {label && (
        <label
          htmlFor={id}
          className="text-xs font-medium text-base-content/80"
        >
          {label}
        </label>
      )}

      <button
        ref={triggerRef}
        type="button"
        id={id}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={toggleOpen}
        className={`inline-flex items-center justify-between gap-2 border font-medium text-base-content transition-colors duration-150 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${
          invalid
            ? "border-error/60 hover:border-error focus-visible:border-error"
            : open
              ? "border-primary/55 ring-2 ring-primary/10"
              : "border-base-content/14 hover:border-base-content/25 focus-visible:border-primary"
        } ${TRIGGER_SURFACE_CLASSES[surface]} ${TRIGGER_SIZE_CLASSES[size]} ${shapeClass} ${widthClass}`}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {leadingIcon && (
            <span className="shrink-0 text-base-content/55">{leadingIcon}</span>
          )}
          {selectedOption?.icon && (
            <span className="shrink-0 text-base-content/65">
              {selectedOption.icon}
            </span>
          )}
          <span className="truncate">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={14}
          strokeWidth={1.7}
          className={`shrink-0 text-base-content/55 transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {portalTarget &&
        createPortal(
          <AnimatePresence>
            {open && menuStyle && (
              <motion.ul
                ref={menuRef}
                id={listboxId}
                role="listbox"
                data-dropdown-portal="true"
                aria-label={ariaLabel}
                initial={{ opacity: 0, y: -4, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={FAST_TRANSITION}
                style={menuStyle}
                className="overflow-y-auto overscroll-contain rounded-2xl border border-base-content/12 bg-base-200 p-1 shadow-[0_24px_48px_-16px_rgba(0,0,0,0.35)] ring-1 ring-base-content/5"
              >
                {options.map((option, idx) => {
                  const selected = option.value === value;
                  const highlighted = idx === highlightedIndex;
                  return (
                    <li key={String(option.value)} role="none">
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onMouseEnter={() => setHighlightedIndex(idx)}
                        onClick={() => selectIndex(idx)}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors duration-100 ${
                          selected
                            ? "bg-primary/10"
                            : highlighted
                              ? "bg-base-300/70"
                              : "hover:bg-base-300/50"
                        }`}
                      >
                        {option.icon && (
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-100 ${
                              selected
                                ? "border-primary/25 bg-primary/12 text-primary"
                                : "border-base-content/10 bg-base-200 text-base-content/65"
                            }`}
                          >
                            {option.icon}
                          </span>
                        )}
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span
                            className={`truncate text-xs ${
                              selected
                                ? "font-semibold text-primary"
                                : "font-medium text-base-content"
                            }`}
                          >
                            {option.label}
                          </span>
                          {option.description && (
                            <span className="mt-0.5 text-[11px] leading-snug text-base-content/55">
                              {option.description}
                            </span>
                          )}
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          {option.badge && (
                            <span className="rounded-full bg-base-200 px-2 py-0.5 font-mono text-[10px] text-base-content/70">
                              {option.badge}
                            </span>
                          )}
                          {selected && (
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-content">
                              <HugeiconsIcon
                                icon={Tick02Icon}
                                size={11}
                                strokeWidth={3}
                                aria-hidden="true"
                              />
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </motion.ul>
            )}
          </AnimatePresence>,
          portalTarget,
        )}
    </div>
  );
}
