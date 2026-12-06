"use client";

import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArchitecturalFlutedColumns,
  ArchitecturalVerticalGridAndGlow,
  useResolvedIsDark,
} from "@/components/ArchitecturalFlutedBackdrop";
import BrandLogo from "@/components/BrandLogo";
import { ThemeCycleButton } from "@/components/ThemeSwitcher";
import { Button } from "@/components/ui";
import { fadeUpVariants, staggerContainerVariants } from "@/lib/motion";

const SLIDE_INTERVAL_MS = 5000;

type AuthSlide = {
  eyebrow: string;
  title: string;
  body: string;
};

const AUTH_SLIDES: AuthSlide[] = [
  {
    eyebrow: "HSRTECH · Editor Tulisan",
    title: "Tulis dan rapikan draf sebelum tayang",
    body: "Susun judul, subjudul, gambar sampul, dan isi tulisan lewat editor visual maupun mode HTML.",
  },
  {
    eyebrow: "HSRTECH · Jadwal Tayang",
    title: "Atur waktu terbit setiap tulisan",
    body: "Simpan sebagai draf, terbitkan langsung, atau pilih tanggal tayang otomatis dari satu formulir.",
  },
  {
    eyebrow: "HSRTECH · Pratinjau",
    title: "Periksa tampilan artikel sebelum terbit",
    body: "Buka halaman pratinjau untuk memastikan susunan paragraf dan gambar sampul tampil rapi.",
  },
  {
    eyebrow: "HSRTECH · Tautan Slug",
    title: "Bagikan tulisan dengan tautan pendek",
    body: "Setiap artikel mendapat alamat slug dari judulnya agar mudah disalin dan dibagikan.",
  },
  {
    eyebrow: "HSRTECH · Statistik Baca",
    title: "Pantau jumlah pembaca harian",
    body: "Lihat total kunjungan dan grafik pembaca harian untuk setiap artikel langsung dari dasbor.",
  },
];

function AuthAsideContent() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const totalSlides = AUTH_SLIDES.length;
  const activeSlide = AUTH_SLIDES[activeIndex];

  useEffect(() => {
    if (isPaused) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % totalSlides);
    }, SLIDE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [isPaused, totalSlides]);

  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="relative z-10 flex flex-1 flex-col"
    >
      <motion.div variants={fadeUpVariants}>
        <Button
          href="/"
          variant="secondary"
          size="sm"
          leftIcon={
            <HugeiconsIcon
              icon={ArrowLeft01Icon}
              size={15}
              strokeWidth={1.7}
              aria-hidden="true"
            />
          }
        >
          Kembali ke beranda
        </Button>
      </motion.div>

      <div
        role="region"
        aria-roledescription="carousel"
        aria-label="Sorotan fitur penulisan HSRTECH"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocusCapture={() => setIsPaused(true)}
        onBlurCapture={() => setIsPaused(false)}
        className="mt-8 flex flex-1 flex-col justify-start pb-4 sm:mt-10 lg:mt-12"
      >
        <div
          aria-live="polite"
          className="min-h-[12.5rem] sm:min-h-[13.5rem]"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeIndex}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <p className="inline-flex items-center gap-2.5 font-mono text-[10px] tracking-[0.2em] text-primary uppercase">
                <span aria-hidden="true" className="h-px w-6 bg-primary/75" />
                <span>{activeSlide.eyebrow}</span>
              </p>

              <h1 className="mt-3.5 max-w-[16ch] font-headline text-[2.25rem] leading-[1.06] font-normal tracking-tight text-base-content sm:text-5xl lg:text-[3.25rem]">
                {activeSlide.title}
              </h1>

              <p className="mt-3.5 max-w-md text-sm leading-relaxed text-base-content/75">
                {activeSlide.body}
              </p>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Carousel Indicators directly below description */}
        <div
          role="group"
          aria-label="Pilih slide teks"
          className="mt-5 flex items-center gap-1.5"
        >
          {AUTH_SLIDES.map((slide, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={slide.eyebrow}
                type="button"
                onClick={() => setActiveIndex(index)}
                aria-label={`Pilih teks ${index + 1} dari ${totalSlides}`}
                aria-pressed={isActive}
                className={`h-2 rounded-full transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isActive
                    ? "w-7 bg-primary"
                    : "w-2 bg-base-content/25 hover:bg-base-content/45"
                }`}
              />
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}

function AuthAside() {
  const isDark = useResolvedIsDark();

  return (
    <aside
      aria-label="Informasi ruang menulis HSRTECH"
      className="relative flex flex-col overflow-hidden border-b border-base-content/10 bg-base-100 p-7 text-base-content sm:p-10 lg:border-r lg:border-b-0 lg:px-14 lg:pt-10 lg:pb-14"
    >
      <ArchitecturalVerticalGridAndGlow isDark={isDark} />
      <AuthAsideContent />
      <ArchitecturalFlutedColumns
        isDark={isDark}
        className="relative z-0 -mx-7 mt-6 -mb-7 h-24 sm:-mx-10 sm:-mb-10 sm:h-32 lg:-mx-14 lg:mt-6 lg:-mb-14 lg:h-48"
      />
    </aside>
  );
}

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid min-h-screen w-full bg-base-100 text-base-content lg:grid-cols-2">
        {/* Left Theme-Aware Architectural Panel (persistent across auth subroutes) */}
        <AuthAside />

        {/* Right Form Surface */}
        <div className="flex flex-col justify-between px-6 py-6 sm:px-12 sm:py-8 lg:px-16 lg:py-10">
          <div className="flex w-full items-center justify-end">
            <ThemeCycleButton className="border border-base-content/14 bg-base-200/90 bg-linear-to-b from-white/12 to-black/6 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_14px_-6px_rgba(0,0,0,0.26)] backdrop-blur-md" />
          </div>

          <motion.main
            variants={staggerContainerVariants}
            initial="hidden"
            animate="visible"
            className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-8"
          >
            <motion.div variants={fadeUpVariants} className="mb-5">
              <BrandLogo size="md" />
            </motion.div>

            <div key={pathname} className="w-full">
              {children}
            </div>
          </motion.main>

          <div className="hidden h-8 lg:block" aria-hidden="true" />
        </div>
      </div>
    </MotionConfig>
  );
}
