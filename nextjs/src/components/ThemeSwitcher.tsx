"use client";

import { ComputerIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useSyncExternalStore } from "react";
import { Moon02Icon, Sun03Icon } from "@/components/hugeicons-animated";
import { FAST_TRANSITION, TAP_SCALE } from "@/lib/motion";
import {
  applyThemeModeWithTransition,
  getServerThemeSnapshot,
  getThemeSnapshot,
  parseThemeSnapshot,
  subscribeTheme,
  type ThemeMode,
} from "@/lib/theme";

const THEME_CYCLE: ThemeMode[] = ["light", "dark", "system"];

const THEME_LABELS: Record<ThemeMode, string> = {
  light: "Terang",
  dark: "Gelap",
  system: "Sistem",
};

export function ThemeCycleButton({ className = "" }: { className?: string }) {
  const snapshot = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );
  const { mode: activeThemeMode } = parseThemeSnapshot(snapshot);
  const nextThemeMode =
    THEME_CYCLE[
      (THEME_CYCLE.indexOf(activeThemeMode) + 1) % THEME_CYCLE.length
    ];

  return (
    <MotionConfig reducedMotion="user">
      <motion.button
        type="button"
        data-theme-mode={activeThemeMode}
        whileTap={TAP_SCALE}
        transition={FAST_TRANSITION}
        onClick={(event) =>
          applyThemeModeWithTransition(nextThemeMode, event.currentTarget)
        }
        aria-label={`Tema aktif: ${THEME_LABELS[activeThemeMode]}. Klik untuk beralih ke ${THEME_LABELS[nextThemeMode]}`}
        title={`Tema: ${THEME_LABELS[activeThemeMode]} (klik untuk ${THEME_LABELS[nextThemeMode]})`}
        className={`inline-flex h-9 w-9 items-center justify-center rounded-xl text-base-content/75 transition-colors duration-150 hover:bg-base-content/8 hover:text-base-content ${className}`.trim()}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={activeThemeMode}
            initial={{ opacity: 0, rotate: -25, scale: 0.75 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 25, scale: 0.75 }}
            transition={FAST_TRANSITION}
            className="inline-flex items-center justify-center"
          >
            {activeThemeMode === "light" ? (
              <Sun03Icon size={16} aria-hidden="true" />
            ) : activeThemeMode === "dark" ? (
              <Moon02Icon size={16} aria-hidden="true" />
            ) : (
              <HugeiconsIcon
                icon={ComputerIcon}
                size={16}
                strokeWidth={1.6}
                aria-hidden="true"
              />
            )}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </MotionConfig>
  );
}
