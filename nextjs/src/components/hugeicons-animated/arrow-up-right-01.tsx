"use client";

import type { Variants } from "framer-motion";
import { motion, useAnimation } from "framer-motion";
import type { HTMLAttributes } from "react";
import { forwardRef } from "react";
import { useIconAnimation } from "@/lib/use-icon-animation";
import { cn } from "@/lib/utils";

export interface ArrowUpRight01IconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

interface ArrowUpRight01IconProps extends HTMLAttributes<HTMLDivElement> {
  size?: number | string;
  alwaysAnimate?: boolean;
}

const arrowVariants: Variants = {
  normal: { transform: "translate(0px, 0px) scale(1)" },
  animate: {
    transform: [
      "translate(0px, 0px) scale(1)",
      "translate(2px, -2px) scale(1.06)",
      "translate(-0.4px, 0.4px) scale(0.98)",
      "translate(0px, 0px) scale(1)",
    ],
    transition: { duration: 0.56, ease: [0.23, 1, 0.32, 1] },
  },
};

const ArrowUpRight01Icon = forwardRef<
  ArrowUpRight01IconHandle,
  ArrowUpRight01IconProps
>(
  (
    { onMouseEnter, onMouseLeave, className, size = 28, alwaysAnimate = false, ...props },
    ref,
  ) => {
    const controls = useAnimation();
    const { containerRef, handleMouseEnter, handleMouseLeave } =
      useIconAnimation({
        controls,
        loops: false,
        alwaysAnimate,
        loopIntervalMs: 1800,
        onMouseEnter,
        onMouseLeave,
        ref,
      });

    return (
      <div
        ref={containerRef}
        className={cn("inline-flex shrink-0 items-center justify-center", className)}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        {...props}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          overflow="visible"
          className="h-full w-full"
        >
          <motion.path
            d="M9 6.65032C9 6.65032 15.9383 6.10759 16.9154 7.08463C17.8924 8.06167 17.3496 15 17.3496 15M16.5 7.5L6.5 17.5"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.6"
            variants={arrowVariants}
            animate={controls}
            initial="normal"
            style={{ transformBox: "view-box", originX: 0.5, originY: 0.5 }}
          />
        </svg>
      </div>
    );
  },
);

ArrowUpRight01Icon.displayName = "ArrowUpRight01Icon";

export { ArrowUpRight01Icon };
