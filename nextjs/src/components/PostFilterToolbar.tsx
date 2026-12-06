"use client";

import { Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useId, useMemo } from "react";
import {
  CheckmarkCircle02Icon,
  UserCircleIcon,
  UserMultiple02Icon,
} from "@/components/hugeicons-animated";
import { DropdownSelect, InputField } from "@/components/ui";
import {
  FilterChoice,
  FilterPopover,
} from "@/components/ui/DataTableFilterPopover";
import type { DropdownOption } from "@/components/ui/DropdownSelect";
import { useDashboardAuthors } from "@/lib/swr";
import type {
  AuthorDirectoryItem,
  PaginationMeta,
  PostSortOrder,
  PostStatus,
} from "@/lib/types";

interface PostFilterToolbarProps {
  postsCount: number;
  meta: PaginationMeta | null;
  isLoading: boolean;
  searchInput: string;
  debouncedSearch?: string;
  mineOnly: boolean;
  statusFilter: PostStatus | "all";
  authorFilter: number | "all";
  sortOrder: PostSortOrder;
  perPage: 5 | 9 | 10;
  hasActiveFilters?: boolean;
  showOwnershipFilter?: boolean;
  showSummary?: boolean;
  summarySuffix?: string;
  primaryAction?: React.ReactNode;
  className?: string;
  onSearchInputChange: (value: string) => void;
  onSearchSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  onClearSearch: () => void;
  onMineChange: (mine: boolean) => void;
  onStatusChange: (status: PostStatus | "all") => void;
  onAuthorChange: (authorId: number | "all") => void;
  onSortChange: (sort: PostSortOrder) => void;
  onPerPageChange: (perPage: number) => void;
  onResetFilters: () => void;
}

const OWNERSHIP_OPTIONS: { label: string; value: boolean }[] = [
  { label: "Semua", value: false },
  { label: "Milik saya", value: true },
];

const STATUS_OPTIONS: { label: string; value: PostStatus | "all" }[] = [
  { label: "Semua status", value: "all" },
  { label: "Terbit", value: "published" },
  { label: "Draf", value: "draft" },
  { label: "Terjadwal", value: "scheduled" },
];

const SORT_OPTIONS: { label: string; value: PostSortOrder }[] = [
  { label: "Terbaru", value: "latest" },
  { label: "Terlama", value: "oldest" },
  { label: "Terpopuler", value: "popular" },
];

const PER_PAGE_OPTIONS: { label: string; value: number }[] = [
  { label: "5 per halaman", value: 5 },
  { label: "10 per halaman", value: 10 },
];

