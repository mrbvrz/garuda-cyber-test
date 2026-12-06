"use client";

import type { Variants } from "framer-motion";
import { motion, useAnimation } from "framer-motion";
import type { HTMLAttributes } from "react";
import { forwardRef } from "react";
import { useIconAnimation } from "@/lib/use-icon-animation";
import { cn } from "@/lib/utils";

export interface Home01IconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

interface Home01IconProps extends HTMLAttributes<HTMLDivElement> {
  size?: number;
  alwaysAnimate?: boolean;
}

const homeVariants: Variants = {
  normal: { transform: "translateY(0px) scale(1)" },
  animate: {
    transform: [
      "translateY(0px) scale(1)",
      "translateY(-1.4px) scale(1.06)",
      "translateY(0.35px) scale(0.98)",
      "translateY(0px) scale(1)",
    ],
    transition: { duration: 0.54, ease: [0.23, 1, 0.32, 1] },
  },
};

const Home01Icon = forwardRef<Home01IconHandle, Home01IconProps>(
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
          <motion.path
            d="M3 11.9896V14.5C3 17.7998 3 19.4497 4.02513 20.4749C5.05025 21.5 6.70017 21.5 10 21.5H14C17.2998 21.5 18.9497 21.5 19.9749 20.4749C21 19.4497 21 17.7998 21 14.5V11.9896C21 10.3083 21 9.46773 20.6441 8.74005C20.2882 8.01237 19.6247 7.49628 18.2976 6.46411L16.2976 4.90855C14.2331 3.30285 13.2009 2.5 12 2.5C10.7991 2.5 9.76689 3.30285 7.70242 4.90855L5.70241 6.46411C4.37533 7.49628 3.71179 8.01237 3.3559 8.74005C3 9.46773 3 10.3083 3 11.9896Z"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            variants={homeVariants}
            animate={controls}
            initial="normal"
            style={{ transformBox: "view-box", originX: 0.5, originY: 0.7 }}
          />
        </svg>
      </div>
    );
  },
);

Home01Icon.displayName = "Home01Icon";

export { Home01Icon };
