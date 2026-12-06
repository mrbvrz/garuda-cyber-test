"use client";

import { ArrowLeft01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { MotionConfig, motion } from "framer-motion";
import BrandLogo from "@/components/BrandLogo";
import { fadeUpVariants, staggerContainerVariants } from "@/lib/motion";
import Button from "@/components/ui/Button";

export default function NotFound() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen items-center justify-center bg-base-100 px-4 py-12 overflow-hidden">
        {/* Ambient gradient orbs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `
              radial-gradient(60% 60% at 80% 10%, color-mix(in oklab, var(--color-primary) 18%, transparent) 0%, transparent 60%),
              radial-gradient(50% 50% at 10% 90%, color-mix(in oklab, var(--color-secondary) 14%, transparent) 0%, transparent 55%),
              radial-gradient(40% 40% at 50% 50%, color-mix(in oklab, var(--color-primary) 8%, transparent) 0%, transparent 70%)
            `,
          }}
        />

        <motion.main
          variants={staggerContainerVariants}
          initial="hidden"
          animate="visible"
          className="relative z-10 mx-auto w-full max-w-md text-center"
        >
          <motion.div variants={fadeUpVariants} className="mb-8 flex justify-center">
            <BrandLogo size="md" />
          </motion.div>

          <motion.div variants={fadeUpVariants} className="mb-6">
            <p className="font-headline text-7xl font-normal tracking-tight text-base-content/15">
              404
            </p>
            <h1 className="mt-2 font-sans text-2xl font-medium tracking-tight text-base-content">
              Halaman tidak ditemukan
            </h1>
            <p className="mt-3 text-base-content/60">
              Naskah yang Anda cari tampaknya tidak ada di arsip kami. Mungkin tautan ini sudah
              kadaluarsa atau salah ketik.
            </p>
          </motion.div>

          <motion.div variants={fadeUpVariants} className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              href="/posts"
              variant="primary"
              size="lg"
              className="w-full sm:w-auto"
              leftIcon={
                <HugeiconsIcon
                  icon={Search01Icon}
                  size={16}
                  aria-hidden="true"
                />
              }
            >
              Jelajahi jurnal publik
            </Button>
            <Button
              href="/"
              variant="secondary"
              size="lg"
              className="w-full sm:w-auto"
              leftIcon={
                <HugeiconsIcon
                  icon={ArrowLeft01Icon}
                  size={16}
                  aria-hidden="true"
                />
              }
            >
              Kembali ke beranda
            </Button>
          </motion.div>
        </motion.main>
      </div>
    </MotionConfig>
  );
}