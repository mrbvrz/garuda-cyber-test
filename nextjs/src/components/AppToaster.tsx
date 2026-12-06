"use client";

import {
  Alert02Icon,
  AlertCircleIcon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  InformationCircleIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { Toaster, useSonner } from "sonner";
import {
  getServerThemeSnapshot,
  getThemeSnapshot,
  parseThemeSnapshot,
  subscribeTheme,
} from "@/lib/theme";
import { playToastSound } from "@/lib/toast-sound";

const TOAST_TONE = {
  success: "border-l-success",
  error: "border-l-error",
  warning: "border-l-warning",
  info: "border-l-info",
} as const;

const ICON_TONE = {
  success: "border-success/25 bg-success/12 text-success",
  error: "border-error/25 bg-error/12 text-error",
  warning: "border-warning/25 bg-warning/12 text-warning",
  info: "border-info/25 bg-info/12 text-info",
} as const;

function ToastIcon({
  tone,
  icon,
}: {
  tone: keyof typeof ICON_TONE;
  icon: typeof CheckmarkCircle02Icon;
}) {
  return (
    <span
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${ICON_TONE[tone]}`}
      aria-hidden="true"
    >
      <HugeiconsIcon
        icon={icon}
        size={16}
        strokeWidth={1.7}
        aria-hidden="true"
      />
    </span>
  );
}

/** Plays a cue once per new toast, keyed by the toast id Sonner assigns. */
function useToastSound() {
  const { toasts } = useSonner();
  const seen = useRef(new Set<string | number>());

  useEffect(() => {
    for (const item of toasts) {
      if (seen.current.has(item.id)) continue;

      if (item.type === "error" || item.type === "warning") {
        playToastSound("error");
      } else if (item.type === "success" || item.type === "info") {
        playToastSound("success");
      }
    }

    seen.current = new Set(toasts.map((item) => item.id));
  }, [toasts]);
}

export default function AppToaster() {
  const snapshot = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getServerThemeSnapshot,
  );
  const { resolved } = parseThemeSnapshot(snapshot);

  useToastSound();

  return (
    <Toaster
      position="bottom-right"
      theme={resolved === "cukup-kopi" ? "dark" : "light"}
      closeButton
      visibleToasts={4}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "group relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-2xl border border-l-[3px] border-base-content/12 bg-base-200/95 p-4 pr-10 text-base-content shadow-[0_18px_38px_-14px_rgba(0,0,0,0.32)] backdrop-blur-md font-sans",
          icon: "mt-0.5 shrink-0",
          content: "min-w-0 flex-1",
          title:
            "text-sm font-medium leading-snug tracking-tight text-base-content!",
          description: "mt-1 text-xs leading-relaxed text-base-content/70!",
          closeButton:
            "absolute top-3 right-3 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-base-content/10 bg-base-300/60 text-base-content/60 transition-colors hover:bg-base-300 hover:text-base-content",
          success: `${TOAST_TONE.success}!`,
          error: `${TOAST_TONE.error}!`,
          warning: `${TOAST_TONE.warning}!`,
          info: `${TOAST_TONE.info}!`,
        },
      }}
      icons={{
        success: <ToastIcon tone="success" icon={CheckmarkCircle02Icon} />,
        error: <ToastIcon tone="error" icon={AlertCircleIcon} />,
        warning: <ToastIcon tone="warning" icon={Alert02Icon} />,
        info: <ToastIcon tone="info" icon={InformationCircleIcon} />,
        close: (
          <HugeiconsIcon
            icon={Cancel01Icon}
            size={13}
            strokeWidth={1.8}
            aria-hidden="true"
          />
        ),
      }}
    />
  );
}
