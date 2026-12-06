"use client";

import {
  AlertCircleIcon,
  ArrowUpDownIcon,
  SortByDown02Icon,
  SortByUp02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import type { ReactNode } from "react";
import { RefreshIcon } from "@/components/hugeicons-animated";
import { formatIndonesianDateParts } from "@/lib/format";
import { GLASS_BTN_PRIMARY } from "@/lib/ui";

export type DataTableSortDirection = "ascending" | "descending" | "none";

export function DataTableSortHeader({
  label,
  sortDirection,
  align = "left",
  onToggle,
}: {
  label: string;
  sortDirection: DataTableSortDirection;
  align?: "left" | "right";
  onToggle: () => void;
}) {
  const isActive = sortDirection !== "none";
  const icon = !isActive
    ? ArrowUpDownIcon
    : sortDirection === "ascending"
      ? SortByUp02Icon
      : SortByDown02Icon;

  return (
    <button
      type="button"
      onClick={onToggle}
      className={`group inline-flex items-center gap-1.5 font-medium transition-colors duration-150 hover:text-base-content ${
        align === "right" ? "ml-auto justify-end" : ""
      } ${isActive ? "text-primary" : "text-base-content/70"}`.trim()}
    >
      <span>{label}</span>
      <HugeiconsIcon
        icon={icon}
        size={14}
        strokeWidth={1.7}
        className={`shrink-0 transition-opacity duration-150 ${
          isActive
            ? "text-primary opacity-100"
            : "opacity-45 group-hover:opacity-90"
        }`}
        aria-hidden="true"
      />
    </button>
  );
}

export function DataTableDateTimeCell({
  value,
  fallback = "—",
  align = "left",
  secondary,
}: {
  value?: string | null;
  fallback?: string;
  align?: "left" | "right";
  secondary?: ReactNode;
}) {
  const parts = formatIndonesianDateParts(value);
  const alignClass = align === "right" ? "items-end text-right" : "items-start";

  if (!parts) {
    return (
      <div className={`flex flex-col leading-tight ${alignClass}`}>
        <span className="text-xs text-base-content/50">{fallback}</span>
        {secondary}
      </div>
    );
  }

  return (
    <div className={`flex flex-col gap-0.5 leading-tight ${alignClass}`}>
      <span className="font-mono text-xs font-medium text-base-content/85 tabular-nums">
        {parts.date}
      </span>
      <span className="font-mono text-[11px] text-base-content/55 tabular-nums">
        {parts.time}
      </span>
      {secondary}
    </div>
  );
}

export interface DataTableColumn {
  header: ReactNode;
  className?: string;
  sortDirection?: DataTableSortDirection;
}

interface DataTableProps {
  /** id heading halaman untuk memberi nama region tabel. */
  labelledBy: string;
  columns: DataTableColumn[];
  /** Kontrol pencarian/filter milik halaman, dirender di atas tabel. */
  toolbar?: ReactNode;
  isLoading?: boolean;
  loadingRows?: number;
  error?: { title: string; message: string; onRetry: () => void } | null;
  empty?: {
    icon?: ReactNode;
    title: string;
    message: ReactNode;
    action?: ReactNode;
  } | null;
  footer?: ReactNode;
  /** Baris `<tr>` milik halaman. */
  children: ReactNode;
}

/** Kerangka tabel data bersama untuk artikel, pengguna, dan riwayat. */
export default function DataTable({
  labelledBy,
  columns,
  toolbar,
  isLoading = false,
  loadingRows = 4,
  error = null,
  empty = null,
  footer,
  children,
}: DataTableProps) {
  return (
    <div className="rounded-2xl border border-base-content/12 bg-base-200">
      {toolbar && (
        <div className="relative z-20 rounded-t-2xl border-b border-base-content/10 px-5 py-3.5">
          {toolbar}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3 p-6" role="status" aria-label="Memuat data">
          <div className="skeleton h-5 w-40" />
          {Array.from({ length: loadingRows }).map((_, index) => (
            <div key={index} className="skeleton h-12 w-full" />
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="p-8 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-error/10 text-error">
            <HugeiconsIcon
              icon={AlertCircleIcon}
              size={18}
              strokeWidth={1.6}
              aria-hidden="true"
            />
          </div>
          <h2 className="mt-4 font-sans text-xl font-medium tracking-tight text-base-content">
            {error.title}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-base-content/75">
            {error.message}
          </p>
          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={error.onRetry}
              className={`${GLASS_BTN_PRIMARY} h-9 min-h-9 gap-1.5 px-4 text-xs font-medium`}
            >
              <RefreshIcon size={15} aria-hidden="true" />
              <span>Muat ulang</span>
            </button>
          </div>
        </div>
      ) : empty ? (
        <div className="p-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-base-300 text-base-content/75">
            {empty.icon}
          </div>
          <h2 className="mt-4 font-sans text-xl font-medium tracking-tight text-base-content">
            {empty.title}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-base-content/70">
            {empty.message}
          </p>
          {empty.action && (
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {empty.action}
            </div>
          )}
        </div>
      ) : (
        <>
          <div
            tabIndex={0}
            role="region"
            aria-labelledby={labelledBy}
            className={`relative z-10 overflow-x-auto ${footer ? "" : "rounded-b-2xl"}`.trim()}
          >
            <table className="table">
              <thead>
                <tr className="border-b border-base-content/10 bg-base-300/40 text-xs font-medium text-base-content/60">
                  {columns.map((column, index) => (
                    <th
                      key={index}
                      scope="col"
                      aria-sort={column.sortDirection}
                      className={column.className}
                    >
                      {column.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>{children}</tbody>
            </table>
          </div>

          {footer && (
            <div className="rounded-b-2xl border-t border-base-content/10 bg-base-300/40 px-5 py-3.5">
              {footer}
            </div>
          )}
        </>
      )}
    </div>
  );
}
