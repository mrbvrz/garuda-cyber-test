"use client";

import {
  CheckmarkCircle02Icon,
  InformationCircleIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MotionConfig, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import AuthGuard from "@/components/AuthGuard";
import { ArrowRight01Icon, FileEditIcon } from "@/components/hugeicons-animated";
import {
  ARCHITECTURE_STACK,
  CORE_API_ENDPOINTS,
  EDITORIAL_PRINCIPLES,
  HTTP_METHOD_BADGE_CLASS,
} from "@/lib/architectureInfo";
import { fadeUpVariants, staggerContainerVariants } from "@/lib/motion";
import { GLASS_BTN_PRIMARY, GLASS_BTN_SECONDARY } from "@/lib/ui";

function DashboardAboutContent() {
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
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-primary uppercase">
              <HugeiconsIcon
                icon={InformationCircleIcon}
                size={14}
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <span>Informasi Sistem &amp; Arsitektur</span>
            </p>
            <h1 className="mt-1.5 font-headline text-3xl leading-[1.08] font-normal tracking-tight text-base-content sm:text-4xl">
              Tentang Aplikasi HSR Blog
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm font-medium text-base-content/75">
              Ringkasan arsitektur, teknologi inti, kapabilitas keamanan, dan
              panduan singkat ruang redaksi yang dapat diakses seluruh anggota tim.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/posts"
              className={`${GLASS_BTN_SECONDARY} btn-sm h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
            >
              <span>Buka jurnal publik</span>
              <ArrowRight01Icon size={14} aria-hidden="true" />
            </Link>
            <Link
              href="/dashboard/posts"
              className={`${GLASS_BTN_PRIMARY} btn-sm h-9 min-h-9 gap-1.5 px-3.5 text-xs font-medium`}
            >
              <FileEditIcon size={14} aria-hidden="true" />
              <span>Kelola artikel</span>
            </Link>
          </div>
        </motion.div>

        {/* Highlight Hero */}
        <motion.section
          variants={fadeUpVariants}
          aria-label="Ringkasan platform"
          className="dashboard-highlight-surface relative overflow-hidden rounded-3xl border border-primary/20 p-6 sm:p-7"
        >
          <Image
            src="/analytics-editorial-bg.png"
            alt=""
            fill
            sizes="(max-width: 1024px) 100vw, 1152px"
            aria-hidden="true"
            className="pointer-events-none object-cover object-right opacity-40 dark:opacity-25"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-linear-to-r from-base-200/95 via-base-200/75 to-transparent"
          />

          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-xl border border-base-content/10 bg-base-100/85 px-3 py-1 text-xs font-medium text-base-content backdrop-blur-xs">
                <span
                  className="h-2 w-2 rounded-full bg-primary"
                  aria-hidden="true"
                />
                <span>HSR Blog · Sistem Manajemen Konten Redaksi</span>
              </div>

              <h2 className="font-sans text-xl leading-[1.25] font-medium tracking-tight text-base-content sm:text-2xl">
                Platform Manajemen Artikel &amp; Jurnal Editorial Terintegrasi
              </h2>

              <p className="text-sm leading-relaxed text-base-content/80">
                Aplikasi ini dirancang untuk mengelola siklus lengkap penulisan
                artikel — mulai dari penyusunan draf, penjadwalan terbit otomatis,
                pengelolaan penulis, hingga publikasi ke jurnal publik dengan
                pagination server-side dan kontrol otorisasi ketat.
              </p>
            </div>

            <div className="grid shrink-0 grid-cols-2 gap-3 sm:w-72">
              <div className="rounded-2xl border border-base-content/10 bg-base-100/85 p-3.5 backdrop-blur-xs">
                <p className="font-mono text-[11px] text-base-content/60">
                  Versi Rilis
                </p>
                <p className="mt-1 font-sans text-lg font-semibold text-base-content tabular-nums">
                  v1.0.0
                </p>
              </div>
              <div className="rounded-2xl border border-base-content/10 bg-base-100/85 p-3.5 backdrop-blur-xs">
                <p className="font-mono text-[11px] text-base-content/60">
                  Akses Menu
                </p>
                <p className="mt-1 font-sans text-lg font-semibold text-primary">
                  Semua Peran
                </p>
              </div>
            </div>
          </div>
        </motion.section>

        {/* Tech Stack Grid */}
        <motion.section
          variants={staggerContainerVariants}
          aria-label="Arsitektur dan stack teknologi"
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          {ARCHITECTURE_STACK.map((item) => (
            <motion.article
              key={item.layer}
              variants={fadeUpVariants}
              className="rounded-2xl border border-base-content/12 bg-base-200 p-5 transition-colors duration-150 hover:border-primary/35"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
                    <HugeiconsIcon
                      icon={item.icon}
                      size={18}
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                  </span>
                  <div>
                    <p className="font-mono text-[11px] font-medium text-base-content/60 uppercase">
                      {item.layer}
                    </p>
                    <h3 className="font-sans text-base font-semibold text-base-content">
                      {item.name}
                    </h3>
                  </div>
                </div>
                <span className="badge badge-sm badge-soft badge-primary shrink-0 font-mono text-[10px]">
                  {item.badge}
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-base-content/75 sm:text-sm">
                {item.detail}
              </p>
            </motion.article>
          ))}
        </motion.section>

        {/* Capabilities + API Endpoints */}
        <motion.div
          variants={fadeUpVariants}
          className="grid grid-cols-1 gap-6 lg:grid-cols-12"
        >
          <section className="rounded-2xl border border-base-content/12 bg-base-200 p-5 sm:p-6 lg:col-span-7">
            <h2 className="font-sans text-lg font-medium tracking-tight text-base-content">
              Fitur &amp; Mekanisme Utama
            </h2>
            <p className="mt-0.5 text-xs text-base-content/60">
              Standar fungsional dan kontrol akses yang aktif di seluruh aplikasi
            </p>
            <ul className="mt-4 space-y-2.5">
              {EDITORIAL_PRINCIPLES.map((cap) => (
                <li
                  key={cap}
                  className="flex items-start gap-2.5 text-xs leading-relaxed text-base-content/85 sm:text-sm"
                >
                  <HugeiconsIcon
                    icon={CheckmarkCircle02Icon}
                    size={16}
                    strokeWidth={1.8}
                    className="mt-0.5 shrink-0 text-success"
                    aria-hidden="true"
                  />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-base-content/12 bg-base-200 p-5 sm:p-6 lg:col-span-5">
            <h2 className="font-sans text-lg font-medium tracking-tight text-base-content">
              Ringkasan Endpoint REST API
            </h2>
            <p className="mt-0.5 text-xs text-base-content/60">
              Endpoint utama pada server Laravel Sanctum
            </p>
            <div className="mt-4 space-y-2.5">
              {CORE_API_ENDPOINTS.map((ep) => (
                <div
                  key={ep.path}
                  className="rounded-xl border border-base-content/10 bg-base-100 px-3.5 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <code className="font-mono text-xs font-semibold text-base-content">
                      {ep.path}
                    </code>
                    <span className="inline-flex shrink-0 items-center gap-1">
                      {ep.methods.map((method) => (
                        <span
                          key={method}
                          className={`badge badge-xs badge-soft font-mono font-semibold ${HTTP_METHOD_BADGE_CLASS[method]}`}
                        >
                          {method}
                        </span>
                      ))}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-base-content/65">{ep.note}</p>
                </div>
              ))}
            </div>
          </section>
        </motion.div>
      </motion.div>
    </MotionConfig>
  );
}

export default function DashboardAboutPage() {
  return (
    <AuthGuard>
      <DashboardAboutContent />
    </AuthGuard>
  );
}
