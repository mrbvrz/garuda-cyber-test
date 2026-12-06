"use client";

import { InformationCircleIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArchitecturalFlutedColumns,
  ArchitecturalVerticalGridAndGlow,
  useResolvedIsDark,
} from "@/components/ArchitecturalFlutedBackdrop";
import BrandLogo from "@/components/BrandLogo";
import GlobalSearchModal, {
  openGlobalSearchModal,
} from "@/components/GlobalSearchModal";
import {
  Clock01Icon,
  DashboardSquare01Icon,
  FileEditIcon,
  Logout01Icon,
  Menu01Icon,
  Notification03Icon,
  PanelLeftIcon,
  Search01Icon,
  UserCircleIcon,
  UserMultiple02Icon,
} from "@/components/hugeicons-animated";
import { ThemeCycleButton } from "@/components/ThemeSwitcher";
import UserAvatar from "@/components/UserAvatar";
import {
  ModalActions,
  ModalButton,
  ModalHeader,
  ModalShell,
} from "@/components/ui/ModalShell";
import { logoutUser } from "@/lib/api";
import {
  getServerNullSnapshot,
  getTokenSnapshot,
  getUserRawSnapshot,
  isAdminUser,
  subscribeAuth,
} from "@/lib/auth";
import {
  formatIndonesianDate,
  getPostStatusBadgeMeta,
} from "@/lib/format";
import { notifyApiError, notifyApiSuccess } from "@/lib/notify";
import {
  clearAllSWRCache,
  useDashboardRecentPosts,
  useDashboardTotalPosts,
} from "@/lib/swr";
import type { User } from "@/lib/types";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const [isNotificationMenuOpen, setIsNotificationMenuOpen] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [isHeaderScrolled, setIsHeaderScrolled] = useState(false);

  const drawerToggleRef = useRef<HTMLInputElement>(null);
  const accountMenuContainerRef = useRef<HTMLDivElement>(null);
  const notificationContainerRef = useRef<HTMLDivElement>(null);
  const logoutDialogRef = useRef<HTMLDialogElement>(null);

  const token = useSyncExternalStore(
    subscribeAuth,
    getTokenSnapshot,
    getServerNullSnapshot,
  );

  const userRaw = useSyncExternalStore(
    subscribeAuth,
    getUserRawSnapshot,
    getServerNullSnapshot,
  );

  const currentUser = useMemo<User | null>(() => {
    if (!userRaw) return null;
    try {
      return JSON.parse(userRaw) as User;
    } catch {
      return null;
    }
  }, [userRaw]);

  const isDark = useResolvedIsDark();
  const isAdmin = isAdminUser(currentUser);
  const { data: totalPostsData } = useDashboardTotalPosts(Boolean(token));
  const { data: recentPostsData } = useDashboardRecentPosts(Boolean(token));
  const stats = totalPostsData?.data ?? null;
  const recentPosts = recentPostsData?.data.recent_posts ?? [];

  useEffect(() => {
    const syncScroll = () => {
      setIsHeaderScrolled(window.scrollY > 8);
    };
    syncScroll();
    window.addEventListener("scroll", syncScroll, { passive: true });
    return () => window.removeEventListener("scroll", syncScroll);
  }, []);

  useEffect(() => {
    if (!isAccountMenuOpen && !isNotificationMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        isAccountMenuOpen &&
        accountMenuContainerRef.current &&
        !accountMenuContainerRef.current.contains(target)
      ) {
        setIsAccountMenuOpen(false);
      }
      if (
        isNotificationMenuOpen &&
        notificationContainerRef.current &&
        !notificationContainerRef.current.contains(target)
      ) {
        setIsNotificationMenuOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsAccountMenuOpen(false);
        setIsNotificationMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isAccountMenuOpen, isNotificationMenuOpen]);

  useEffect(() => {
    const dialog = logoutDialogRef.current;
    if (!dialog) return;
    if (isLogoutConfirmOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isLogoutConfirmOpen && dialog.open) {
      dialog.close();
    }
  }, [isLogoutConfirmOpen]);

  const closeMobileDrawer = () => {
    if (drawerToggleRef.current) {
      drawerToggleRef.current.checked = false;
    }
  };

  const handleOpenSearch = () => {
    setIsAccountMenuOpen(false);
    setIsNotificationMenuOpen(false);
    closeMobileDrawer();
    openGlobalSearchModal();
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      const message = await logoutUser();
      await clearAllSWRCache();
      setIsLogoutConfirmOpen(false);
      notifyApiSuccess(message);
      router.push("/login");
    } catch (error) {
      await clearAllSWRCache();
      setIsLogoutConfirmOpen(false);
      notifyApiError(error, {
        header: "Gagal Mengakhiri Sesi",
        body: "Gagal mengakhiri sesi di server, sesi lokal dibersihkan.",
      });
      router.push("/login");
    } finally {
      setIsLoggingOut(false);
    }
  };

  const workspaceItems = [
    {
      href: "/dashboard",
      label: "Dasbor",
      icon: DashboardSquare01Icon,
      badge: null as string | null,
    },
    {
      href: "/dashboard/posts",
      label: "Artikel",
      icon: FileEditIcon,
      badge: stats ? stats.total_posts.toLocaleString("id-ID") : null,
    },
    {
      href: "/dashboard/about",
      label: "Tentang",
      icon: ({ size = 16 }: { size?: number }) => (
        <HugeiconsIcon
          icon={InformationCircleIcon}
          size={size}
          strokeWidth={1.7}
          aria-hidden="true"
        />
      ),
      badge: null as string | null,
    },
  ];

  const managementItems = isAdmin
    ? [
        {
          href: "/dashboard/users",
          label: "Pengguna",
          icon: UserMultiple02Icon,
        },
        {
          href: "/dashboard/history",
          label: "Riwayat",
          icon: Clock01Icon,
        },
      ]
    : [];

  const isCreatePostRoute = pathname === "/dashboard/posts/create";

  const activeLabel =
    pathname === "/dashboard/posts"
      ? "Artikel"
      : isCreatePostRoute
        ? "Editor artikel"
        : pathname === "/dashboard/about"
          ? "Tentang"
          : pathname === "/dashboard/users"
            ? "Pengguna"
            : pathname === "/dashboard/history"
              ? "Riwayat"
              : pathname === "/dashboard/profile"
                ? "Profil"
                : "Dasbor";

  const roleText = isAdmin ? "Admin Redaksi" : "Penulis";
  const hasNotifications =
    (stats?.scheduled_posts ?? 0) > 0 || recentPosts.length > 0;

  return (
    <div className="drawer lg:drawer-open min-h-dvh bg-base-300 text-base-content">
      <input
        ref={drawerToggleRef}
        id="dashboard-drawer"
        type="checkbox"
        className="drawer-toggle"
      />

      {/* Inset Floating Content Panel (Navbar + Page Content Together Inside Rounded Card) */}
      <div className="drawer-content flex min-h-dvh min-w-0 flex-col bg-base-300 lg:py-2.5 lg:pr-2.5">
        <div className="dashboard-inset-panel relative flex min-h-dvh min-w-0 flex-1 flex-col bg-base-100 lg:min-h-[calc(100dvh-1.25rem)] lg:overflow-clip lg:rounded-3xl lg:border lg:border-base-content/10">
          {/* Subtle Atmospheric Top Wash */}
          <div
            aria-hidden="true"
            className="dashboard-header-wash pointer-events-none absolute inset-x-0 top-0 h-56"
          />

          {/* Top Navbar Inside Inset Content Panel */}
          <header
            data-scrolled={isHeaderScrolled ? "true" : "false"}
            className={`sticky top-0 z-30 flex h-14 w-full items-center justify-between gap-3 border-b px-4 transition-all duration-200 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center md:px-7 ${
              isHeaderScrolled
                ? "border-base-content/12 bg-base-100/72 shadow-[0_8px_28px_-14px_rgba(24,20,16,0.18)] backdrop-blur-xl backdrop-saturate-150"
                : "border-transparent bg-transparent backdrop-blur-none"
            }`}
          >
            {/* Left: Mobile Drawer Button + Active Page Title */}
            <div className="flex min-w-0 items-center gap-2.5 sm:justify-self-start">
              <label
                htmlFor="dashboard-drawer"
                aria-label="Buka menu sidebar"
                className="btn btn-ghost btn-square drawer-button h-8 min-h-8 w-8 shrink-0 rounded-lg lg:hidden"
              >
                <Menu01Icon size={16} aria-hidden="true" />
              </label>

              <span className="truncate text-sm font-medium text-base-content">
                {activeLabel}
              </span>
            </div>

            {/* Center: Desktop Global Search Pill */}
            <button
              type="button"
              onClick={handleOpenSearch}
              aria-label="Buka pencarian global"
              className="hidden h-9 w-56 items-center justify-between gap-2 rounded-xl border border-base-content/12 bg-base-200/60 px-3 text-xs text-base-content/55 backdrop-blur-sm transition-colors duration-150 hover:border-base-content/25 hover:bg-base-200/90 hover:text-base-content sm:inline-flex sm:justify-self-center md:w-72 lg:w-80"
            >
              <span className="inline-flex min-w-0 items-center gap-2">
                <Search01Icon
                  size={14}
                  className="shrink-0 text-base-content/60"
                  aria-hidden="true"
                />
                <span className="truncate">Cari artikel &amp; menu...</span>
              </span>
              <kbd className="shrink-0 rounded-md border border-base-content/10 bg-base-200 px-1.5 py-0.5 font-mono text-[10px] font-medium text-base-content/60">
                Ctrl+K
              </kbd>
            </button>

            {/* Right Controls: Mobile Search, Theme Switcher, Notification Bell, Divider, User Avatar */}
            <div className="flex shrink-0 items-center gap-1.5 sm:justify-self-end">
              {/* Mobile Search Icon Button */}
              <button
                type="button"
                onClick={handleOpenSearch}
                aria-label="Buka pencarian global"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-base-content/12 bg-base-200/60 text-base-content/75 backdrop-blur-sm transition-colors duration-150 hover:border-base-content/25 hover:bg-base-200/90 hover:text-base-content sm:hidden"
              >
                <Search01Icon size={16} aria-hidden="true" />
              </button>

              {/* Single-Button Cycling Theme Selector (Light -> Dark -> System) */}
              <ThemeCycleButton />

              {/* Notification Bell + Dropdown */}
              <div ref={notificationContainerRef} className="relative">
                <button
                  type="button"
                  aria-label="Notifikasi aktivitas redaksi"
                  aria-expanded={isNotificationMenuOpen}
                  onClick={() => {
                    setIsAccountMenuOpen(false);
                    setIsNotificationMenuOpen((prev) => !prev);
                  }}
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl text-base-content/75 transition-colors duration-150 hover:bg-base-content/8 hover:text-base-content"
                >
                  <Notification03Icon size={16} aria-hidden="true" />
                  {hasNotifications && (
                    <span
                      className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-warning ring-2 ring-base-200"
                      aria-hidden="true"
                    />
                  )}
                </button>

                {isNotificationMenuOpen && (
                  <div
                    role="region"
                    aria-label="Ringkasan notifikasi redaksi"
                    className="absolute top-full right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-base-content/12 bg-base-200 p-3 shadow-xl sm:w-88"
                  >
                    <div className="border-b border-base-content/10 pb-2">
                      <p className="text-xs font-semibold text-base-content">
                        Notifikasi Artikel
                      </p>
                    </div>

                    <div className="space-y-1.5 py-2.5">
                      {recentPosts.length > 0 ? (
                        recentPosts.slice(0, 4).map((post) => {
                          const authorName = post.user?.name ?? "Penulis";
                          const activityVerb =
                            post.status === "published"
                              ? "menerbitkan artikel baru"
                              : post.status === "scheduled"
                                ? "menjadwalkan artikel baru"
                                : "membuat draf artikel baru";
                          const statusMeta = getPostStatusBadgeMeta(
                            post.status,
                            post.published_at,
                          );
                          const targetHref =
                            post.status === "published"
                              ? `/posts/${post.slug || post.id}`
                              : `/dashboard/posts/preview?slug=${post.slug || post.id}`;

                          return (
                            <Link
                              key={post.id}
                              href={targetHref}
                              onClick={() => setIsNotificationMenuOpen(false)}
                              className="flex items-start gap-2.5 rounded-xl px-2.5 py-2 transition-colors duration-150 hover:bg-base-300/75"
                            >
                              <UserAvatar
                                name={authorName}
                                avatar={post.user?.avatar}
                                sizeClass="h-7 w-7 mt-0.5"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs leading-snug text-base-content/85">
                                  <span className="font-semibold text-base-content">
                                    {authorName}
                                  </span>{" "}
                                  {activityVerb}
                                </p>
                                <p className="mt-0.5 line-clamp-1 text-xs font-medium text-base-content">
                                  {post.title}
                                </p>
                                <p className="mt-1 flex items-center gap-1.5 font-mono text-[10px] text-base-content/55 tabular-nums">
                                  <span
                                    className={`inline-block h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                                    aria-hidden="true"
                                  />
                                  <span>{statusMeta.label}</span>
                                  <span aria-hidden="true">&middot;</span>
                                  <span>
                                    {formatIndonesianDate(
                                      post.published_at ?? post.created_at,
                                    )}
                                  </span>
                                </p>
                              </div>
                            </Link>
                          );
                        })
                      ) : (
                        <p className="px-2 py-2 text-xs text-base-content/60">
                          Belum ada aktivitas artikel terbaru untuk ditampilkan.
                        </p>
                      )}
                    </div>

                    <div className="border-t border-base-content/10 pt-2">
                      <Link
                        href="/dashboard/posts"
                        onClick={() => setIsNotificationMenuOpen(false)}
                        className="flex w-full items-center justify-center rounded-xl bg-base-300/75 px-3 py-1.5 text-xs font-medium text-base-content/85 transition-colors duration-150 hover:bg-base-300"
                      >
                        Lihat semua artikel
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              <span
                className="mx-0.5 h-5 w-px bg-base-content/12"
                aria-hidden="true"
              />

              {/* Top-Right Avatar Dropdown Trigger */}
              <div ref={accountMenuContainerRef} className="relative">
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={isAccountMenuOpen}
                  aria-label="Buka menu akun"
                  onClick={() => {
                    setIsNotificationMenuOpen(false);
                    setIsAccountMenuOpen((prev) => !prev);
                  }}
                  className="flex items-center rounded-xl p-0.5 transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <UserAvatar
                    name={currentUser?.name}
                    avatar={currentUser?.avatar}
                    isActive={Boolean(currentUser)}
                    highlightPrimary
                    sizeClass="h-8 w-8"
                    alt={currentUser?.name ?? "Avatar akun"}
                    activeLabel="Sesi sedang aktif"
                  />
                </button>

                {isAccountMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Menu akun pengguna"
                    className="absolute top-full right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-base-content/14 bg-base-200 p-2 shadow-xl"
                  >
                    {/* Account Header */}
                    <div className="border-b border-base-content/10 px-2.5 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-base-content">
                          {currentUser ? currentUser.name : "Pratinjau lokal"}
                        </p>
                        <span className="shrink-0 rounded-md bg-primary/12 px-1.5 py-0.5 text-[11px] font-medium text-primary">
                          {roleText}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-base-content/60">
                        {currentUser ? currentUser.email : "Meja redaksi aktif"}
                      </p>
                    </div>

                    {/* Profile & Settings Links */}
                    <div className="space-y-0.5 py-1.5">
                      <Link
                        href="/dashboard/profile"
                        role="menuitem"
                        onClick={() => {
                          setIsAccountMenuOpen(false);
                          closeMobileDrawer();
                        }}
                        className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-base-content/85 transition-colors duration-150 hover:bg-base-300/80 hover:text-base-content"
                      >
                        <UserCircleIcon
                          size={15}
                          className="text-primary"
                          aria-hidden="true"
                        />
                        <span>Profil</span>
                      </Link>

                      <Link
                        href="/dashboard/about"
                        role="menuitem"
                        onClick={() => {
                          setIsAccountMenuOpen(false);
                          closeMobileDrawer();
                        }}
                        className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-base-content/85 transition-colors duration-150 hover:bg-base-300/80 hover:text-base-content"
                      >
                        <HugeiconsIcon
                          icon={InformationCircleIcon}
                          size={15}
                          className="text-base-content/70"
                          aria-hidden="true"
                        />
                        <span>Tentang</span>
                      </Link>
                    </div>

                    {/* Logout Trigger */}
                    <div className="border-t border-base-content/10 pt-1.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsAccountMenuOpen(false);
                          setIsLogoutConfirmOpen(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-error transition-colors duration-150 hover:bg-error/10"
                      >
                        <Logout01Icon size={15} aria-hidden="true" />
                        <span>Keluar</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="relative z-10 mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
            {children}
          </main>
        </div>
      </div>

      {/* Left Sidebar Rail */}
      <div className="drawer-side z-30">
        <label
          htmlFor="dashboard-drawer"
          aria-label="Tutup menu sidebar"
          className="drawer-overlay"
        />
        <aside
          className={`relative flex min-h-full flex-col justify-between overflow-hidden bg-base-300 py-3.5 text-base-content transition-all duration-200 max-lg:border-r max-lg:border-base-content/10 ${
            isSidebarCollapsed
              ? "w-64 px-3 lg:w-[72px] lg:px-2.5"
              : "w-64 px-3.5"
          }`}
        >
          <ArchitecturalVerticalGridAndGlow isDark={isDark} showGrid={false} />
          <div className="relative z-10 space-y-4">
            {/* Top Sidebar Brand + Collapse Toggle Row (aligned with panel navbar height) */}
            <div
              className={`flex h-12 items-center ${
                isSidebarCollapsed
                  ? "justify-between px-1 lg:justify-center lg:px-0"
                  : "justify-between gap-2 px-1"
              }`}
            >
              <Link
                href="/dashboard"
                onClick={closeMobileDrawer}
                className={`inline-flex shrink-0 items-center transition-opacity duration-150 hover:opacity-85 ${
                  isSidebarCollapsed ? "lg:hidden" : ""
                }`}
              >
                <BrandLogo size="sm" />
              </Link>

              <button
                type="button"
                onClick={() => setIsSidebarCollapsed((prev) => !prev)}
                aria-label={
                  isSidebarCollapsed ? "Perluas sidebar" : "Perkecil sidebar"
                }
                aria-pressed={isSidebarCollapsed}
                title={
                  isSidebarCollapsed ? "Perluas sidebar" : "Perkecil sidebar"
                }
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-base-content/10 bg-base-200/75 text-base-content/70 transition-colors duration-150 hover:border-base-content/20 hover:bg-base-200 hover:text-base-content lg:inline-flex"
              >
                <PanelLeftIcon size={16} aria-hidden="true" />
              </button>
            </div>

            {/* Navigation Groups */}
            <nav aria-label="Menu dashboard" className="space-y-5">
              <div>
                {!isSidebarCollapsed && (
                  <div className="mb-1.5 px-2.5 text-xs font-medium text-base-content/55">
                    Workspace
                  </div>
                )}
                <ul className="space-y-1">
                  {workspaceItems.map((item) => {
                    const active =
                      item.href === "/dashboard/posts"
                        ? pathname === "/dashboard/posts" ||
                          pathname.startsWith("/dashboard/posts/")
                        : pathname === item.href;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={closeMobileDrawer}
                          aria-current={active ? "page" : undefined}
                          title={isSidebarCollapsed ? item.label : undefined}
                          className={`flex min-h-9 items-center rounded-xl py-1.5 text-sm transition-colors duration-150 ${
                            isSidebarCollapsed
                              ? "justify-between px-2.5 lg:justify-center lg:px-0"
                              : "justify-between gap-2.5 px-2.5"
                          } ${
                            active
                              ? "dashboard-nav-active border border-base-content/10 bg-base-200 font-medium text-base-content"
                              : "font-normal text-base-content/70 hover:bg-base-200/60 hover:text-base-content"
                          }`}
                        >
                          <span className="inline-flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex w-4 shrink-0 items-center justify-center ${
                                active ? "text-primary" : "text-base-content/60"
                              }`}
                            >
                              <item.icon size={16} aria-hidden="true" />
                            </span>
                            <span
                              className={`truncate ${
                                isSidebarCollapsed ? "lg:hidden" : ""
                              }`}
                            >
                              {item.label}
                            </span>
                          </span>
                          {item.badge !== null && (
                            <span
                              className={`shrink-0 rounded-md border border-primary/20 bg-primary/12 px-1.5 py-0.5 font-mono text-[11px] font-medium text-primary tabular-nums ${
                                isSidebarCollapsed ? "lg:hidden" : ""
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {managementItems.length > 0 && (
                <div className="border-t border-base-content/8 pt-4">
                  {!isSidebarCollapsed && (
                    <div className="mb-1.5 px-2.5 text-xs font-medium text-base-content/55">
                      Administrasi
                    </div>
                  )}
                  <ul className="space-y-1">
                    {managementItems.map((item) => {
                      const active = pathname === item.href;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={closeMobileDrawer}
                            aria-current={active ? "page" : undefined}
                            title={isSidebarCollapsed ? item.label : undefined}
                            className={`flex min-h-9 items-center rounded-xl py-1.5 text-sm transition-colors duration-150 ${
                              isSidebarCollapsed
                                ? "gap-2.5 px-2.5 lg:justify-center lg:px-0"
                                : "gap-2.5 px-2.5"
                            } ${
                              active
                                ? "dashboard-nav-active border border-base-content/10 bg-base-200 font-medium text-base-content"
                                : "font-normal text-base-content/70 hover:bg-base-200/60 hover:text-base-content"
                            }`}
                          >
                            <span
                              className={`flex w-4 shrink-0 items-center justify-center ${
                                active ? "text-primary" : "text-base-content/60"
                              }`}
                            >
                              <item.icon size={16} aria-hidden="true" />
                            </span>
                            <span
                              className={`truncate ${
                                isSidebarCollapsed ? "lg:hidden" : ""
                              }`}
                            >
                              {item.label}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </nav>
          </div>

          <ArchitecturalFlutedColumns
            isDark={isDark}
            count={5}
            alwaysAnimate
            className={`relative z-0 mt-6 -mb-3.5 h-24 ${
              isSidebarCollapsed ? "-mx-3 lg:-mx-2.5 lg:h-16" : "-mx-3.5"
            }`}
          />
        </aside>
      </div>

      {/* Global Search Modal */}
      <GlobalSearchModal currentUser={currentUser} />

      {/* Logout Confirmation Modal */}
      <ModalShell
        dialogRef={logoutDialogRef}
        id="dashboard-logout-modal"
        labelledBy="dashboard-logout-title"
        preventClose={isLoggingOut}
        onCancel={() => setIsLogoutConfirmOpen(false)}
        onClose={() => {
          if (!isLoggingOut) {
            setIsLogoutConfirmOpen(false);
          }
        }}
      >
        <ModalHeader
          titleId="dashboard-logout-title"
          tone="danger"
          icon={<Logout01Icon size={18} aria-hidden="true" />}
          title="Konfirmasi keluar"
          description="Sesi meja redaksi akan diakhiri. Anda perlu masuk kembali untuk mengelola artikel."
        />

        <ModalActions>
          <ModalButton
            disabled={isLoggingOut}
            onClick={() => setIsLogoutConfirmOpen(false)}
          >
            Batal
          </ModalButton>
          <ModalButton
            variant="danger"
            loading={isLoggingOut}
            disabled={isLoggingOut}
            onClick={handleLogout}
            icon={<Logout01Icon size={14} aria-hidden="true" />}
          >
            {isLoggingOut ? "Mengakhiri sesi..." : "Ya, keluar"}
          </ModalButton>
        </ModalActions>
      </ModalShell>
    </div>
  );
}
