"use client";

import {
  AlertCircleIcon,
  ArrowLeft01Icon,
  Note01Icon,
  RefreshIcon,
  ShieldBanIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { motion } from "framer-motion";
import Link from "next/link";
import { fadeUpVariants, FAST_TRANSITION, TAP_SCALE } from "@/lib/motion";
import { GLASS_BTN_PRIMARY, GLASS_BTN_SECONDARY } from "@/lib/ui";

export function PostPageSkeleton({ variant }: { variant: "detail" | "form" }) {
  return (
    <section
      role="status"
      aria-label={
        variant === "detail"
          ? "Memuat detail artikel"
          : "Memuat formulir artikel"
      }
      className="card rounded-2xl border border-base-content/12 bg-base-200 p-6 md:p-8"
    >
      <div className="space-y-4 pb-2">
        <div className="flex items-center gap-3">
          <div className="skeleton h-4 w-16" />
          <div className="skeleton h-5 w-28 rounded-full" />
        </div>
        <div className="skeleton h-9 w-4/5" />
        {variant === "detail" ? (
          <div className="flex flex-wrap gap-4 pt-1">
            <div className="skeleton h-4 w-32" />
            <div className="skeleton h-4 w-44" />
            <div className="skeleton h-4 w-36" />
          </div>
        ) : (
          <div className="skeleton h-4 w-2/3" />
        )}
      </div>

      {variant === "detail" ? (
        <div className="mt-6 space-y-3">
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-11/12" />
          <div className="skeleton h-4 w-4/5" />
          <div className="skeleton mt-4 h-4 w-full" />
          <div className="skeleton h-4 w-3/4" />
        </div>
      ) : (
        <div className="mt-6 space-y-5">
          <div className="space-y-2">
            <div className="skeleton h-4 w-28" />
            <div className="skeleton h-11 w-full rounded-xl" />
          </div>
          <div className="space-y-2">
            <div className="skeleton h-4 w-32" />
            <div className="skeleton h-44 w-full rounded-xl" />
          </div>
        </div>
      )}

      <div className="mt-8 flex items-center justify-between border-t border-base-content/10 pt-6">
        <div className="skeleton h-10 w-40 rounded-xl" />
        <div className="skeleton h-10 w-36 rounded-xl" />
      </div>
    </section>
  );
}

interface PostStatusCardProps {
  variant: "not-found" | "forbidden" | "error";
  codeLabel: string;
  title: string;
  description: string;
  backHref?: string;
  backLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
  onRetry?: () => void;
}

export default function PostStatusCard({
  variant,
  codeLabel,
  title,
  description,
  backHref = "/posts",
  backLabel = "Kembali ke daftar artikel",
  secondaryHref,
  secondaryLabel,
  onRetry,
}: PostStatusCardProps) {
  const isNotFound = variant === "not-found";
  const isForbidden = variant === "forbidden";
  const isAlertVariant = isForbidden || variant === "error";

  const icon = isNotFound
    ? Note01Icon
    : isForbidden
      ? ShieldBanIcon
      : AlertCircleIcon;

  return (
    <motion.section
      variants={fadeUpVariants}
      initial="hidden"
      animate="visible"
      aria-live={isAlertVariant ? "polite" : undefined}
      className={`card rounded-2xl border bg-base-200 p-6 md:p-8 ${
        isAlertVariant ? "border-error/30" : "border-base-content/12"
      }`}
    >
      <div
        className={`flex flex-col ${
          isNotFound ? "items-center py-4 text-center" : "items-start"
        }`}
      >
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-full ${
            isAlertVariant
              ? "bg-error/10 text-error"
              : "bg-base-300 text-base-content/75"
          }`}
        >
          <HugeiconsIcon
            icon={icon}
            size={20}
            strokeWidth={1.6}
            aria-hidden="true"
          />
        </div>

        <p
          className={`mt-4 font-mono text-xs tabular-nums ${
            isAlertVariant ? "text-error" : "text-base-content/60"
          }`}
        >
          {codeLabel}
        </p>

        <h1 className="mt-2 font-headline text-2xl leading-tight font-normal tracking-tight text-base-content sm:text-3xl">
          {title}
        </h1>

        <p
          className={`mt-2.5 text-sm leading-relaxed text-base-content/75 ${
            isNotFound ? "max-w-md" : "max-w-xl"
          }`}
        >
          {description}
        </p>

        <div
          className={`mt-6 flex flex-wrap items-center gap-3 ${
            isNotFound ? "justify-center" : ""
          }`}
        >
          {onRetry && (
            <motion.button
              type="button"
              whileTap={TAP_SCALE}
              transition={FAST_TRANSITION}
              onClick={onRetry}
              className={`${GLASS_BTN_PRIMARY} h-10 min-h-10 gap-2 px-4 text-sm font-medium`}
            >
              <HugeiconsIcon
                icon={RefreshIcon}
                size={16}
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <span>Coba lagi</span>
            </motion.button>
          )}

          <Link
            href={backHref}
            className={`${
              onRetry ? GLASS_BTN_SECONDARY : GLASS_BTN_PRIMARY
            } h-10 min-h-10 gap-2 px-4 text-sm font-medium`}
          >
            <HugeiconsIcon
              icon={ArrowLeft01Icon}
              size={16}
              strokeWidth={1.6}
              aria-hidden="true"
            />
            <span>{backLabel}</span>
          </Link>

          {secondaryHref && secondaryLabel && (
            <Link
              href={secondaryHref}
              className={`${GLASS_BTN_SECONDARY} h-10 min-h-10 gap-2 px-4 text-sm font-medium`}
            >
              <span>{secondaryLabel}</span>
            </Link>
          )}
        </div>
      </div>
    </motion.section>
  );
}
