"use client";

import ActivePulseDot from "@/components/ActivePulseDot";

interface UserAvatarProps {
  name?: string | null;
  avatar?: string | null;
  isActive?: boolean;
  highlightPrimary?: boolean;
  alt?: string;
  activeLabel?: string;
  sizeClass?: string;
}

function getUserInitials(name?: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

/** Avatar pengguna berbentuk persegi membulat (rounded-xl) dengan indikator dot hijau berdenyut saat sesi aktif. */
export default function UserAvatar({
  name,
  avatar,
  isActive = false,
  highlightPrimary = false,
  alt,
  activeLabel = "Sedang aktif",
  sizeClass = "h-9 w-9",
}: UserAvatarProps) {
  const borderClass = highlightPrimary
    ? "border border-primary/30"
    : "border border-base-content/12";

  const surfaceClass = highlightPrimary
    ? "bg-primary/12 text-primary"
    : "bg-base-300 text-base-content/75";

  return (
    <div
      className="relative inline-flex shrink-0"
      title={isActive ? activeLabel : undefined}
    >
      {avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={avatar}
          alt={alt ?? (name ? `Avatar ${name}` : "Avatar pengguna")}
          className={`${sizeClass} shrink-0 rounded-xl object-cover ${borderClass}`}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-xl font-mono text-xs font-semibold ${borderClass} ${surfaceClass}`}
        >
          {getUserInitials(name)}
        </span>
      )}

      {isActive && (
        <span
          data-active-avatar-dot="true"
          className="absolute -right-[3px] -bottom-[3px] z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-base-200 ring-1 ring-base-200"
        >
          <ActivePulseDot size="sm" label={activeLabel} />
        </span>
      )}
    </div>
  );
}
