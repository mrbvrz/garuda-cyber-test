"use client";

import {
  Activity01Icon,
  AlertCircleIcon,
  FilterResetIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MotionConfig, motion } from "framer-motion";
import Link from "next/link";
import {
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import AuthGuard from "@/components/AuthGuard";
import {
  CheckmarkCircle02Icon,
  UserCircleIcon,
  UserMultiple02Icon,
} from "@/components/hugeicons-animated";
import PaginationBar from "@/components/PaginationBar";
import StatKpiCard, { toOverlaySeries } from "@/components/StatKpiCard";
import { InputField } from "@/components/ui";
import DataTable, {
  DataTableDateTimeCell,
  DataTableSortHeader,
  type DataTableSortDirection,
} from "@/components/ui/DataTable";
import {
  FilterChoice,
  FilterPopover,
} from "@/components/ui/DataTableFilterPopover";
import DropdownSelect, {
  type DropdownOption,
} from "@/components/ui/DropdownSelect";
import UserAvatar from "@/components/UserAvatar";
import { ApiError } from "@/lib/api";
import {
  getServerNullSnapshot,
  getStoredUser,
  getUserRawSnapshot,
  isAdminUser,
  subscribeAuth,
} from "@/lib/auth";
import { fadeUpVariants, staggerContainerVariants } from "@/lib/motion";
import { useActivityLogs } from "@/lib/swr";
import type {
  ActivityCategory,
  ActivityLogItem,
  PaginationMeta,
  User,
} from "@/lib/types";
import { GLASS_BTN_PRIMARY } from "@/lib/ui";

type HistoryColumnSortKey = "actor" | "action" | "description" | "created_at";

const HISTORY_PER_PAGE_OPTIONS: DropdownOption<number>[] = [
  { value: 5, label: "5 per halaman" },
  { value: 10, label: "10 per halaman" },
  { value: 20, label: "20 per halaman" },
];

const CATEGORY_TABS: readonly {
  value: ActivityCategory | "all";
  label: string;
}[] = [
  { value: "all", label: "Semua" },
  { value: "auth", label: "Autentikasi" },
  { value: "post", label: "Artikel" },
  { value: "profile", label: "Profil" },
  { value: "user_management", label: "Pengguna" },
];

const ACTION_OPTIONS: readonly { value: string; label: string }[] = [
  { value: "all", label: "Semua aktivitas" },
  { value: "register", label: "Daftar akun" },
  { value: "login", label: "Login" },
  { value: "logout", label: "Logout" },
  { value: "forgot_password", label: "Lupa kata sandi" },
  { value: "reset_password", label: "Reset kata sandi" },
  { value: "invitation_accepted", label: "Aktivasi undangan" },
  { value: "post_created", label: "Tambah berita" },
  { value: "post_status_changed", label: "Ubah status / draf" },
  { value: "post_updated", label: "Edit berita" },
  { value: "post_deleted", label: "Hapus berita" },
  { value: "name_updated", label: "Ganti nama" },
  { value: "avatar_updated", label: "Ganti avatar" },
  { value: "profile_updated", label: "Edit profil" },
  { value: "password_updated", label: "Ganti kata sandi" },
  { value: "user_invited", label: "Undang pengguna" },
  { value: "user_approved", label: "Setujui pengguna" },
  { value: "user_deactivated", label: "Nonaktifkan pengguna" },
  { value: "user_reactivated", label: "Aktifkan kembali" },
  { value: "user_invitation_resent", label: "Kirim ulang undangan" },
  { value: "user_updated", label: "Edit pengguna" },
  { value: "user_deleted", label: "Hapus pengguna" },
];

function getCategoryMeta(category: ActivityCategory): {
  label: string;
  badgeClass: string;
} {
  switch (category) {
    case "auth":
      return {
        label: "Autentikasi",
        badgeClass: "badge-primary badge-soft",
      };
    case "post":
      return {
        label: "Artikel",
        badgeClass: "badge-info badge-soft",
      };
    case "profile":
      return {
        label: "Profil",
        badgeClass: "badge-secondary badge-soft",
      };
    case "user_management":
    default:
      return {
        label: "Pengguna",
        badgeClass: "badge-warning badge-soft",
      };
  }
}

function getActionMeta(action: string): {
  label: string;
  badgeClass: string;
} {
  switch (action) {
    case "register":
      return { label: "Daftar", badgeClass: "badge-warning badge-soft" };
    case "login":
      return { label: "Login", badgeClass: "badge-success badge-soft" };
    case "logout":
      return { label: "Logout", badgeClass: "badge-ghost" };
    case "forgot_password":
      return { label: "Lupa Sandi", badgeClass: "badge-warning badge-soft" };
    case "reset_password":
      return { label: "Reset Sandi", badgeClass: "badge-primary badge-soft" };
    case "invitation_accepted":
      return { label: "Aktivasi", badgeClass: "badge-success badge-soft" };
    case "post_created":
      return { label: "Tambah Berita", badgeClass: "badge-success badge-soft" };
    case "post_status_changed":
      return {
        label: "Ubah Status/Draf",
        badgeClass: "badge-warning badge-soft",
      };
    case "post_updated":
      return { label: "Edit Berita", badgeClass: "badge-info badge-soft" };
    case "post_deleted":
      return { label: "Hapus Berita", badgeClass: "badge-error badge-soft" };
    case "name_updated":
      return { label: "Ganti Nama", badgeClass: "badge-info badge-soft" };
    case "avatar_updated":
      return { label: "Ganti Avatar", badgeClass: "badge-info badge-soft" };
    case "profile_updated":
      return { label: "Edit Profil", badgeClass: "badge-ghost" };
    case "password_updated":
      return { label: "Ganti Sandi", badgeClass: "badge-primary badge-soft" };
    case "user_invited":
      return { label: "Undang User", badgeClass: "badge-primary badge-soft" };
    case "user_approved":
      return { label: "Setujui User", badgeClass: "badge-success badge-soft" };
    case "user_deactivated":
      return {
        label: "Nonaktifkan User",
        badgeClass: "badge-warning badge-soft",
      };
    case "user_reactivated":
      return { label: "Aktifkan User", badgeClass: "badge-success badge-soft" };
    case "user_invitation_resent":
      return { label: "Kirim Ulang", badgeClass: "badge-info badge-soft" };
    case "user_updated":
      return { label: "Edit User", badgeClass: "badge-ghost" };
    case "user_deleted":
      return { label: "Hapus User", badgeClass: "badge-error badge-soft" };
    default:
      return { label: action, badgeClass: "badge-ghost" };
  }
}

function formatStatusId(value: unknown): string {
  if (value === "draft") return "Draf";
  if (value === "scheduled") return "Terjadwal";
  if (value === "published") return "Terbit";
  return String(value ?? "");
}

function buildMetadataPills(item: ActivityLogItem): string[] {
  const meta = item.metadata;
  if (!meta) return [];

  const pills: string[] = [];
  if (meta.old_status && meta.new_status) {
    pills.push(
      `${formatStatusId(meta.old_status)} → ${formatStatusId(meta.new_status)}`,
    );
  }
  if (meta.old_name && meta.new_name) {
    pills.push(`${String(meta.old_name)} → ${String(meta.new_name)}`);
  }
  if (meta.source) {
    const src =
      meta.source === "preset"
        ? "Preset tema"
        : meta.source === "reset"
          ? "Reset default"
          : "Unggah foto";
    pills.push(`Avatar: ${src}`);
  }
  if (meta.role) {
    pills.push(`Peran: ${meta.role === "admin" ? "Admin" : "Penulis"}`);
  }
  return pills;
}

function DashboardHistoryContent() {
  const searchId = useId();
  const [perPage, setPerPage] = useState<5 | 10 | 20>(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [categoryFilter, setCategoryFilter] = useState<
    ActivityCategory | "all"
  >("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [userIdFilter, setUserIdFilter] = useState<number | "all">("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [columnSort, setColumnSort] = useState<{
    key: HistoryColumnSortKey;
    dir: "asc" | "desc";
  } | null>(null);

  const userRaw = useSyncExternalStore(
    subscribeAuth,
    getUserRawSnapshot,
    getServerNullSnapshot,
  );

  const currentUser = useMemo<User | null>(() => {
    if (!userRaw) return getStoredUser();
    try {
      return JSON.parse(userRaw) as User;
    } catch {
      return getStoredUser();
    }
  }, [userRaw]);

  const isAdmin = isAdminUser(currentUser);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  const {
    data: logsResponse,
    error: logsError,
    isLoading: isSWRLoading,
    isValidating,
    mutate,
  } = useActivityLogs(
    currentPage,
    perPage,
    {
      category: categoryFilter,
      action: actionFilter,
      user_id: userIdFilter,
      search: debouncedSearch,
    },
    {
      enabled: isAdmin,
      onSuccess: (res) => {
        if (
          res.data.length === 0 &&
          res.meta.last_page >= 1 &&
          currentPage > res.meta.last_page
        ) {
          setCurrentPage(res.meta.last_page);
        }
      },
    },
  );

  const logs: ActivityLogItem[] = useMemo(
    () => logsResponse?.data ?? [],
    [logsResponse?.data],
  );
  const meta: PaginationMeta | null = logsResponse?.meta ?? null;
  const summary = logsResponse?.summary ?? null;
  const actors = useMemo(
    () => logsResponse?.actors ?? [],
    [logsResponse?.actors],
  );
  const isLoading = isSWRLoading || (!logsResponse && isValidating);

  const actionDropdownOptions = useMemo<DropdownOption<string>[]>(
    () => ACTION_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label })),
    [],
  );

  const actorDropdownOptions = useMemo<DropdownOption<number | "all">[]>(
    () => [
      { value: "all", label: "Semua pengguna" },
      ...actors.map((actor) => ({ value: actor.id, label: actor.name })),
    ],
    [actors],
  );

  const toggleColumnSort = (key: HistoryColumnSortKey) => {
    setColumnSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };

  const sortedLogs = useMemo(() => {
    if (!columnSort) return logs;
    const factor = columnSort.dir === "asc" ? 1 : -1;
    return [...logs].sort((a, b) => {
      switch (columnSort.key) {
        case "actor":
          return (
            a.actor_name.localeCompare(b.actor_name, "id", {
              sensitivity: "base",
            }) * factor
          );
        case "action":
          return a.action.localeCompare(b.action, "id") * factor;
        case "description":
          return (
            a.description.localeCompare(b.description, "id", {
              sensitivity: "base",
            }) * factor
          );
        case "created_at":
          return (
            (new Date(a.created_at ?? 0).getTime() -
              new Date(b.created_at ?? 0).getTime()) *
            factor
          );
      }
    });
  }, [logs, columnSort]);

  const getAriaSort = (key: HistoryColumnSortKey): DataTableSortDirection => {
    if (columnSort?.key !== key) return "none";
    return columnSort.dir === "asc" ? "ascending" : "descending";
  };

  const renderSortHeader = (
    label: string,
    key: HistoryColumnSortKey,
    align: "left" | "right" = "left",
  ) => (
    <DataTableSortHeader
      label={label}
      sortDirection={getAriaSort(key)}
      align={align}
      onToggle={() => toggleColumnSort(key)}
    />
  );

  const errorMessage = logsError
    ? logsError instanceof ApiError
      ? logsError.body
      : "Gagal memuat riwayat aktivitas. Silakan coba beberapa saat lagi."
    : null;

  const handleResetFilters = () => {
    setCategoryFilter("all");
    setActionFilter("all");
    setUserIdFilter("all");
    setSearchInput("");
    setDebouncedSearch("");
    setCurrentPage(1);
    if (errorMessage) {
      void mutate();
    }
  };

  const activeFilterCount =
    (categoryFilter !== "all" ? 1 : 0) +
    (actionFilter !== "all" ? 1 : 0) +
    (userIdFilter !== "all" ? 1 : 0);

  const hasActiveFilters =
    activeFilterCount > 0 ||
    searchInput.trim() !== "" ||
    debouncedSearch !== "";

  const totalLogs = summary?.total_logs ?? 0;
  const todayLogs = summary?.today_logs ?? 0;
  const postLogs = summary?.post_logs ?? 0;
  const authProfileLogs =
    (summary?.auth_logs ?? 0) + (summary?.profile_logs ?? 0);

  const statCards = [
    {
      label: "Total aktivitas",
      value: isLoading && !summary ? "—" : String(totalLogs),
      desc: "Seluruh jejak audit tersimpan",
      valueClassName: "text-base-content",
      chartStroke: "var(--color-base-content)",
      chartStrokeOpacity: 0.32,
      chartFillOpacity: 0.14,
      chartData: toOverlaySeries(
        totalLogs > 0
          ? [28, 46, 38, 62, 54, 78, 86]
          : [22, 34, 26, 40, 32, 38, 30],
      ),
    },
    {
      label: "Aktivitas hari ini",
      value: isLoading && !summary ? "—" : String(todayLogs),
      desc: "Tercatat sepanjang hari ini",
      valueClassName: "text-primary",
      chartStroke: "var(--color-primary)",
      chartStrokeOpacity: todayLogs > 0 ? 0.68 : 0.45,
      chartFillOpacity: todayLogs > 0 ? 0.24 : 0.16,
      chartData: toOverlaySeries(
        todayLogs > 0
          ? [26, 44, 62, 50, 72, 66, 86]
          : [24, 38, 28, 44, 32, 36, 28],
      ),
    },
    {
      label: "Berita & status draf",
      value: isLoading && !summary ? "—" : String(postLogs),
      desc: "Tambah, edit, ubah draf & hapus",
      valueClassName: "text-info",
      chartStroke: "var(--color-info)",
      chartStrokeOpacity: postLogs > 0 ? 0.68 : 0.45,
      chartFillOpacity: postLogs > 0 ? 0.24 : 0.16,
      chartData: toOverlaySeries(
        postLogs > 0
          ? [28, 48, 38, 64, 56, 78, 84]
          : [22, 34, 26, 40, 30, 36, 26],
      ),
    },
    {
      label: "Autentikasi & profil",
      value: isLoading && !summary ? "—" : String(authProfileLogs),
      desc: "Daftar, login, sandi, nama & avatar",
      valueClassName: "text-success",
      chartStroke: "var(--color-success)",
      chartStrokeOpacity: authProfileLogs > 0 ? 0.68 : 0.45,
      chartFillOpacity: authProfileLogs > 0 ? 0.24 : 0.16,
      chartData: toOverlaySeries(
        authProfileLogs > 0
          ? [30, 52, 42, 70, 58, 82, 78]
          : [20, 32, 24, 38, 28, 34, 26],
      ),
    },
  ];

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-base-content/12 bg-base-200 p-8 text-center">
        <span className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-warning/25 bg-warning/10 text-warning">
          <HugeiconsIcon
            icon={AlertCircleIcon}
            size={22}
            strokeWidth={1.6}
            aria-hidden="true"
          />
        </span>
        <h1 className="font-headline text-2xl font-normal tracking-tight text-base-content">
          Halaman Khusus Administrator
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-base-content/70">
          Menu Riwayat Aktivitas hanya dapat diakses oleh akun administrator
          redaksi.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Link
            href="/dashboard"
            className={`${GLASS_BTN_PRIMARY} btn-sm h-9 min-h-9 gap-1.5 px-4 text-xs font-medium`}
          >
            <span>Kembali ke Dasbor</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        variants={staggerContainerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        {/* Header */}
        <motion.div
          variants={fadeUpVariants}
          className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
        >
          <div>
            <h1
              id="history-heading"
              className="font-headline text-2xl leading-[1.12] font-normal tracking-tight text-base-content sm:text-3xl"
            >
              Riwayat
            </h1>
            <p className="mt-1.5 text-sm text-base-content/70">
              Pantau seluruh aktivitas pengguna: pendaftaran, login, lupa kata
              sandi, tambah/hapus berita, ubah draf, ganti nama, dan ganti
              avatar
            </p>
          </div>
        </motion.div>

        {/* 4 KPI Summary Cards */}
        <motion.div
          variants={fadeUpVariants}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {statCards.map((stat) => (
            <StatKpiCard
              key={stat.label}
              label={stat.label}
              value={stat.value}
              desc={stat.desc}
              valueClassName={stat.valueClassName}
              chartData={stat.chartData}
              chartStroke={stat.chartStroke}
              chartStrokeOpacity={stat.chartStrokeOpacity}
              chartFillOpacity={stat.chartFillOpacity}
            />
          ))}
        </motion.div>

        {/* Activity Table Container */}
        <motion.div variants={fadeUpVariants}>
          <DataTable
            labelledBy="history-heading"
            isLoading={isLoading}
            error={
              errorMessage
                ? {
                    title: "Gagal memuat riwayat aktivitas",
                    message: errorMessage,
                    onRetry: () => void mutate(),
                  }
                : null
            }
            empty={
              logs.length === 0
                ? {
                    icon: (
                      <HugeiconsIcon
                        icon={Activity01Icon}
                        size={18}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    ),
                    title: hasActiveFilters
                      ? "Riwayat tidak ditemukan"
                      : "Belum ada aktivitas tercatat",
                    message: hasActiveFilters
                      ? "Tidak ada catatan aktivitas yang cocok dengan filter atau pencarian Anda."
                      : "Aktivitas login, pendaftaran, pengelolaan artikel, dan perubahan profil akan muncul otomatis di sini.",
                    action: hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className={`${GLASS_BTN_PRIMARY} btn-sm h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
                      >
                        <HugeiconsIcon
                          icon={FilterResetIcon}
                          size={15}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                        <span>Reset filter</span>
                      </button>
                    ) : null,
                  }
                : null
            }
            columns={[
              {
                header: renderSortHeader("Pengguna", "actor"),
                className: "pl-5",
                sortDirection: getAriaSort("actor"),
              },
              {
                header: renderSortHeader("Aktivitas", "action"),
                sortDirection: getAriaSort("action"),
              },
              {
                header: renderSortHeader("Keterangan", "description"),
                sortDirection: getAriaSort("description"),
              },
              {
                header: renderSortHeader("Waktu & IP", "created_at", "right"),
                className: "pr-5 text-right",
                sortDirection: getAriaSort("created_at"),
              },
            ]}
            toolbar={
              <search aria-label="Filter dan pencarian riwayat aktivitas">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setDebouncedSearch(searchInput.trim());
                        setCurrentPage(1);
                      }}
                      className="w-full sm:w-64 lg:w-72"
                    >
                      <label htmlFor={searchId} className="sr-only">
                        Cari aktivitas, nama, email, atau judul berita
                      </label>
                      <InputField
                        id={searchId}
                        name="search"
                        type="search"
                        size="sm"
                        shape="rounded"
                        surface="base-200"
                        value={searchInput}
                        onChange={(e) => setSearchInput(e.target.value)}
                        placeholder="Cari pengguna, berita, atau detail..."
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        enterKeyHint="search"
                        clearable
                        clearLabel="Hapus kata kunci pencarian"
                        onClear={() => {
                          setSearchInput("");
                          setDebouncedSearch("");
                          setCurrentPage(1);
                        }}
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
                      title="Filter riwayat"
                      ariaLabel="Menu filter riwayat aktivitas"
                      activeCount={activeFilterCount}
                      onReset={() => {
                        setCategoryFilter("all");
                        setActionFilter("all");
                        setUserIdFilter("all");
                        setCurrentPage(1);
                      }}
                    >
                      <div className="mb-2">
                        <p className="mb-1.5 flex items-center gap-1.5 px-0.5 text-[10px] font-semibold tracking-[0.08em] text-base-content/50 uppercase">
                          <CheckmarkCircle02Icon size={12} aria-hidden="true" />
                          Kategori
                        </p>
                        <div
                          role="radiogroup"
                          aria-label="Kategori riwayat aktivitas"
                          className="grid grid-cols-2 gap-1"
                        >
                          {CATEGORY_TABS.map((tab) => (
                            <FilterChoice
                              key={tab.value}
                              label={tab.label}
                              active={categoryFilter === tab.value}
                              onClick={() => {
                                setCategoryFilter(tab.value);
                                setCurrentPage(1);
                              }}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="mb-2">
                        <p className="mb-1.5 flex items-center gap-1.5 px-0.5 text-[10px] font-semibold tracking-[0.08em] text-base-content/50 uppercase">
                          <CheckmarkCircle02Icon size={12} aria-hidden="true" />
                          Jenis Aktivitas
                        </p>
                        <DropdownSelect<string>
                          options={actionDropdownOptions}
                          value={actionFilter}
                          onChange={(val) => {
                            setActionFilter(val);
                            setCurrentPage(1);
                          }}
                          ariaLabel="Filter jenis aktivitas"
                          size="sm"
                          surface="muted"
                          placement="bottom"
                          fullWidth
                        />
                      </div>

                      <div className="mb-2.5">
                        <p className="mb-1.5 flex items-center gap-1.5 px-0.5 text-[10px] font-semibold tracking-[0.08em] text-base-content/50 uppercase">
                          <UserMultiple02Icon size={12} aria-hidden="true" />
                          Pengguna
                        </p>
                        <DropdownSelect<number | "all">
                          options={actorDropdownOptions}
                          value={userIdFilter}
                          onChange={(val) => {
                            setUserIdFilter(val);
                            setCurrentPage(1);
                          }}
                          ariaLabel="Filter berdasarkan pengguna"
                          leadingIcon={
                            <UserCircleIcon size={14} aria-hidden="true" />
                          }
                          size="sm"
                          surface="muted"
                          placement="bottom"
                          fullWidth
                        />
                      </div>
                    </FilterPopover>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <DropdownSelect<number>
                      options={HISTORY_PER_PAGE_OPTIONS}
                      value={perPage}
                      onChange={(val) => {
                        setPerPage(val === 20 ? 20 : val === 5 ? 5 : 10);
                        setCurrentPage(1);
                      }}
                      ariaLabel="Jumlah log per halaman"
                      size="sm"
                      shape="rounded"
                    />
                  </div>
                </div>
              </search>
            }
            footer={
              meta ? (
                <PaginationBar
                  currentPage={meta.current_page}
                  lastPage={meta.last_page}
                  total={meta.total}
                  isLoading={isLoading}
                  itemLabel="aktivitas"
                  onPageChange={(page) => setCurrentPage(page)}
                />
              ) : null
            }
          >
            {sortedLogs.map((item) => {
              const catMeta = getCategoryMeta(item.category);
              const actMeta = getActionMeta(item.action);
              const metadataPills = buildMetadataPills(item);
              const actorAvatar = item.actor?.avatar ?? null;

              return (
                <tr
                  key={item.id}
                  className="border-b border-base-content/10 align-top transition-colors duration-150 last:border-b-0 hover:bg-base-300/35"
                >
                  <th
                    scope="row"
                    className="pl-5 font-medium whitespace-nowrap"
                  >
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        name={item.actor_name}
                        avatar={actorAvatar}
                        sizeClass="h-9 w-9"
                        alt={`Avatar ${item.actor_name}`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-base-content">
                          {item.actor_name}
                        </p>
                        <p className="font-mono text-[11px] font-normal text-base-content/60">
                          {item.actor_email ?? "—"}
                        </p>
                      </div>
                    </div>
                  </th>

                  <td className="whitespace-nowrap">
                    <div className="flex flex-col items-start gap-1">
                      <span
                        className={`badge badge-sm font-medium ${actMeta.badgeClass}`}
                      >
                        {actMeta.label}
                      </span>
                      <span
                        className={`badge badge-xs font-medium ${catMeta.badgeClass}`}
                      >
                        {catMeta.label}
                      </span>
                    </div>
                  </td>

                  <td className="max-w-md">
                    <p className="text-sm leading-snug text-base-content">
                      {item.description}
                    </p>
                    {metadataPills.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {metadataPills.map((pill) => (
                          <span
                            key={pill}
                            className="rounded-md border border-base-content/10 bg-base-100 px-2 py-0.5 font-mono text-[11px] text-base-content/70"
                          >
                            {pill}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>

                  <td className="pr-5 text-right whitespace-nowrap">
                    <DataTableDateTimeCell
                      value={item.created_at}
                      align="right"
                      secondary={
                        <span className="mt-0.5 font-mono text-[10px] text-base-content/50">
                          {item.ip_address ?? "127.0.0.1"}
                        </span>
                      }
                    />
                  </td>
                </tr>
              );
            })}
          </DataTable>
        </motion.div>
      </motion.div>
    </MotionConfig>
  );
}

export default function DashboardHistoryPage() {
  return (
    <AuthGuard>
      <DashboardHistoryContent />
    </AuthGuard>
  );
}
