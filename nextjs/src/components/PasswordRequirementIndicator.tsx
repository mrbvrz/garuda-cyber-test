"use client";

import { Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { evaluatePasswordRequirements } from "@/lib/validations";

interface PasswordRequirementIndicatorProps {
  password: string;
  hasError?: boolean;
}

export default function PasswordRequirementIndicator({
  password,
  hasError = false,
}: PasswordRequirementIndicatorProps) {
  const evaluation = evaluatePasswordRequirements(password);
  const hasPassword = password.length > 0;
  const unmet = evaluation.items.filter((item) => !item.met);

  const tone = !hasPassword
    ? "text-base-content/55"
    : evaluation.isComplete
      ? "text-success"
      : hasError
        ? "text-error"
        : "text-base-content/60";

  const barTone =
    evaluation.metCount <= 2
      ? "bg-error"
      : evaluation.metCount === 3
        ? "bg-warning"
        : evaluation.metCount === 4
          ? "bg-info"
          : "bg-success";

  return (
    <div className="mt-1.5 space-y-1.5">
      <div className="flex items-center gap-2.5">
        <div
          role="progressbar"
          aria-label="Kekuatan kata sandi"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={evaluation.strengthPercent}
          className="flex flex-1 gap-1"
        >
          {evaluation.items.map((item, index) => (
            <span
              key={item.key}
              className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
                index < evaluation.metCount ? barTone : "bg-base-300"
              }`}
            />
          ))}
        </div>

        {hasPassword && (
          <span
            className={`shrink-0 font-mono text-[10px] tabular-nums ${tone}`}
          >
            {evaluation.metCount}/{evaluation.totalCount} ·{" "}
            {evaluation.strengthLabel}
          </span>
        )}
      </div>

      <p
        className={`flex items-start gap-1.5 text-[11px] leading-snug ${tone}`}
      >
        {evaluation.isComplete ? (
          <>
            <HugeiconsIcon
              icon={Tick02Icon}
              size={12}
              strokeWidth={2.2}
              className="mt-px shrink-0"
              aria-hidden="true"
            />
            <span>Syarat kata sandi terpenuhi.</span>
          </>
        ) : hasPassword ? (
          <span>Perlu: {unmet.map((item) => item.shortLabel).join(", ")}.</span>
        ) : (
          <span>
            Minimal 12 karakter, huruf besar dan kecil, angka, serta simbol.
          </span>
        )}
      </p>
    </div>
  );
}
