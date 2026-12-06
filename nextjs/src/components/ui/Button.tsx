"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { FAST_TRANSITION, TAP_SCALE } from "@/lib/motion";
import {
  GLASS_BTN_DANGER,
  GLASS_BTN_DARK,
  GLASS_BTN_PRIMARY,
  GLASS_BTN_SECONDARY,
  TABLE_BTN_DANGER,
  TABLE_BTN_SECONDARY,
} from "@/lib/ui";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "dark"
  | "danger"
  | "ghost"
  | "table-secondary"
  | "table-danger";

export type ButtonSize = "xs" | "sm" | "md" | "lg";
export type ButtonShape = "rounded" | "pill";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: GLASS_BTN_PRIMARY,
  secondary: GLASS_BTN_SECONDARY,
  dark: GLASS_BTN_DARK,
  danger: GLASS_BTN_DANGER,
  ghost:
    "btn btn-ghost rounded-xl text-base-content/75 transition-colors duration-150 hover:bg-base-300/70 hover:text-base-content",
  "table-secondary": TABLE_BTN_SECONDARY,
  "table-danger": TABLE_BTN_DANGER,
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: "h-7 min-h-7 gap-1 px-2.5 text-[11px]",
  sm: "h-9 min-h-9 gap-1.5 px-3.5 text-xs",
  md: "h-10 min-h-10 gap-2 px-4 text-sm",
  lg: "h-11 min-h-11 gap-2 px-5 text-sm",
};

interface BaseButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: ButtonShape;
  fullWidth?: boolean;
  loading?: boolean;
  loadingText?: string;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export interface ActionButtonProps
  extends BaseButtonProps,
    Omit<
      React.ComponentPropsWithoutRef<"button">,
      "onAnimationStart" | "onDrag" | "onDragEnd" | "onDragStart" | "children"
    > {
  href?: undefined;
}

export interface LinkButtonProps
  extends BaseButtonProps,
    Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "children"> {
  href: string;
  disabled?: boolean;
}

export type ButtonProps = ActionButtonProps | LinkButtonProps;

function buildButtonClassName(
  variant: ButtonVariant,
  size: ButtonSize,
  shape: ButtonShape,
  fullWidth: boolean,
  className: string,
): string {
  return [
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    shape === "pill" ? "!rounded-full" : "",
    fullWidth ? "w-full" : "",
    "font-medium whitespace-nowrap",
    className,
  ]
    .filter(Boolean)
    .join(" ");
}

function renderButtonContent(
  size: ButtonSize,
  loading: boolean,
  loadingText: string | undefined,
  leftIcon: ReactNode,
  rightIcon: ReactNode,
  children: ReactNode,
) {
  const spinnerSize =
    size === "xs" || size === "sm" ? "loading-xs" : "loading-sm";

  return (
    <>
      {loading ? (
        <span
          className={`loading loading-spinner ${spinnerSize}`}
          aria-hidden="true"
        />
      ) : (
        leftIcon
      )}
      <span>{loading && loadingText ? loadingText : children}</span>
      {!loading && rightIcon}
    </>
  );
}

function LinkButton({
  href,
  variant = "primary",
  size = "md",
  shape = "rounded",
  fullWidth = false,
  loading = false,
  loadingText,
  leftIcon,
  rightIcon,
  disabled = false,
  className = "",
  children,
  ...anchorProps
}: LinkButtonProps) {
  const isDisabled = Boolean(disabled || loading);
  const combined = buildButtonClassName(
    variant,
    size,
    shape,
    fullWidth,
    className,
  );

  return (
    <Link
      href={href}
      aria-disabled={isDisabled || undefined}
      className={`${combined} ${isDisabled ? "pointer-events-none opacity-55" : ""}`.trim()}
      {...anchorProps}
    >
      {renderButtonContent(
        size,
        loading,
        loadingText,
        leftIcon,
        rightIcon,
        children,
      )}
    </Link>
  );
}

function ActionButton({
  type = "button",
  variant = "primary",
  size = "md",
  shape = "rounded",
  fullWidth = false,
  loading = false,
  loadingText,
  leftIcon,
  rightIcon,
  disabled = false,
  className = "",
  children,
  ...buttonProps
}: ActionButtonProps) {
  const isDisabled = Boolean(disabled || loading);
  const combined = buildButtonClassName(
    variant,
    size,
    shape,
    fullWidth,
    className,
  );

  return (
    <motion.button
      type={type}
      disabled={isDisabled}
      whileTap={isDisabled ? undefined : TAP_SCALE}
      transition={FAST_TRANSITION}
      className={combined}
      {...buttonProps}
    >
      {renderButtonContent(
        size,
        loading,
        loadingText,
        leftIcon,
        rightIcon,
        children,
      )}
    </motion.button>
  );
}

export default function Button(props: ButtonProps) {
  if (typeof props.href === "string") {
    return <LinkButton {...props} />;
  }

  return <ActionButton {...props} />;
}
