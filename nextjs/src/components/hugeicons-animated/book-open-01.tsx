"use client";

import type { Variants } from "framer-motion";
import { motion, useAnimation } from "framer-motion";
import type { HTMLAttributes } from "react";
import { forwardRef } from "react";
import { useIconAnimation } from "@/lib/use-icon-animation";
import { cn } from "@/lib/utils";

export interface BookOpen01IconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

interface BookOpen01IconProps extends HTMLAttributes<HTMLDivElement> {
  size?: number;
  alwaysAnimate?: boolean;
}

const pageVariants: Variants = {
  normal: { transform: "rotate(0deg) scale(1)" },
  animate: (side: number) => ({
    transform: [
      "rotate(0deg) scale(1)",
      `rotate(${side * -6}deg) scale(1.03)`,
      `rotate(${side * 1.5}deg) scale(1)`,
      "rotate(0deg) scale(1)",
    ],
    transition: { duration: 0.56, ease: [0.23, 1, 0.32, 1] },
  }),
};

const BookOpen01Icon = forwardRef<BookOpen01IconHandle, BookOpen01IconProps>(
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
            d="M7.99978 3.5H6.60021C4.43183 3.5 3.34764 3.5 2.67399 4.17362C2.00034 4.84724 2.00029 5.93144 2.00021 8.09982L2 13.3998C1.99992 15.5684 1.99987 16.6526 2.67353 17.3263C3.34719 18 4.43146 18 6.6 18H8.95042C10.4329 18 11.7092 19.0464 11.9999 20.5V5.5C11.0556 4.24097 9.99989 3.5 7.99978 3.5Z"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            variants={pageVariants}
            custom={1}
            animate={controls}
            initial="normal"
            style={{ transformBox: "view-box", originX: 0.5, originY: 0.7 }}
          />
          <motion.path
            d="M16.0001 3.5H17.3997C19.5681 3.5 20.6523 3.5 21.3259 4.17362C21.9996 4.84724 21.9996 5.93144 21.9997 8.09982L21.9999 13.3998C22 15.5684 22 16.6526 21.3264 17.3263C20.6527 18 19.5684 18 17.3999 18H15.0495C13.567 18 12.2907 19.0464 12 20.5V5.5C12.9443 4.24097 14 3.5 16.0001 3.5Z"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.5"
            variants={pageVariants}
            custom={-1}
            animate={controls}
            initial="normal"
            style={{ transformBox: "view-box", originX: 0.5, originY: 0.7 }}
          />
        </svg>
      </div>
    );
  },
);

BookOpen01Icon.displayName = "BookOpen01Icon";

export { BookOpen01Icon };
