"use client";

import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { motion, useReducedMotion } from "framer-motion";
import Image from "next/image";
import { useResolvedIsDark } from "@/components/ArchitecturalFlutedBackdrop";
import { Button } from "@/components/ui";

export default function EditorialCtaCard({
  className = "mt-14 sm:mt-16",
}: {
  className?: string;
}) {
  const isDark = useResolvedIsDark();
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="tentang"
      aria-label="Ajakan bergabung menulis"
      className={`dashboard-highlight-surface scroll-mt-20 overflow-hidden rounded-2xl border border-primary/20 ${className}`.trim()}
    >
      <div className="grid grid-cols-1 items-center lg:grid-cols-12">
        <div className="flex flex-col justify-center gap-5 p-6 sm:p-8 lg:col-span-7 lg:min-h-[260px] lg:gap-6 lg:p-10">
          <div className="max-w-xl space-y-2.5">
            <h2 className="font-sans text-2xl font-semibold tracking-tight text-base-content sm:text-3xl">
              HSR Blog · Sistem Manajemen Konten Redaksi
            </h2>
            <p className="text-sm leading-relaxed text-base-content/75 sm:text-base">
              Susun draf artikel secara privat, jadwalkan waktu terbit
              otomatis, dan bagikan tulisan Anda bersama tim penulis di satu
              ruang kerja terstruktur.
            </p>
          </div>

          <div>
            <Button
              href="/register"
              variant="primary"
              size="lg"
              rightIcon={
                <HugeiconsIcon
                  icon={ArrowUpRight01Icon}
                  size={16}
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              }
            >
              Daftar menjadi penulis
            </Button>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="relative h-56 overflow-hidden px-6 sm:h-64 lg:col-span-5 lg:h-[260px] lg:pr-10 lg:pl-2 [mask-image:linear-gradient(to_bottom,transparent,black_16%,black_84%,transparent)]"
        >
          <motion.div
            animate={shouldReduceMotion ? undefined : { y: ["0%", "-50%"] }}
            transition={
              shouldReduceMotion
                ? undefined
                : {
                    duration: 22,
                    ease: "linear",
                    repeat: Number.POSITIVE_INFINITY,
                  }
            }
            className="mx-auto flex w-full max-w-md flex-col"
          >
            {[0, 1].map((copy) => (
              <div key={copy} className="pb-6">
                <Image
                  src={
                    isDark
                      ? "/cta-writers-grid-dark.png"
                      : "/cta-writers-grid-light.png"
                  }
                  alt=""
                  width={896}
                  height={1200}
                  sizes="(max-width: 1024px) 100vw, 420px"
                  className="h-auto w-full select-none opacity-90"
                  draggable={false}
                />
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </section>
  );
}
