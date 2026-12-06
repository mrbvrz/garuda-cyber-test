"use client";

interface ActivePulseDotProps {
  size?: "sm" | "md";
  label?: string;
  className?: string;
}

export default function ActivePulseDot({
  size = "sm",
  label = "Sedang aktif",
  className = "",
}: ActivePulseDotProps) {
  const outerSize = size === "md" ? "h-2.5 w-2.5" : "h-2 w-2";

  return (
    <span
      role="status"
      aria-label={label}
      title={label}
      className={`relative inline-flex ${outerSize} shrink-0 items-center justify-center ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className="absolute inline-flex h-full w-full rounded-full bg-success opacity-75 motion-safe:animate-ping"
      />
      <span
        aria-hidden="true"
        className={`relative inline-flex ${outerSize} rounded-full bg-success ring-2 ring-success/30`}
      />
    </span>
  );
}
