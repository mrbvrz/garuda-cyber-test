"use client";

import type {
  ButtonHTMLAttributes,
  CSSProperties,
  ReactNode,
  RefObject,
  SyntheticEvent,
} from "react";
import { Cancel01Icon } from "@/components/hugeicons-animated";
import {
  GLASS_BTN_DANGER,
  GLASS_BTN_PRIMARY,
  GLASS_BTN_SECONDARY,
} from "@/lib/ui";

type ModalTone = "primary" | "success" | "warning" | "danger" | "neutral";

const TONE_TILE: Record<ModalTone, string> = {
  primary: "border-primary/25 bg-primary/12 text-primary",
  success: "border-success/25 bg-success/12 text-success",
  warning: "border-warning/25 bg-warning/12 text-warning",
  danger: "border-error/25 bg-error/12 text-error",
  neutral: "border-base-content/15 bg-base-content/6 text-base-content/70",
};

const TONE_TINT: Record<ModalTone, string> = {
  primary: "var(--color-primary)",
  success: "var(--color-success)",
  warning: "var(--color-warning)",
  danger: "var(--color-error)",
  neutral: "var(--color-base-content)",
};

interface ModalShellProps {
  dialogRef?: RefObject<HTMLDialogElement | null>;
  id?: string;
  labelledBy?: string;
  /** Lebar modal-box, misal `max-w-md` atau `max-w-3xl`. */
  widthClassName?: string;
  /** Padding/scroll isi modal; default `p-6`. */
  bodyClassName?: string;
  /** Warna aksen latar modal; default `primary`. */
  tone?: ModalTone;
  /** Cegah Esc/backdrop menutup saat aksi sedang berjalan. */
  preventClose?: boolean;
  onCancel?: (event: SyntheticEvent<HTMLDialogElement>) => void;
  onClose?: () => void;
  children: ReactNode;
}

/** Kerangka modal seragam: dialog, latar gradient, dan backdrop. */
export function ModalShell({
  dialogRef,
  id,
  labelledBy,
  widthClassName = "max-w-md",
  bodyClassName = "p-6",
  tone = "primary",
  preventClose = false,
  onCancel,
  onClose,
  children,
}: ModalShellProps) {
  return (
    <dialog
      ref={dialogRef}
      id={id}
      aria-labelledby={labelledBy}
      className="modal"
      onCancel={(event) => {
        if (preventClose) {
          event.preventDefault();
          return;
        }
        onCancel?.(event);
      }}
      onClose={() => onClose?.()}
    >
      <div
        className={`modal-box relative overflow-hidden rounded-3xl border border-base-content/12 bg-base-200 p-0 shadow-2xl ${widthClassName}`.trim()}
      >
        <div
          aria-hidden="true"
          className="modal-surface pointer-events-none absolute inset-0"
          style={{ "--modal-tint": TONE_TINT[tone] } as CSSProperties}
        />
        <div className={`relative z-10 ${bodyClassName}`.trim()}>
          {children}
        </div>
      </div>
      <div className="modal-backdrop">
        <button
          type="button"
          disabled={preventClose}
          onClick={(event) => {
            if (!preventClose) {
              event.currentTarget.closest("dialog")?.close();
            }
          }}
        >
          Tutup
        </button>
      </div>
    </dialog>
  );
}

interface ModalHeaderProps {
  title: string;
  titleId?: string;
  description?: ReactNode;
  icon?: ReactNode;
  tone?: ModalTone;
  onClose?: () => void;
  closeLabel?: string;
}

export function ModalHeader({
  title,
  titleId,
  description,
  icon,
  tone = "primary",
  onClose,
  closeLabel = "Tutup modal",
}: ModalHeaderProps) {
  return (
    <div className="flex items-start gap-3">
      {icon && (
        <span
          aria-hidden="true"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${TONE_TILE[tone]}`}
        >
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h2
          id={titleId}
          className="font-sans text-xl leading-snug font-medium tracking-tight text-base-content"
        >
          {title}
        </h2>
        {description && (
          <p className="mt-1 text-xs leading-relaxed text-base-content/65">
            {description}
          </p>
        )}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="btn btn-ghost btn-sm btn-square -mt-1 -mr-1 shrink-0 text-base-content/60 hover:text-base-content"
        >
          <Cancel01Icon size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function ModalActions({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`mt-6 flex flex-wrap items-center justify-end gap-2 pt-4 ${className}`.trim()}
    >
      {children}
    </div>
  );
}

const BUTTON_VARIANT = {
  primary: GLASS_BTN_PRIMARY,
  danger: GLASS_BTN_DANGER,
  secondary: GLASS_BTN_SECONDARY,
} as const;

interface ModalButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof BUTTON_VARIANT;
  loading?: boolean;
  icon?: ReactNode;
}

export function ModalButton({
  variant = "secondary",
  loading = false,
  icon,
  className = "",
  children,
  type = "button",
  ...rest
}: ModalButtonProps) {
  return (
    <button
      type={type}
      className={`${BUTTON_VARIANT[variant]} btn-sm h-9 min-h-9 gap-1.5 px-4 text-xs font-medium ${className}`.trim()}
      {...rest}
    >
      {loading ? (
        <span
          className="loading loading-spinner loading-xs"
          aria-hidden="true"
        />
      ) : (
        icon
      )}
      <span>{children}</span>
    </button>
  );
}
