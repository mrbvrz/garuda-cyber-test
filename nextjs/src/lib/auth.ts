import type { User, UserRole } from "./types";

const TOKEN_KEY = "hsr_token";
const USER_KEY = "hsr_user";
const USER_META_KEY = "hsr_user_meta_v1";
const AUTH_EVENT = "hsr-auth-change";

interface UserLocalMeta {
  avatar?: string | null;
  bio?: string;
  job_title?: string;
}

export function resolveUserRole(user?: User | null): UserRole {
  if (!user) return "author";
  if (user.role === "admin" || user.role === "author") {
    return user.role;
  }
  return user.email === "nadira@hsrtech.id" ? "admin" : "author";
}

export function isAdminUser(user?: User | null): boolean {
  return resolveUserRole(user) === "admin";
}

function readMetaStore(): Record<string, UserLocalMeta> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(USER_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, UserLocalMeta>)
      : {};
  } catch {
    return {};
  }
}

function getMetaKey(user: Pick<User, "id" | "email">): string {
  return user.email?.trim().toLowerCase() || String(user.id);
}

function mergeUserWithMeta(user: User): User {
  const store = readMetaStore();
  const meta = store[getMetaKey(user)] ?? {};
  return {
    ...user,
    role: resolveUserRole(user),
    avatar: user.avatar !== undefined ? user.avatar : (meta.avatar ?? null),
    bio: user.bio !== undefined ? user.bio : (meta.bio ?? ""),
    job_title:
      user.job_title !== undefined ? user.job_title : (meta.job_title ?? ""),
  };
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return mergeUserWithMeta(JSON.parse(raw) as User);
  } catch {
    return null;
  }
}

export function subscribeAuth(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("storage", handler);
  window.addEventListener(AUTH_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(AUTH_EVENT, handler);
  };
}

export function getUserRawSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(USER_KEY);
}

export function getTokenSnapshot(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getServerNullSnapshot(): null {
  return null;
}

export function setAuthSession(token: string, user: User): void {
  if (typeof window === "undefined") return;
  const merged = mergeUserWithMeta(user);
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(merged));
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function updateStoredUser(partial: Partial<User>): User | null {
  if (typeof window === "undefined") return null;
  const current = getStoredUser();
  if (!current) return null;

  const prevKey = getMetaKey(current);
  const next: User = {
    ...current,
    ...partial,
    role: resolveUserRole({ ...current, ...partial }),
  };

  const store = readMetaStore();
  const nextMeta: UserLocalMeta = {
    ...(store[prevKey] ?? {}),
    avatar: next.avatar ?? null,
    bio: next.bio ?? "",
    job_title: next.job_title ?? "",
  };
  const nextKey = getMetaKey(next);
  if (prevKey !== nextKey) {
    delete store[prevKey];
  }
  store[nextKey] = nextMeta;

  window.localStorage.setItem(USER_META_KEY, JSON.stringify(store));
  window.localStorage.setItem(USER_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(AUTH_EVENT));
  return next;
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event(AUTH_EVENT));
}
