"use client";

import {
  Add01Icon,
  ArrowRight01Icon,
  Cancel01Icon,
  Clock01Icon,
  DashboardSquare01Icon,
  InformationCircleIcon,
  Note01Icon,
  Search01Icon,
  UserCircleIcon,
  UserMultiple02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fetchPosts } from "@/lib/api";
import { isAdminUser } from "@/lib/auth";
import { getPostStatusBadgeMeta } from "@/lib/format";
import type { PostItem, User } from "@/lib/types";

const OPEN_GLOBAL_SEARCH_EVENT = "hsr-open-global-search";

export function openGlobalSearchModal(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OPEN_GLOBAL_SEARCH_EVENT));
}

type SearchScopeTab = "all" | "posts" | "nav";

interface NavShortcut {
  id: string;
  label: string;
  href: string;
  keywords: string;
  pinned?: boolean;
  icon: typeof DashboardSquare01Icon;
}

interface SearchActionEntry {
  key: string;
  href: string;
}

export default function GlobalSearchModal({
  currentUser,
}: {
  currentUser: User | null;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<SearchScopeTab>("all");
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const isAdmin = isAdminUser(currentUser);
  const trimmedQuery = query.trim();
  const shouldShowPosts = trimmedQuery.length > 0 || activeTab === "posts";
  const isFetchingPosts = isOpen && shouldShowPosts && isLoading;

  const navShortcuts = useMemo<NavShortcut[]>(() => {
    const base: NavShortcut[] = [
      {
        id: "nav-create",
        label: "Tulis artikel baru",
        href: "/dashboard/posts/create",
        keywords: "tulis buat tambah artikel baru editor",
        pinned: true,
        icon: Add01Icon,
      },
      {
        id: "nav-posts",
        label: "Manajemen artikel",
        href: "/dashboard/posts",
        keywords: "artikel post tulisan draf terbit terjadwal kelola",
        pinned: true,
        icon: Note01Icon,
      },
      {
        id: "nav-dashboard",
        label: "Dasbor",
        href: "/dashboard",
        keywords: "dasbor dashboard beranda ringkasan analitik statistik",
        pinned: true,
        icon: DashboardSquare01Icon,
      },
      {
        id: "nav-profile",
        label: "Profil & akun",
        href: "/dashboard/profile",
        keywords:
          "profil akun avatar foto sandi password keamanan login nama email",
        pinned: true,
        icon: UserCircleIcon,
      },
      {
        id: "nav-about",
        label: "Tentang Aplikasi",
        href: "/dashboard/about",
        keywords: "tentang about info aplikasi arsitektur laravel nextjs sanctum",
        icon: InformationCircleIcon,
      },
    ];

    if (isAdmin) {
      base.splice(3, 0, {
        id: "nav-users",
        label: "Pengguna",
        href: "/dashboard/users",
        keywords: "pengguna user penulis admin direktori",
        icon: UserMultiple02Icon,
      });
      base.splice(4, 0, {
        id: "nav-history",
        label: "Riwayat aktivitas",
        href: "/dashboard/history",
        keywords: "riwayat log aktivitas audit login daftar draft avatar nama",
        icon: Clock01Icon,
      });
    }

    return base;
  }, [isAdmin]);

  const filteredNav = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    if (!q) {
      return activeTab === "nav"
        ? navShortcuts
        : navShortcuts.filter((item) => item.pinned);
    }
    return navShortcuts.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.href.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q),
    );
  }, [activeTab, navShortcuts, trimmedQuery]);

  const visibleNav = useMemo(
    () => (activeTab === "posts" ? [] : filteredNav),
    [activeTab, filteredNav],
  );
  const visiblePosts = useMemo(
    () => (activeTab === "nav" || !shouldShowPosts ? [] : posts),
    [activeTab, posts, shouldShowPosts],
  );

  const actionList = useMemo<SearchActionEntry[]>(() => {
    const entries: SearchActionEntry[] = [];
    for (const post of visiblePosts) {
      entries.push({
        key: `post-${post.id}`,
        href: `/posts/${post.slug || post.id}`,
      });
    }
    for (const nav of visibleNav) {
      entries.push({ key: nav.id, href: nav.href });
    }
    return entries;
  }, [visiblePosts, visibleNav]);

  const openModal = useCallback(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    setIsOpen(true);
    setActiveTab("all");
    setHasError(false);
    setSelectedIndex(0);
    if (!dialog.open) {
      dialog.showModal();
    }
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }, []);

  const closeModal = useCallback(() => {
    const dialog = dialogRef.current;
    setIsOpen(false);
    setIsLoading(false);
    if (dialog?.open) {
      dialog.close();
    }
  }, []);

  const navigateTo = useCallback(
    (href: string) => {
      closeModal();
      router.push(href);
    },
    [closeModal, router],
  );

  useEffect(() => {
    const handleOpenEvent = () => openModal();
    const handleGlobalKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialogRef.current?.open) {
          closeModal();
        } else {
          openModal();
        }
      }
    };

    window.addEventListener(OPEN_GLOBAL_SEARCH_EVENT, handleOpenEvent);
    window.addEventListener("keydown", handleGlobalKey);
    return () => {
      window.removeEventListener(OPEN_GLOBAL_SEARCH_EVENT, handleOpenEvent);
      window.removeEventListener("keydown", handleGlobalKey);
    };
  }, [openModal, closeModal]);

  // Only query /api/posts when user types a keyword or switches to the Artikel tab
  useEffect(() => {
    if (!isOpen || !shouldShowPosts) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsLoading(true);
      setHasError(false);
      try {
        const res = await fetchPosts(1, 5, {
          search: trimmedQuery || undefined,
          sort: "latest",
        });
        if (!cancelled) {
          setPosts(res.data ?? []);
          setSelectedIndex(0);
        }
      } catch {
        if (!cancelled) {
          setHasError(true);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, shouldShowPosts, trimmedQuery]);

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (actionList.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % actionList.length);
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (actionList.length > 0) {
        setSelectedIndex(
          (prev) => (prev - 1 + actionList.length) % actionList.length,
        );
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeModal();
    } else if (event.key === "Enter") {
      if (event.nativeEvent.isComposing || event.keyCode === 229) {
        return;
      }
      event.preventDefault();
      const target = actionList[selectedIndex];
      if (target) {
        navigateTo(target.href);
      } else if (query.trim()) {
        navigateTo(
          `/dashboard/posts?search=${encodeURIComponent(query.trim())}`,
        );
      }
    }
  };

  const tabs: { id: SearchScopeTab; label: string }[] = [
    { id: "all", label: "Semua" },
    { id: "posts", label: "Artikel" },
    { id: "nav", label: "Navigasi" },
  ];

  const hasMatches = visiblePosts.length > 0 || visibleNav.length > 0;

  return (
    <dialog
      ref={dialogRef}
      id="global-search-modal"
      aria-label="Pencarian global meja redaksi"
      className="modal items-start justify-items-center px-4 pt-[10vh] sm:pt-[14vh]"
      onCancel={() => {
        setIsOpen(false);
      }}
      onClose={() => {
        setIsOpen(false);
      }}
    >
      <div className="modal-box mx-auto w-full max-w-xl overflow-hidden rounded-2xl border border-base-content/10 bg-base-100 p-0 shadow-2xl">
        {/* Search Input Header */}
        <div className="flex items-center gap-3 border-b border-base-content/8 px-4 py-3.5">
          <HugeiconsIcon
            icon={Search01Icon}
            size={18}
            strokeWidth={1.7}
            className={`shrink-0 transition-colors duration-150 ${
              trimmedQuery || isFetchingPosts
                ? "text-primary"
                : "text-base-content/45"
            }`}
            aria-hidden="true"
          />
          <label htmlFor="global-search-modal-input" className="sr-only">
            Cari artikel atau halaman di dasbor
          </label>
          <input
            ref={inputRef}
            id="global-search-modal-input"
            type="search"
            value={query}
            onChange={(e) => {
              const nextValue = e.target.value;
              setQuery(nextValue);
              setSelectedIndex(0);
              if (!nextValue.trim()) {
                setIsLoading(false);
              }
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Cari artikel atau lompat ke menu..."
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-sm text-base-content placeholder:text-base-content/45 focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
          />
          {isFetchingPosts && (
            <span
              className="loading loading-spinner loading-xs shrink-0 text-primary"
              aria-label="Memuat hasil pencarian"
            />
          )}
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setIsLoading(false);
                setSelectedIndex(0);
                inputRef.current?.focus();
              }}
              aria-label="Hapus kata kunci"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-base-content/45 transition-colors duration-150 hover:bg-base-200 hover:text-base-content"
            >
              <HugeiconsIcon
                icon={Cancel01Icon}
                size={14}
                strokeWidth={1.7}
                aria-hidden="true"
              />
            </button>
          )}
          <button
            type="button"
            onClick={closeModal}
            aria-label="Tutup pencarian"
            className="kbd kbd-xs shrink-0 cursor-pointer border-base-content/15 bg-base-200/80 font-mono text-[10px] font-medium text-base-content/60 transition-colors duration-150 hover:text-base-content"
          >
            Esc
          </button>
        </div>

        {/* Scope Filter Pills (shown only once user is searching or filtering) */}
        {(trimmedQuery.length > 0 || activeTab !== "all") && (
          <div className="flex items-center justify-between gap-2 border-b border-base-content/8 bg-base-200/35 px-4 py-2">
            <div
              role="tablist"
              aria-label="Filter kategori pencarian"
              className="inline-flex items-center gap-1"
            >
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setSelectedIndex(0);
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                      active
                        ? "bg-base-200 text-base-content"
                        : "text-base-content/55 hover:bg-base-200/60 hover:text-base-content"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {trimmedQuery && (
              <button
                type="button"
                onClick={() =>
                  navigateTo(
                    `/dashboard/posts?search=${encodeURIComponent(trimmedQuery)}`,
                  )
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-primary transition-opacity hover:opacity-80"
              >
                <span>Lihat di artikel</span>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={12}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              </button>
            )}
          </div>
        )}

        {/* Results Body */}
        <div className="max-h-[55dvh] space-y-3 overflow-y-auto p-2.5 sm:p-3">
          {shouldShowPosts && activeTab !== "nav" && (
            <section aria-label="Hasil artikel">
              <div className="mb-1.5 flex items-center justify-between px-2">
                <h3 className="text-[11px] font-medium text-base-content/50">
                  Artikel
                </h3>
                {!isFetchingPosts && visiblePosts.length > 0 && (
                  <span className="font-mono text-[11px] text-base-content/40 tabular-nums">
                    {visiblePosts.length} hasil
                  </span>
                )}
              </div>

              {hasError ? (
                <p className="rounded-xl bg-error/8 px-3 py-2.5 text-xs text-error">
                  Gagal memuat hasil artikel. Coba periksa koneksi API.
                </p>
              ) : !isFetchingPosts && visiblePosts.length === 0 ? (
                activeTab === "posts" || visibleNav.length === 0 ? (
                  <div className="px-3 py-6 text-center">
                    <p className="text-xs text-base-content/60">
                      Tidak ada artikel yang cocok dengan &ldquo;{trimmedQuery}
                      &rdquo;.
                    </p>
                  </div>
                ) : null
              ) : (
                <ul className="space-y-0.5">
                  {visiblePosts.map((post, idx) => {
                    const statusMeta = getPostStatusBadgeMeta(
                      post.status,
                      post.published_at,
                    );
                    const selected = selectedIndex === idx;
                    return (
                      <li
                        key={post.id}
                        onMouseEnter={() => setSelectedIndex(idx)}
                        className={`flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 transition-colors duration-150 ${
                          selected
                            ? "bg-base-200/90"
                            : "hover:bg-base-200/60"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            navigateTo(`/posts/${post.slug || post.id}`)
                          }
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          {post.header_image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={post.header_image}
                              alt=""
                              className="h-7 w-7 shrink-0 rounded-lg border border-base-content/10 bg-base-200 object-cover"
                            />
                          ) : (
                            <span
                              aria-hidden="true"
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-base-200 text-base-content/60"
                            >
                              <HugeiconsIcon
                                icon={Note01Icon}
                                size={14}
                                strokeWidth={1.7}
                              />
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="line-clamp-1 block text-sm font-medium text-base-content">
                              {post.title}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-base-content/55">
                              <span className="truncate">
                                {post.user?.name ?? "Penulis"}
                              </span>
                              <span aria-hidden="true">&middot;</span>
                              <span
                                className={`badge badge-xs gap-1 font-medium ${statusMeta.badgeClass}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                                  aria-hidden="true"
                                />
                                <span>{statusMeta.label}</span>
                              </span>
                            </span>
                          </span>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              navigateTo(`/posts/${post.slug || post.id}`)
                            }
                            className="rounded-lg bg-base-200 px-2 py-1 text-[11px] font-medium text-base-content transition-colors duration-150 hover:bg-primary hover:text-primary-content"
                          >
                            Baca
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              navigateTo(
                                `/dashboard/posts?search=${encodeURIComponent(post.title)}`,
                              )
                            }
                            className="rounded-lg px-2 py-1 text-[11px] font-medium text-base-content/60 transition-colors duration-150 hover:bg-base-300/70 hover:text-base-content"
                          >
                            Kelola
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {activeTab !== "posts" && visibleNav.length > 0 && (
            <section aria-label="Pintasan navigasi">
              <div className="mb-1.5 flex items-center justify-between px-2">
                <h3 className="text-[11px] font-medium text-base-content/50">
                  {trimmedQuery ? "Halaman terkait" : "Akses cepat"}
                </h3>
                {!trimmedQuery && (
                  <span className="text-[11px] text-base-content/40">
                    Ketik untuk mencari artikel
                  </span>
                )}
              </div>

              <ul className="space-y-0.5">
                {visibleNav.map((item, idx) => {
                  const actionIdx = visiblePosts.length + idx;
                  const selected = selectedIndex === actionIdx;
                  return (
                    <li
                      key={item.id}
                      onMouseEnter={() => setSelectedIndex(actionIdx)}
                    >
                      <button
                        type="button"
                        onClick={() => navigateTo(item.href)}
                        className={`flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 ${
                          selected
                            ? "bg-base-200/90 text-base-content"
                            : "text-base-content/85 hover:bg-base-200/60"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <HugeiconsIcon
                            icon={item.icon}
                            size={16}
                            strokeWidth={1.7}
                            className={`shrink-0 transition-colors duration-150 ${
                              selected
                                ? "text-primary"
                                : "text-base-content/50"
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate text-sm font-medium">
                            {item.label}
                          </span>
                        </span>
                        <HugeiconsIcon
                          icon={ArrowRight01Icon}
                          size={14}
                          strokeWidth={1.7}
                          className={`shrink-0 transition-opacity duration-150 ${
                            selected
                              ? "text-base-content/60 opacity-100"
                              : "opacity-0"
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {trimmedQuery.length > 0 &&
            !isFetchingPosts &&
            !hasError &&
            !hasMatches &&
            activeTab === "nav" && (
              <div className="px-3 py-6 text-center">
                <p className="text-xs text-base-content/60">
                  Tidak ada halaman yang cocok dengan &ldquo;{trimmedQuery}
                  &rdquo;.
                </p>
              </div>
            )}
        </div>

        {/* Minimal Footer Hints */}
        <div className="flex items-center justify-between gap-3 border-t border-base-content/8 bg-base-200/35 px-4 py-2 text-[11px] text-base-content/50">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="kbd kbd-xs border-base-content/15 bg-base-100 font-mono text-[10px]">
                ↑↓
              </kbd>
              <span>Pilih</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="kbd kbd-xs border-base-content/15 bg-base-100 font-mono text-[10px]">
                ↵
              </kbd>
              <span>Buka</span>
            </span>
          </div>
          <span className="inline-flex items-center gap-1">
            <kbd className="kbd kbd-xs border-base-content/15 bg-base-100 font-mono text-[10px]">
              Ctrl+K
            </kbd>
            <span className="hidden sm:inline">Pintasan</span>
          </span>
        </div>
      </div>

      <div className="modal-backdrop">
        <button
          type="button"
          onClick={(event) => {
            event.currentTarget.closest("dialog")?.close();
          }}
        >
          close
        </button>
      </div>
    </dialog>
  );
}
