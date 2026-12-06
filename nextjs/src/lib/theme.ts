export type ThemeMode = "light" | "dark" | "system";
export type DaisyThemeName = "cukup-terang" | "cukup-kopi";

export const THEME_STORAGE_KEY = "hsr_theme_mode";
export const THEME_EVENT = "hsr-theme-change";

export const THEME_INIT_SCRIPT = `(() => {
  try {
    var stored = localStorage.getItem("${THEME_STORAGE_KEY}");
    var mode = stored === "light" || stored === "dark" ? stored : "system";
    var systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    var resolved = mode === "dark" || (mode === "system" && systemDark) ? "cukup-kopi" : "cukup-terang";
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute("content", mode === "system" ? "light dark" : mode);
    }
    document.documentElement.setAttribute("data-theme", resolved);
    document.documentElement.style.colorScheme = mode === "system" ? "light dark" : mode;
  } catch {}
})();`;

export function getStoredThemeMode(): ThemeMode {
  if (typeof window === "undefined") return "system";
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
    return "system";
  } catch {
    return "system";
  }
}

export function resolveDaisyTheme(mode: ThemeMode): DaisyThemeName {
  if (mode === "light") return "cukup-terang";
  if (mode === "dark") return "cukup-kopi";
  if (typeof window === "undefined") return "cukup-terang";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "cukup-kopi"
    : "cukup-terang";
}

export function syncDomTheme(mode: ThemeMode): DaisyThemeName {
  const resolved = resolveDaisyTheme(mode);
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", resolved);
    document.documentElement.style.colorScheme =
      mode === "system" ? "light dark" : mode;
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute("content", mode === "system" ? "light dark" : mode);
    }
  }
  return resolved;
}

export function applyThemeMode(mode: ThemeMode): DaisyThemeName {
  if (typeof window !== "undefined") {
    try {
      if (mode === "system") {
        window.localStorage.removeItem(THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, mode);
      }
    } catch {
      // Ignore storage failures in restricted contexts and still update DOM.
    }
    const resolved = syncDomTheme(mode);
    window.dispatchEvent(new Event(THEME_EVENT));
    return resolved;
  }
  return "cukup-terang";
}

type ViewTransitionDoc = Document & {
  startViewTransition?: (updateCallback: () => void) => {
    finished: Promise<void>;
  };
};

/** Terapkan mode tema dengan animasi transisi radial (View Transitions) atau fade lembut sebagai fallback. */
export function applyThemeModeWithTransition(
  mode: ThemeMode,
  trigger?: HTMLElement | { x: number; y: number } | null,
): DaisyThemeName {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return "cukup-terang";
  }

  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const nextResolved = resolveDaisyTheme(mode);
  const currentResolved = document.documentElement.getAttribute("data-theme");
  const vtDoc = document as ViewTransitionDoc;

  if (
    prefersReducedMotion ||
    currentResolved === nextResolved ||
    typeof vtDoc.startViewTransition !== "function"
  ) {
    if (!prefersReducedMotion && currentResolved !== nextResolved) {
      document.documentElement.classList.add("theme-color-fade");
      window.setTimeout(() => {
        document.documentElement.classList.remove("theme-color-fade");
      }, 300);
    }
    return applyThemeMode(mode);
  }

  let x = window.innerWidth - 96;
  let y = 28;
  if (trigger instanceof HTMLElement) {
    const rect = trigger.getBoundingClientRect();
    x = rect.left + rect.width / 2;
    y = rect.top + rect.height / 2;
  } else if (trigger && "x" in trigger && "y" in trigger) {
    x = trigger.x;
    y = trigger.y;
  }

  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--theme-reveal-x", `${x}px`);
  rootStyle.setProperty("--theme-reveal-y", `${y}px`);
  rootStyle.setProperty("--theme-reveal-r", `${Math.ceil(maxRadius)}px`);

  vtDoc.startViewTransition(() => {
    applyThemeMode(mode);
  });

  return nextResolved;
}

export function subscribeTheme(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      syncDomTheme(getStoredThemeMode());
      callback();
    }
  };

  const handleThemeEvent = () => {
    callback();
  };

  const handleSystemChange = () => {
    const mode = getStoredThemeMode();
    if (mode === "system") {
      syncDomTheme("system");
    }
    callback();
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(THEME_EVENT, handleThemeEvent);
  mediaQuery.addEventListener("change", handleSystemChange);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(THEME_EVENT, handleThemeEvent);
    mediaQuery.removeEventListener("change", handleSystemChange);
  };
}

export function getThemeSnapshot(): string {
  const mode = getStoredThemeMode();
  const resolved = resolveDaisyTheme(mode);
  return `${mode}:${resolved}`;
}

export function getServerThemeSnapshot(): string {
  return "system:cukup-terang";
}

export function parseThemeSnapshot(snapshot: string): {
  mode: ThemeMode;
  resolved: DaisyThemeName;
} {
  const [rawMode, rawResolved] = snapshot.split(":");
  const mode: ThemeMode =
    rawMode === "light" || rawMode === "dark" ? rawMode : "system";
  const resolved: DaisyThemeName =
    rawResolved === "cukup-kopi" ? "cukup-kopi" : "cukup-terang";
  return { mode, resolved };
}
