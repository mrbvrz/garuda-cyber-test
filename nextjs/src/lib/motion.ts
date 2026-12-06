import type { Transition, Variants } from "framer-motion";

export const UNSLOP_EASE: [number, number, number, number] = [
  0.22, 1, 0.36, 1,
];

export const FAST_TRANSITION: Transition = {
  duration: 0.15,
  ease: UNSLOP_EASE,
};

const ENTER_TRANSITION: Transition = {
  duration: 0.36,
  ease: UNSLOP_EASE,
};

export const TAP_SCALE = {
  scale: 0.98,
};

export const fadeUpVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 8,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: ENTER_TRANSITION,
  },
};

export const staggerContainerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.05,
    },
  },
};

export const flutedColumnVariants: Variants = {
  hidden: {
    opacity: 0.35,
    scaleY: 0.72,
  },
  visible: (index: number) => ({
    opacity: 1,
    scaleY: 1,
    transition: {
      duration: 0.44,
      delay: Math.min(index, 5) * 0.05,
      ease: UNSLOP_EASE,
    },
  }),
};
