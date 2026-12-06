"use client";

import type { Variants } from "framer-motion";
import { motion, useAnimation } from "framer-motion";
import type { HTMLAttributes } from "react";
import { forwardRef } from "react";
import { useIconAnimation } from "@/lib/use-icon-animation";
import { cn } from "@/lib/utils";

export interface InformationCircleIconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

interface InformationCircleIconProps extends HTMLAttributes<HTMLDivElement> {
  size?: number;
  alwaysAnimate?: boolean;
}

const ringVariants: Variants = {
  normal: { transform: "scale(1)" },
  animate: {
    transform: ["scale(1)", "scale(1.07)", "scale(0.98)", "scale(1)"],
    transition: { duration: 0.52, ease: [0.23, 1, 0.32, 1] },
  },
};

const stemVariants: Variants = {
  normal: { transform: "translateY(0px)" },
  animate: {
    transform: [
      "translateY(0px)",
      "translateY(-1.2px)",
      "translateY(0.35px)",
      "translateY(0px)",
    ],
    transition: { duration: 0.52, ease: [0.23, 1, 0.32, 1] },
  },
};

const InformationCircleIcon = forwardRef<
  InformationCircleIconHandle,
  InformationCircleIconProps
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
        >
          <motion.circle
            cx="12"
            cy="12"
            r="10"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            variants={ringVariants}
            animate={controls}
            initial="normal"
            style={{ transformBox: "view-box", originX: 0.5, originY: 0.5 }}
          />
          <motion.path
            d="M12 16V12"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            variants={stemVariants}
            animate={controls}
            initial="normal"
          />
          <motion.path
            d="M12.125 8.25H12M12.25 8.25C12.25 8.11193 12.1381 8 12 8C11.8619 8 11.75 8.11193 11.75 8.25C11.75 8.38807 11.8619 8.5 12 8.5C12.1381 8.5 12.25 8.38807 12.25 8.25Z"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            variants={stemVariants}
            animate={controls}
            initial="normal"
          />
        </svg>
      </div>
    );
  },
);

InformationCircleIcon.displayName = "InformationCircleIcon";

export { InformationCircleIcon };
