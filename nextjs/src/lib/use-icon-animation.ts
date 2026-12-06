"use client";

import type { LegacyAnimationControls } from "framer-motion";
import { spring, useReducedMotion } from "framer-motion";
import type { ForwardedRef, MouseEventHandler } from "react";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

/**
 * Damped spring curve used by hugeicons-animated icon animations.
 */
export function springEase(bounce = 0.45, visualDuration = 0.35) {
  const generator = spring({ keyframes: [0, 1], bounce, visualDuration });
  let settle = 0;
  while (!generator.next(settle).done && settle < 5000) settle += 10;
  return (progress: number) =>
    progress >= 1 ? 1 : generator.next(progress * settle).value;
}

const NUMBER = /-?\d*\.?\d+/g;

/**
 * Interpolate an SVG path along keyframe poses without distorting stroke width.
 */
export function pathAt(poses: string[], t: number) {
  const i = Math.min(Math.max(Math.floor(t), 0), poses.length - 2);
  const to = poses[i + 1].match(NUMBER) ?? [];
  let k = 0;
  return poses[i].replace(NUMBER, (from) => {
    const value = Number(from) + (Number(to[k++]) - Number(from)) * (t - i);
    return String(Math.round(value * 10000) / 10000);
  });
}

export interface AnimatedIconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

interface UseIconAnimationOptions {
  controls: LegacyAnimationControls;
  loops?: boolean;
  alwaysAnimate?: boolean;
  loopIntervalMs?: number;
  onMouseEnter?: MouseEventHandler<HTMLDivElement>;
  onMouseLeave?: MouseEventHandler<HTMLDivElement>;
  ref: ForwardedRef<AnimatedIconHandle>;
}

export function useParentInteractiveHover(
  targetRef: React.RefObject<HTMLDivElement | null>,
  isControlledRef: React.RefObject<boolean>,
  onEnter: () => void,
  onLeave: () => void,
) {
  useEffect(() => {
    const el = targetRef.current;
    if (!el || isControlledRef.current) return;
    const interactiveParent = el.closest(
      'a, button, [role="menuitem"], [role="tab"]',
    );
    if (!interactiveParent || interactiveParent === el) return;

    interactiveParent.addEventListener("mouseenter", onEnter);
    interactiveParent.addEventListener("mouseleave", onLeave);
    return () => {
      interactiveParent.removeEventListener("mouseenter", onEnter);
      interactiveParent.removeEventListener("mouseleave", onLeave);
    };
  }, [targetRef, isControlledRef, onEnter, onLeave]);
}

export function useIconAnimation({
  controls,
  loops = false,
  alwaysAnimate = false,
  loopIntervalMs = 2200,
  onMouseEnter,
  onMouseLeave,
  ref,
}: UseIconAnimationOptions) {
  const shouldReduceMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const isControlledRef = useRef(false);
  const isPlayingRef = useRef(false);
  const runRef = useRef(0);

  const startAnimation = useCallback(() => {
    if (shouldReduceMotion || isPlayingRef.current) return;

    isPlayingRef.current = true;
    const run = ++runRef.current;
    controls.set("normal");
    void controls.start("animate").then(() => {
      if (runRef.current === run) isPlayingRef.current = false;
    });
  }, [controls, shouldReduceMotion]);

  const stopAnimation = useCallback(() => {
    if (!loops) return;

    runRef.current++;
    isPlayingRef.current = false;
    void controls.start("normal");
  }, [controls, loops]);

  useImperativeHandle(
    ref,
    () => {
      isControlledRef.current = true;
      return { startAnimation, stopAnimation };
    },
    [startAnimation, stopAnimation],
  );

  // Trigger animation whenever the user hovers an enclosing sidebar link, button, or tab
  useParentInteractiveHover(containerRef, isControlledRef, startAnimation, stopAnimation);

  useEffect(() => {
    if (!alwaysAnimate || shouldReduceMotion) return;

    const initialTimer = window.setTimeout(() => {
      startAnimation();
    }, 180);
    const intervalId = window.setInterval(() => {
      startAnimation();
    }, loopIntervalMs);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [alwaysAnimate, loopIntervalMs, shouldReduceMotion, startAnimation]);

  const handleMouseEnter = useCallback<MouseEventHandler<HTMLDivElement>>(
    (event) => {
      onMouseEnter?.(event);
      if (!isControlledRef.current) startAnimation();
    },
    [onMouseEnter, startAnimation],
  );

  const handleMouseLeave = useCallback<MouseEventHandler<HTMLDivElement>>(
    (event) => {
      onMouseLeave?.(event);
      if (!isControlledRef.current) stopAnimation();
    },
    [onMouseLeave, stopAnimation],
  );

  return { containerRef, handleMouseEnter, handleMouseLeave };
}
