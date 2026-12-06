"use client";

import { MotionConfig, motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import {
  ArchitecturalFlutedColumns,
  ArchitecturalVerticalGridAndGlow,
  useResolvedIsDark,
} from "@/components/ArchitecturalFlutedBackdrop";
import {
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  UserCircleIcon,
} from "@/components/hugeicons-animated";
import PublicNavbar from "@/components/PublicNavbar";
import { Button } from "@/components/ui";
import { fadeUpVariants } from "@/lib/motion";

export default function HomePage() {
  const isDark = useResolvedIsDark();

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-base-100 text-base-content">
        {/* Contained Top Orange Wash matching Header Container */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-80 max-w-7xl overflow-hidden"
        >
          <div className="dashboard-header-wash absolute inset-0" />
        </div>

        {/* Full-Width Architectural Grid Glow & Bottom Rising Fluted Bars */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <ArchitecturalVerticalGridAndGlow isDark={isDark} />
          <div className="absolute inset-x-0 bottom-0 h-36 sm:h-48 lg:h-56">
            <ArchitecturalFlutedColumns
              isDark={isDark}
              count={8}
              className="h-full"
            />
          </div>
        </div>

        <PublicNavbar />

        <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col items-center justify-center px-4 pb-24 text-center sm:pb-28 md:px-7">
          <motion.section
            id="beranda"
            aria-label="Beranda utama HSRTECH"
            variants={fadeUpVariants}
            initial="hidden"
            animate="visible"
            className="mx-auto flex w-full max-w-4xl flex-col items-center py-4"
          >
            <div className="inline-flex items-center rounded-xl border border-base-content/18 bg-base-200/80 px-4 py-1.5 font-mono text-[10px] tracking-[0.16em] text-base-content/75 uppercase backdrop-blur-xs sm:text-[11px]">
              Ruang Menulis &amp; Publikasi
            </div>

            <h1 className="mt-6 max-w-4xl font-sans text-[clamp(2rem,6.2vw,4.5rem)] leading-[1.1] font-medium tracking-[-0.035em] text-base-content sm:mt-7">
              <span className="block">
                <span className="relative inline-block">
                  <motion.span
                    aria-hidden="true"
                    animate={{ y: [0, -4, 0], rotate: [-12, -4, -12] }}
                    transition={{
                      duration: 3.4,
                      repeat: Number.POSITIVE_INFINITY,
                      ease: "easeInOut",
                    }}
                    className="pointer-events-none absolute -top-[0.38em] -left-[0.92em] hidden h-[0.42em] w-[0.78em] rounded-full bg-primary shadow-xs sm:block"
                  />
                  Halo.
                </span>{" "}
                Kami{" "}
                <span
                  aria-hidden="true"
                  className="mx-[0.06em] inline-flex h-[0.86em] w-[0.86em] align-[-0.11em] items-center justify-center overflow-hidden rounded-full bg-primary text-[#161413] shadow-xs"
                >
                  <UserCircleIcon
                    alwaysAnimate
                    className="h-[68%] w-[68%]"
                    aria-hidden="true"
                  />
                </span>{" "}
                HSRTECH.
              </span>

              <span className="mt-0.5 block">
                Menulis{" "}
                <motion.span
                  aria-hidden="true"
                  animate={{ scaleX: [1, 1.1, 1], scaleY: [1, 0.94, 1] }}
                  transition={{
                    duration: 2.8,
                    repeat: Number.POSITIVE_INFINITY,
                    ease: "easeInOut",
                  }}
                  className="mx-[0.08em] inline-block h-[0.52em] w-[1.15em] align-[0.06em] rounded-full bg-primary shadow-xs"
                />{" "}
                gagasan
              </span>

              <span className="mt-0.5 block">
                <span className="relative inline-block pb-[0.12em]">
                  yang membantu tim
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 border-b-2 border-dashed border-base-content/30"
                  />
                </span>{" "}
                <Link
                  href="/posts"
                  aria-label="Buka daftar artikel HSRTECH"
                  className="mx-[0.08em] inline-flex h-[0.94em] align-[-0.16em]"
                >
                  <motion.span
                    animate={{ rotate: [0, -2.5, 0] }}
                    transition={{
                      duration: 4.2,
                      repeat: Number.POSITIVE_INFINITY,
                      ease: "easeInOut",
                    }}
                    className="inline-flex h-full items-center gap-[0.12em] rounded-[0.22em] border border-base-content/15 bg-base-200 p-[0.09em] shadow-md transition-transform duration-200 hover:scale-105"
                  >
                    <span className="inline-flex h-full aspect-square items-center justify-center rounded-[0.14em] bg-neutral text-neutral-content">
                      <ArrowUpRight01Icon
                        alwaysAnimate
                        className="h-[56%] w-[56%]"
                        aria-hidden="true"
                      />
                    </span>
                    <span className="relative block h-full aspect-square overflow-hidden rounded-[0.14em] bg-base-300">
                      <Image
                        src="/analytics-editorial-bg.png"
                        alt=""
                        fill
                        sizes="64px"
                        aria-hidden="true"
                        className="object-cover"
                      />
                    </span>
                  </motion.span>
                </Link>{" "}
                bertumbuh.
              </span>
            </h1>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3 sm:mt-8">
              <Button
                href="/posts"
                variant="secondary"
                size="lg"
                rightIcon={<ArrowRight01Icon alwaysAnimate size={16} aria-hidden="true" />}
              >
                Jelajahi Artikel
              </Button>
            </div>
          </motion.section>
        </main>
      </div>
    </MotionConfig>
  );
}
