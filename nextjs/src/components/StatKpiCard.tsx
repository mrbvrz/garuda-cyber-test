"use client";

import { AnimatePresence, motion } from "framer-motion";
import StatCardOverlayChart, {
  type StatOverlayPoint,
} from "@/components/StatCardOverlayChart";

export function toOverlaySeries(values: number[]): StatOverlayPoint[] {
  return values.map((value, step) => ({ step, value }));
}

export function normalizeTrendValues(
  rawValues: number[],
  fallback: number[],
): number[] {
  if (rawValues.length < 2) return fallback;
  const max = Math.max(...rawValues);
  if (max <= 0) return fallback;
  return rawValues.map((value) => Math.round(24 + (value / max) * 62));
}

export interface StatKpiTrend {
  /** Persentase perubahan; negatif berarti turun. */
  value: number;
  label?: string;
}

export interface StatKpiCardProps {
  label: string;
  value: string;
  desc: string;
  trend?: StatKpiTrend | null;
  loading?: boolean;
  valueClassName?: string;
  cardClassName?: string;
  chartData: StatOverlayPoint[];
  chartStroke: string;
  chartStrokeOpacity?: number;
  chartFillOpacity?: number;
  chartHeight?: number;
}

/** Kartu ringkasan KPI seragam di seluruh halaman dasbor dengan overlay area chart di latar. */
export default function StatKpiCard({
  label,
  value,
  desc,
  trend,
  loading = false,
  valueClassName = "text-base-content",
  cardClassName = "border-base-content/12 bg-base-200 p-5",
  chartData,
  chartStroke,
  chartStrokeOpacity = 0.65,
  chartFillOpacity = 0.22,
  chartHeight = 84,
}: StatKpiCardProps) {
  const trendTone =
    trend && trend.value > 0
      ? "text-success"
      : trend && trend.value < 0
        ? "text-error"
        : "text-base-content/45";

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border ${cardClassName}`.trim()}
    >
      <StatCardOverlayChart
        data={chartData}
        strokeColor={chartStroke}
        strokeOpacity={chartStrokeOpacity}
        fillTopOpacity={chartFillOpacity}
        height={chartHeight}
      />
      <div className="relative z-10">
        {loading ? (
          <>
            <div className="flex h-4 items-center gap-2">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: chartStroke }}
                aria-hidden="true"
              />
              <span className="skeleton h-3 w-20 rounded" />
            </div>
            <div className="mt-3">
              <span className="skeleton block h-[30px] w-28 rounded-md" />
            </div>
            <div className="mt-2 flex h-4 items-center">
              <span className="skeleton h-3 w-40 rounded" />
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: chartStroke }}
                aria-hidden="true"
              />
              <p className="text-xs font-medium text-base-content/55">
                {label}
              </p>
            </div>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.p
                  key={value}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className={`font-mono text-3xl font-medium leading-none tracking-tight tabular-nums ${valueClassName}`}
                >
                  {value}
                </motion.p>
              </AnimatePresence>
              {trend && (
                <span
                  className={`inline-flex items-baseline gap-1 text-[11px] font-medium whitespace-nowrap tabular-nums ${trendTone}`}
                  aria-label={`${trend.value > 0 ? "Naik" : trend.value < 0 ? "Turun" : "Stabil"} ${Math.abs(trend.value)} persen${trend.label ? ` ${trend.label}` : ""}`}
                >
                  <span aria-hidden="true">
                    {trend.value > 0 ? "↑" : trend.value < 0 ? "↓" : "→"}
                  </span>
                  <span>{Math.abs(trend.value)}%</span>
                  {trend.label && (
                    <span className="font-normal text-base-content/40">
                      {trend.label}
                    </span>
                  )}
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-base-content/55 tabular-nums">
              {desc}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
