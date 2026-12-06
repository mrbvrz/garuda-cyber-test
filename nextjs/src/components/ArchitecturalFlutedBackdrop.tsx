"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useSyncExternalStore } from "react";
import { flutedColumnVariants, UNSLOP_EASE } from "@/lib/motion";
import {
  getServerThemeSnapshot,
  getThemeSnapshot,
  parseThemeSnapshot,
  subscribeTheme,
} from "@/lib/theme";

const FLUTED_COLUMNS_5 = [
  { heightClass: "h-[52%]", opacityClass: "opacity-60" },
  { heightClass: "h-full", opacityClass: "opacity-100" },
  { heightClass: "h-[80%]", opacityClass: "opacity-90" },
  { heightClass: "h-[64%]", opacityClass: "opacity-75" },
  { heightClass: "h-[38%]", opacityClass: "opacity-45" },
];

const FLUTED_COLUMNS_8 = [
  { heightClass: "h-[42%]", opacityClass: "opacity-50" },
  { heightClass: "h-[68%]", opacityClass: "opacity-78" },
  { heightClass: "h-[92%]", opacityClass: "opacity-95" },
  { heightClass: "h-[60%]", opacityClass: "opacity-72" },
  { heightClass: "h-full", opacityClass: "opacity-100" },
  { heightClass: "h-[78%]", opacityClass: "opacity-88" },
  { heightClass: "h-[54%]", opacityClass: "opacity-65" },
  { heightClass: "h-[36%]", opacityClass: "opacity-45" },
];

export function useResolvedIsDark(): boolean {
  const themeSnapshot = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );
  const { resolved: daisyTheme } = parseThemeSnapshot(themeSnapshot);
  return daisyTheme === "cukup-kopi";
}

export function ArchitecturalVerticalGridAndGlow({
  isDark,
  showGrid = true,
}: {
  isDark: boolean;
  showGrid?: boolean;
}) {
  const gridColor = isDark
    ? "rgba(224,216,208,0.045)"
    : "rgba(44,40,37,0.045)";
  const glowColor = isDark
    ? "radial-gradient(120% 100% at 50% 100%, rgba(232,125,75,0.20), transparent 72%)"
    : "radial-gradient(120% 100% at 50% 100%, rgba(217,107,39,0.18), transparent 72%)";

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {showGrid && (
        <div
          className="absolute inset-0 opacity-70"
          style={{
            backgroundImage: `repeating-linear-gradient(90deg, ${gridColor} 0 1px, transparent 1px 88px)`,
          }}
        />
      )}
      <div
        className="absolute inset-x-0 bottom-0 h-2/3"
        style={{
          background: glowColor,
        }}
      />
    </div>
  );
}

export function ArchitecturalFlutedColumns({
  isDark,
  count = 5,
  alwaysAnimate = false,
  className = "",
}: {
  isDark: boolean;
  count?: 5 | 8;
  alwaysAnimate?: boolean;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();
  const columns = count === 8 ? FLUTED_COLUMNS_8 : FLUTED_COLUMNS_5;
  const columnBg = isDark
    ? "linear-gradient(to top, #F6F1EA, #E87D4B, transparent)"
    : "linear-gradient(to top, #F6F1EA, #D96B27, transparent)";
  const patternColor = isDark
    ? "repeating-linear-gradient(90deg, rgba(17,16,14,0.22) 0 1px, rgba(255,255,255,0.13) 1px 3px, rgba(17,16,14,0) 3px 18px)"
    : "repeating-linear-gradient(90deg, rgba(44,40,37,0.15) 0 1px, rgba(255,255,255,0.2) 1px 3px, rgba(44,40,37,0) 3px 18px)";

  return (
    <div aria-hidden="true" className={`flex items-end ${className}`.trim()}>
      {columns.map((col, idx) => (
        <motion.div
          key={idx}
          custom={idx}
          variants={alwaysAnimate && !shouldReduceMotion ? undefined : flutedColumnVariants}
          initial={alwaysAnimate && !shouldReduceMotion ? { opacity: 0.45, scaleY: 0.72 } : "hidden"}
          animate={
            alwaysAnimate && !shouldReduceMotion
              ? {
                  opacity: [0.85, 1, 0.85],
                  scaleY: [1, 0.78 + (idx % 2) * 0.08, 1],
                }
              : "visible"
          }
          transition={
            alwaysAnimate && !shouldReduceMotion
              ? {
                  duration: 3.1 + (idx % 3) * 0.45,
                  delay: idx * 0.22,
                  repeat: Number.POSITIVE_INFINITY,
                  ease: UNSLOP_EASE,
                }
              : undefined
          }
          style={{ transformOrigin: "bottom" }}
          className={`${col.heightClass} flex-1`}
        >
          <div
            className={`${col.opacityClass} relative h-full w-full overflow-hidden rounded-t-sm border-r border-base-300/60 last:border-r-0`}
            style={{
              background: columnBg,
            }}
          >
            <div
              className="absolute inset-0 opacity-60"
              style={{
                backgroundImage: patternColor,
              }}
            />
          </div>
        </motion.div>
      ))}
    </div>
  );
}
