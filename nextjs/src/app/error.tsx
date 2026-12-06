"use client";

import { ArrowLeft01Icon, Refresh01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { MotionConfig, motion } from "framer-motion";
import { useEffect, useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import { fadeUpVariants, staggerContainerVariants } from "@/lib/motion";
import { GLASS_BTN_PRIMARY, GLASS_BTN_SECONDARY } from "@/lib/ui";

export default function Error({
  error,
  reset,
}: Readonly<{
  error: Error & { digest?: string };
  reset: () => void;
}>) {
  const [isRetrying, setIsRetrying] = useState(false);

  const handleRetry = () => {
    setIsRetrying(true);
    reset();
    setTimeout(() => setIsRetrying(false), 1000);
  };

  useEffect(() => {
    console.error("[Error Boundary]", error.message, error.digest);
  }, [error, error.digest]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen items-center justify-center bg-base-100 px-4 py-12 overflow-hidden">
        {/* Ambient gradient orbs - error tone */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `
              radial-gradient(60% 60% at 80% 10%, color-mix(in oklab, var(--color-error) 18%, transparent) 0%, transparent 60%),
              radial-gradient(50% 50% at 10% 90%, color-mix(in oklab, var(--color-warning) 14%, transparent) 0%, transparent 55%),
              radial-gradient(40% 40% at 50% 50%, color-mix(in oklab, var(--color-error) 8%, transparent) 0%, transparent 70%)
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
              500
            </p>
            <h1 className="mt-2 font-sans text-2xl font-medium tracking-tight text-base-content">
              Kesalahan server
            </h1>
            <p className="mt-3 text-base-content/60">
              Terjadi kesalahan tak terduga. Tim kami telah diberitahu dan sedang menyelidikinya.
            </p>
            {process.env.NODE_ENV === "development" && (
              <pre className="mt-4 text-left rounded-lg bg-base-200 p-3 text-xs font-mono text-base-content/70 overflow-x-auto">
                {error.message}
                {error.digest && `\nDigest: ${error.digest}`}
              </pre>
            )}
          </motion.div>

          <motion.div variants={fadeUpVariants} className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={handleRetry}
              disabled={isRetrying}
              className={`${GLASS_BTN_SECONDARY} w-full sm:w-auto ${isRetrying ? "pointer-events-none opacity-55" : ""}`}
            >
              <HugeiconsIcon
                icon={Refresh01Icon}
                size={16}
                className={isRetrying ? "animate-spin" : ""}
                aria-hidden="true"
              />
              <span>{isRetrying ? "Mencoba lagi..." : "Coba lagi"}</span>
            </button>
            <Link
              href="/"
              className={`${GLASS_BTN_PRIMARY} w-full sm:w-auto`}
            >
              <HugeiconsIcon
                icon={ArrowLeft01Icon}
                size={16}
                aria-hidden="true"
              />
              Kembali ke beranda
            </Link>
          </motion.div>
        </motion.main>
      </div>
    </MotionConfig>
  );
}