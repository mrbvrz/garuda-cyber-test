"use client";

import {
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  CheckmarkCircle02Icon,
  InformationCircleIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MotionConfig, motion } from "framer-motion";
import { useSyncExternalStore } from "react";
import {
  ArchitecturalVerticalGridAndGlow,
  useResolvedIsDark,
} from "@/components/ArchitecturalFlutedBackdrop";
import PublicFooter from "@/components/PublicFooter";
import PublicNavbar from "@/components/PublicNavbar";
import { Button } from "@/components/ui";
import {
  ARCHITECTURE_STACK,
  CORE_API_ENDPOINTS,
  EDITORIAL_PRINCIPLES,
  HTTP_METHOD_BADGE_CLASS,
} from "@/lib/architectureInfo";
import {
  getServerNullSnapshot,
  getTokenSnapshot,
  subscribeAuth,
} from "@/lib/auth";
import { fadeUpVariants, staggerContainerVariants } from "@/lib/motion";

export default function TentangPage() {
  const isDark = useResolvedIsDark();
  const token = useSyncExternalStore(
    subscribeAuth,
    getTokenSnapshot,
    getServerNullSnapshot,
  );
  const hasSession = Boolean(token);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-base-100 text-base-content">
        {/* Contained Top Orange Gradient Wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-80 max-w-7xl overflow-hidden"
        >
          <div className="dashboard-header-wash absolute inset-0" />
        </div>

        {/* Full-Width Architectural Vertical Lines matching Beranda */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <ArchitecturalVerticalGridAndGlow isDark={isDark} />
        </div>

        <PublicNavbar />

        <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 pt-8 pb-12 md:px-7 md:pt-10">
          {/* Header Intro */}
          <motion.section
            variants={fadeUpVariants}
            initial="hidden"
            animate="visible"
            className="flex flex-col justify-between gap-5 border-b border-base-content/10 pb-7 lg:flex-row lg:items-end"
          >
            <div className="max-w-2xl space-y-2.5">
              <p className="inline-flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.14em] text-primary uppercase">
                <HugeiconsIcon
                  icon={InformationCircleIcon}
                  size={14}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <span>Tentang Platform</span>
              </p>
              <h1 className="font-headline text-3xl leading-[1.05] font-normal tracking-tight text-base-content sm:text-5xl">
                Mengenal HSRTECH
              </h1>
              <p className="text-sm leading-relaxed text-base-content/75 sm:text-base">
                Ruang menulis dan publikasi digital yang memisahkan proses
                penyusunan artikel di meja redaksi dari halaman baca publik,
                dibangun dengan arsitektur REST API dan antarmuka modern.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                href="/posts"
                variant="secondary"
                size="md"
                rightIcon={
                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={15}
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                }
              >
                Lihat Daftar Artikel
              </Button>
              <Button
                href={hasSession ? "/dashboard" : "/login"}
                variant="primary"
                size="md"
                rightIcon={
                  <HugeiconsIcon
                    icon={ArrowUpRight01Icon}
                    size={15}
                    strokeWidth={1.8}
                    aria-hidden="true"
                  />
                }
              >
                {hasSession ? "Buka Dasbor" : "Masuk Redaksi"}
              </Button>
            </div>
          </motion.section>

          {/* Stack Overview */}
          <motion.section
            variants={staggerContainerVariants}
            initial="hidden"
            animate="visible"
            aria-label="Arsitektur teknologi"
            className="space-y-4"
          >
            <div>
              <h2 className="font-sans text-xl font-semibold tracking-tight text-base-content">
                Fondasi Teknologi
              </h2>
              <p className="text-xs text-base-content/65 sm:text-sm">
                Komponen utama yang menopang API publik, reverse proxy Caddy, sistem penjadwalan, dan pengalaman membaca.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {ARCHITECTURE_STACK.map((item) => (
                <motion.div
                  key={item.name}
                  variants={fadeUpVariants}
                  className="rounded-2xl border border-base-content/12 bg-base-200 p-5 transition-colors duration-150 hover:border-primary/30"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                      <HugeiconsIcon
                        icon={item.icon}
                        size={18}
                        strokeWidth={1.6}
                        aria-hidden="true"
                      />
                    </div>
                    <span className="badge badge-xs badge-soft badge-primary font-mono">
                      {item.badge}
                    </span>
                  </div>
                  <p className="mt-4 font-mono text-[11px] tracking-wider text-base-content/55 uppercase">
                    {item.layer}
                  </p>
                  <h3 className="mt-1 font-sans text-base font-semibold text-base-content">
                    {item.name}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-base-content/70 sm:text-sm">
                    {item.detail}
                  </p>
                </motion.div>
              ))}
            </div>
          </motion.section>

          {/* Editorial Workflow + API Contract */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-base-content/12 bg-base-200 p-6 lg:col-span-6">
              <h2 className="font-sans text-lg font-semibold tracking-tight text-base-content">
                Alur Publikasi &amp; Keamanan
              </h2>
              <p className="mt-1 text-xs text-base-content/65 sm:text-sm">
                Standar operasional platform dalam menjaga konsistensi konten dan keamanan data.
              </p>

              <ul className="mt-5 space-y-3">
                {EDITORIAL_PRINCIPLES.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-xs leading-relaxed text-base-content/80 sm:text-sm"
                  >
                    <HugeiconsIcon
                      icon={CheckmarkCircle02Icon}
                      size={16}
                      strokeWidth={1.8}
                      className="mt-0.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-base-content/12 bg-base-200 p-6 lg:col-span-6">
              <h2 className="font-sans text-lg font-semibold tracking-tight text-base-content">
                Ringkasan Endpoint REST API
              </h2>
              <p className="mt-1 text-xs text-base-content/65 sm:text-sm">
                Kontrak layanan utama antara klien Next.js dan server Laravel Sanctum.
              </p>

              <div className="mt-5 space-y-2.5">
                {CORE_API_ENDPOINTS.map((endpoint) => (
                  <div
                    key={endpoint.path}
                    className="flex flex-col justify-between gap-1.5 rounded-xl border border-base-content/10 bg-base-100 px-3.5 py-2.5 sm:flex-row sm:items-center sm:gap-3"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex shrink-0 items-center gap-1">
                        {endpoint.methods.map((method) => (
                          <span
                            key={method}
                            className={`badge badge-xs badge-soft font-mono font-semibold ${HTTP_METHOD_BADGE_CLASS[method]}`}
                          >
                            {method}
                          </span>
                        ))}
                      </span>
                      <code className="truncate font-mono text-xs font-medium text-base-content">
                        {endpoint.path}
                      </code>
                    </div>
                    <span className="text-xs text-base-content/65 sm:text-right">
                      {endpoint.note}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </main>

        <PublicFooter />
      </div>
    </MotionConfig>
  );
}