export default function PostFilterToolbar({
  postsCount,
  meta,
  isLoading,
  searchInput,
  mineOnly,
  statusFilter,
  authorFilter,
  sortOrder,
  perPage,
  showOwnershipFilter = true,
  showSummary = true,
  summarySuffix,
  primaryAction,
  className = "",
  onSearchInputChange,
  onSearchSubmit,
  onClearSearch,
  onMineChange,
  onStatusChange,
  onAuthorChange,
  onSortChange,
  onPerPageChange,
  onResetFilters,
}: PostFilterToolbarProps) {
  const searchId = useId();

  const authorsQuery = useDashboardAuthors();
  const authors = useMemo<AuthorDirectoryItem[]>(() => {
    const list = authorsQuery.data?.data?.authors ?? [];
    return [...list].sort(
      (a, b) => (b.posts_count ?? 0) - (a.posts_count ?? 0),
    );
  }, [authorsQuery.data]);

  const activeFilterCount =
    (showOwnershipFilter && mineOnly ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0) +
    (authorFilter !== "all" ? 1 : 0);

  const authorOptions = useMemo<DropdownOption<number | "all">[]>(
    () => [
      { value: "all", label: "Semua penulis" },
      ...authors.map((author) => ({
        value: author.id,
        label: author.name,
        badge:
          author.posts_count !== undefined
            ? String(author.posts_count)
            : undefined,
      })),
    ],
    [authors],
  );

  return (
    <section
      aria-label="Kontrol daftar artikel"
      className={`space-y-3 ${className}`.trim()}
    >
      <search aria-label="Pencarian dan filter artikel" className="space-y-2.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <form onSubmit={onSearchSubmit} className="w-full sm:w-64 lg:w-72">
              <label htmlFor={searchId} className="sr-only">
                Cari judul atau konten artikel
              </label>
              <InputField
                id={searchId}
                name="search"
                type="search"
                size="sm"
                shape="rounded"
                surface="base-200"
                value={searchInput}
                onChange={(e) => onSearchInputChange(e.target.value)}
                placeholder="Cari judul atau konten..."
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
                clearable
                clearLabel="Hapus kata kunci pencarian"
                onClear={onClearSearch}
                leadingIcon={
                  <HugeiconsIcon
                    icon={Search01Icon}
                    size={15}
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />
                }
              />
            </form>

            <FilterPopover
              title="Filter artikel"
              ariaLabel="Menu filter artikel"
              activeCount={activeFilterCount}
              onReset={onResetFilters}
            >
              {showOwnershipFilter && (
                <div className="mb-2">
                  <p className="mb-1.5 flex items-center gap-1.5 px-0.5 text-[10px] font-semibold tracking-[0.08em] text-base-content/50 uppercase">
                    <UserCircleIcon size={12} aria-hidden="true" />
                    Kepemilikan
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Filter kepemilikan artikel"
                    className="grid grid-cols-2 gap-1"
                  >
                    {OWNERSHIP_OPTIONS.map((option) => (
                      <FilterChoice
                        key={String(option.value)}
                        label={option.label}
                        active={mineOnly === option.value}
                        onClick={() => onMineChange(option.value)}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="mb-2">
                <p className="mb-1.5 flex items-center gap-1.5 px-0.5 text-[10px] font-semibold tracking-[0.08em] text-base-content/50 uppercase">
                  <CheckmarkCircle02Icon size={12} aria-hidden="true" />
                  Status
                </p>
                <div
                  role="radiogroup"
                  aria-label="Filter status publikasi artikel"
                  className="grid grid-cols-2 gap-1"
                >
                  {STATUS_OPTIONS.map((option) => (
                    <FilterChoice
                      key={option.value}
                      label={option.label}
                      active={statusFilter === option.value}
                      onClick={() => onStatusChange(option.value)}
                    />
                  ))}
                </div>
              </div>

              <div className="mb-2.5">
                <p className="mb-1.5 flex items-center gap-1.5 px-0.5 text-[10px] font-semibold tracking-[0.08em] text-base-content/50 uppercase">
                  <UserMultiple02Icon size={12} aria-hidden="true" />
                  Penulis
                </p>
                <DropdownSelect<number | "all">
                  options={authorOptions}
                  value={authorFilter}
                  onChange={onAuthorChange}
                  ariaLabel="Filter penulis artikel"
                  placeholder="Semua penulis"
                  leadingIcon={<UserCircleIcon size={14} aria-hidden="true" />}
                  size="sm"
                  surface="muted"
                  placement="bottom"
                  fullWidth
                />
              </div>
            </FilterPopover>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <DropdownSelect<PostSortOrder>
              options={SORT_OPTIONS}
              value={sortOrder}
              onChange={onSortChange}
              ariaLabel="Urutkan artikel"
              size="sm"
              shape="rounded"
            />

            <DropdownSelect<number>
              options={PER_PAGE_OPTIONS}
              value={perPage}
              onChange={onPerPageChange}
              ariaLabel="Jumlah artikel per halaman"
              size="sm"
              shape="rounded"
            />

            {primaryAction}
          </div>
        </div>
      </search>

      {showSummary && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-base-content/65">
          <span className="font-mono tabular-nums">
            {isLoading ? (
              "Memuat daftar artikel..."
            ) : meta && meta.total > 0 ? (
              <>
                Menampilkan{" "}
                <span className="font-medium text-base-content">
                  {meta.from ?? 1}–{meta.to ?? postsCount}
                </span>{" "}
                dari{" "}
                <span className="font-medium text-base-content">
                  {meta.total}
                </span>{" "}
                artikel
                {summarySuffix ? ` ${summarySuffix}` : ""}
              </>
            ) : (
              "0 artikel ditemukan"
            )}
          </span>
        </div>
      )}
    </section>
  );
}
