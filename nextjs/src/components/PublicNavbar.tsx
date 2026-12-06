"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ComponentType, useSyncExternalStore } from "react";
import BrandLogo from "@/components/BrandLogo";
import {
  ArrowUpRight01Icon,
  BookOpen01Icon,
  DashboardSquare01Icon,
  Home01Icon,
  InformationCircleIcon,
  Login01Icon,
  Menu01Icon,
} from "@/components/hugeicons-animated";
import { ThemeCycleButton } from "@/components/ThemeSwitcher";
import { Button } from "@/components/ui";
import {
  getServerNullSnapshot,
  getTokenSnapshot,
  subscribeAuth,
} from "@/lib/auth";

interface PublicNavItem {
  href: string;
  label: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  match: (pathname: string) => boolean;
}

const NAV_ITEMS: PublicNavItem[] = [
  {
    href: "/",
    label: "Beranda",
    icon: Home01Icon,
    match: (pathname) => pathname === "/",
  },
  {
    href: "/posts",
    label: "Artikel",
    icon: BookOpen01Icon,
    match: (pathname) => pathname === "/posts" || pathname.startsWith("/posts/"),
  },
  {
    href: "/tentang",
    label: "Tentang",
    icon: InformationCircleIcon,
    match: (pathname) => pathname === "/tentang" || pathname.startsWith("/tentang/"),
  },
];

function subscribeScroll(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("scroll", callback, { passive: true });
  return () => window.removeEventListener("scroll", callback);
}

function getScrolledSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.scrollY > 8;
}

function getServerScrolledSnapshot(): boolean {
  return false;
}

export default function PublicNavbar() {
  const pathname = usePathname();
  const isScrolled = useSyncExternalStore(
    subscribeScroll,
    getScrolledSnapshot,
    getServerScrolledSnapshot,
  );
  const token = useSyncExternalStore(
    subscribeAuth,
    getTokenSnapshot,
    getServerNullSnapshot,
  );
  const isAuthenticated = Boolean(token);
  const ctaHref = isAuthenticated ? "/dashboard" : "/login";
  const ctaLabel = isAuthenticated ? "Dasbor" : "Masuk";

  return (
    <header className="sticky top-0 z-40 w-full bg-linear-to-b from-base-100/92 via-base-100/72 to-transparent backdrop-blur-[2px]">
      <div
        className={`mx-auto grid h-16 max-w-7xl grid-cols-[auto_1fr_auto] items-center gap-3 px-4 transition-all duration-200 md:px-7 ${
          isScrolled ? "py-2" : ""
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="dropdown md:hidden">
            <div
              tabIndex={0}
              role="button"
              aria-label="Buka menu navigasi"
              className="btn btn-ghost btn-square h-9 min-h-9 w-9 rounded-xl border border-base-content/14 bg-base-200/90 bg-linear-to-b from-white/12 to-black/6 text-base-content/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_4px_14px_-6px_rgba(0,0,0,0.28)] hover:bg-base-300/80"
            >
              <Menu01Icon size={16} aria-hidden="true" />
            </div>
            <nav aria-label="Navigasi mobile">
              <ul
                tabIndex={0}
                className="menu menu-sm dropdown-content z-30 mt-3 w-56 rounded-2xl border border-base-content/14 bg-base-200 p-2 text-base-content shadow-[0_14px_34px_-12px_rgba(0,0,0,0.35)]"
              >
                {NAV_ITEMS.map((item) => {
                  const active = item.match(pathname);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={`min-h-10 gap-2 rounded-xl transition-colors duration-150 ${
                          active
                            ? "border border-white/15 bg-primary bg-linear-to-b from-white/12 to-black/10 font-medium text-primary-content shadow-[inset_0_1px_0_rgba(255,255,255,0.26)]"
                            : "font-normal hover:bg-base-300/70"
                        }`}
                      >
                        <span
                          className={`flex w-4 shrink-0 items-center justify-center ${
                            active
                              ? "text-primary-content"
                              : "text-base-content/70"
                          }`}
                        >
                          <item.icon size={16} aria-hidden="true" />
                        </span>
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
                <li className="mt-1 border-t border-base-content/10 pt-1">
                  <Link
                    href={ctaHref}
                    aria-current={pathname === ctaHref ? "page" : undefined}
                    className="min-h-10 gap-2 rounded-xl font-medium"
                  >
                    <span className="flex w-4 shrink-0 items-center justify-center text-primary">
                      {isAuthenticated ? (
                        <DashboardSquare01Icon size={16} aria-hidden="true" />
                      ) : (
                        <Login01Icon size={16} aria-hidden="true" />
                      )}
                    </span>
                    <span>{ctaLabel}</span>
                  </Link>
                </li>
              </ul>
            </nav>
          </div>

          <Link
            href="/"
            className="inline-flex items-center py-1 transition-opacity duration-150 hover:opacity-85"
          >
            <BrandLogo size="sm" />
          </Link>
        </div>

        {/* Centered Floating Nav Bar with gradient, shadow & primary active state */}
        <nav
          aria-label="Navigasi utama"
          className="hidden justify-center md:flex"
        >
          <div className="inline-flex h-10 items-center gap-1 rounded-xl border border-base-content/15 bg-base-200/92 bg-linear-to-b from-white/14 to-black/6 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),inset_0_-1px_0_rgba(0,0,0,0.08),0_10px_28px_-10px_rgba(0,0,0,0.32)] backdrop-blur-xl">
            {NAV_ITEMS.map((item) => {
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs whitespace-nowrap transition-all duration-150 ${
                    active
                      ? "border border-white/18 bg-primary bg-linear-to-b from-white/14 to-black/10 font-medium text-primary-content shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_2px_10px_-3px_color-mix(in_oklab,var(--color-primary)_50%,transparent)]"
                      : "border border-transparent font-normal text-base-content/75 hover:bg-base-content/8 hover:text-base-content"
                  }`}
                >
                  <item.icon size={14} aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>

        <div className="flex items-center justify-self-end gap-2">
          <ThemeCycleButton className="border border-base-content/14 bg-base-200/90 bg-linear-to-b from-white/12 to-black/6 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_14px_-6px_rgba(0,0,0,0.26)] backdrop-blur-md" />
          <Button
            href={ctaHref}
            variant="primary"
            size="sm"
            aria-current={pathname === ctaHref ? "page" : undefined}
            leftIcon={
              isAuthenticated ? (
                <DashboardSquare01Icon size={14} aria-hidden="true" />
              ) : (
                <Login01Icon size={14} aria-hidden="true" />
              )
            }
            rightIcon={<ArrowUpRight01Icon size={13} aria-hidden="true" />}
          >
            {ctaLabel}
          </Button>
        </div>
      </div>
    </header>
  );
}
