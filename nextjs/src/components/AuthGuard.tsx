"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import {
  getServerNullSnapshot,
  getTokenSnapshot,
  subscribeAuth,
} from "@/lib/auth";

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface AuthGuardProps {
  children: React.ReactNode;
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter();
  const isClient = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot,
  );
  const token = useSyncExternalStore(
    subscribeAuth,
    getTokenSnapshot,
    getServerNullSnapshot,
  );

  useEffect(() => {
    if (isClient && !token) {
      router.replace("/login");
    }
  }, [isClient, token, router]);

  if (!isClient || !token) {
    return (
      <div
        role="status"
        aria-label="Memeriksa sesi autentikasi"
        className="min-h-screen w-full bg-base-100 px-4 py-10 text-base-content"
      >
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex flex-col gap-3 border-b border-base-content/10 pb-6">
            <div className="skeleton h-4 w-44" />
            <div className="skeleton h-10 w-2/3 max-w-lg" />
            <div className="skeleton h-4 w-1/2 max-w-md" />
          </div>
          <div className="rounded-2xl border border-base-content/12 bg-base-200 p-6">
            <div className="skeleton mb-3 h-4 w-32" />
            <div className="skeleton mb-3 h-8 w-3/4" />
            <div className="skeleton mb-2 h-4 w-full" />
            <div className="skeleton h-4 w-5/6" />
          </div>
          <div className="space-y-4">
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                className="rounded-2xl border border-base-content/10 bg-base-200/70 p-5"
              >
                <div className="skeleton mb-2 h-4 w-28" />
                <div className="skeleton mb-2 h-6 w-2/3" />
                <div className="skeleton h-4 w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
