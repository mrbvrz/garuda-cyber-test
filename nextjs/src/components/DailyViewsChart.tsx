"use client";

import { AnalyticsUpIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { motion } from "framer-motion";
import { useId, useMemo, useState, useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { StatOverlayPoint } from "@/components/StatCardOverlayChart";
import StatKpiCard, { toOverlaySeries } from "@/components/StatKpiCard";
import type { DailyViewPoint } from "@/lib/types";

export interface DailyViewsOverviewStat {
  label: string;
  value: string;
  desc: string;
  accent?: boolean;
  chartData?: StatOverlayPoint[];
  chartStroke?: string;
  chartStrokeOpacity?: number;
  chartFillOpacity?: number;
}

interface DailyViewsChartProps {
  data: DailyViewPoint[];
  title?: string;
  subtitle?: string;
  showSeriesToggle?: boolean;
  isLoading?: boolean;
  className?: string;
  overviewStats?: DailyViewsOverviewStat[];
}

interface DailyViewsDatum extends DailyViewPoint {
  activeViews: number;
  myViewsValue: number;
}

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

function DailyViewsTooltip({
  active,
  payload,
  showSeriesToggle,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: DailyViewsDatum }>;
  showSeriesToggle: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="rounded-xl border border-base-content/15 bg-base-200 px-3.5 py-2.5 text-xs text-base-content shadow-lg">
      <p className="font-mono font-medium text-base-content">
        {item.label}{" "}
        <span className="font-normal text-base-content/55">({item.date})</span>
      </p>
      <div className="mt-1.5 space-y-1 font-mono tabular-nums">
        <p className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 font-sans text-base-content/70">
            <span
              className="h-2 w-2 rounded-full bg-primary"
              aria-hidden="true"
            />
            <span>Semua pembaca</span>
          </span>
          <span className="font-semibold text-primary">
            {item.views.toLocaleString("id-ID")} kali
          </span>
        </p>
        {showSeriesToggle && typeof item.my_views === "number" && (
          <p className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 font-sans text-base-content/70">
              <span
                className="h-2 w-2 rounded-full bg-secondary"
                aria-hidden="true"
              />
              <span>Artikel Anda</span>
            </span>
            <span className="font-semibold text-base-content">
              {item.my_views.toLocaleString("id-ID")} kali
            </span>
          </p>
        )}
      </div>
    </div>
  );
}

export default function DailyViewsChart({
  data,
  title = "Grafik dibaca per hari",
  subtitle = "Aktivitas pembacaan artikel berdasarkan catatan harian",
  showSeriesToggle = false,
  isLoading = false,
  className = "",
  overviewStats,
}: DailyViewsChartProps) {
  const rawGradientId = useId().replace(/:/g, "");
  const primaryGradientId = `${rawGradientId}-primary`;
  const secondaryGradientId = `${rawGradientId}-secondary`;

  const [rangeDays, setRangeDays] = useState<7 | 14>(14);
  const [series, setSeries] = useState<"all" | "mine">("all");
  const isClient = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot,
  );

  const visibleData = useMemo(() => {
    if (!data || data.length === 0) return [];
    return data.slice(-rangeDays);
  }, [data, rangeDays]);

  const values = useMemo(
    () =>
      visibleData.map((point) =>
        series === "mine" ? (point.my_views ?? 0) : point.views,
      ),
    [visibleData, series],
  );

  const totalViews = useMemo(
    () => values.reduce((sum, val) => sum + val, 0),
    [values],
  );

  const averagePerDay = useMemo(() => {
    if (visibleData.length === 0) return 0;
    return totalViews / visibleData.length;
  }, [totalViews, visibleData.length]);

  const peakIndex = useMemo(() => {
    if (values.length === 0) return -1;
    let bestIdx = values.length - 1;
    let bestVal = -1;
    values.forEach((val, idx) => {
      if (val >= bestVal) {
        bestVal = val;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, [values]);

  const maxVal = useMemo(() => Math.max(0, ...values), [values]);
  const yMax = useMemo(() => {
    if (maxVal <= 4) return 4;
    return Math.ceil((maxVal * 1.15) / 2) * 2;
  }, [maxVal]);

  const chartData = useMemo<DailyViewsDatum[]>(
    () =>
      visibleData.map((point, idx) => ({
        ...point,
        activeViews: values[idx] ?? 0,
        myViewsValue: point.my_views ?? 0,
      })),
    [visibleData, values],
  );

  const peakPoint = peakIndex >= 0 ? visibleData[peakIndex] : null;
  const peakValue = peakIndex >= 0 ? values[peakIndex] : 0;
  const hasOverviewStats = Boolean(overviewStats && overviewStats.length > 0);
  const showComparisonSeries =
    showSeriesToggle &&
    series === "all" &&
    visibleData.some((point) => typeof point.my_views === "number");

  return (
    <section
      aria-label={title}
      className={`card rounded-2xl border border-base-content/12 bg-base-200 p-5 sm:p-6 ${className}`.trim()}
    >
      {/* Header + Controls */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <HugeiconsIcon
              icon={AnalyticsUpIcon}
              size={18}
              strokeWidth={1.6}
              className="text-primary"
              aria-hidden="true"
            />
            <h2 className="font-sans text-lg font-medium tracking-tight text-base-content">
              {title}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-base-content/60">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showSeriesToggle && (
            <div
              role="group"
              aria-label="Sumber data pembaca"
              className="inline-flex h-8 items-center rounded-xl border border-base-content/12 bg-base-300 p-0.5"
            >
              <button
                type="button"
                aria-pressed={series === "all"}
                onClick={() => setSeries("all")}
                className="relative h-full rounded-[9px] px-2.5 text-xs"
              >
                {series === "all" && (
                  <motion.span
                    layoutId="daily-views-series-pill"
                    className="absolute inset-0 rounded-[9px] bg-base-200 shadow-xs"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span
                  className={`relative z-10 transition-colors duration-150 ${
                    series === "all"
                      ? "font-medium text-base-content"
                      : "text-base-content/65 hover:text-base-content"
                  }`}
                >
                  Semua Pembaca
                </span>
              </button>
              <button
                type="button"
                aria-pressed={series === "mine"}
                onClick={() => setSeries("mine")}
                className="relative h-full rounded-[9px] px-2.5 text-xs"
              >
                {series === "mine" && (
                  <motion.span
                    layoutId="daily-views-series-pill"
                    className="absolute inset-0 rounded-[9px] bg-base-200 shadow-xs"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span
                  className={`relative z-10 transition-colors duration-150 ${
                    series === "mine"
                      ? "font-medium text-base-content"
                      : "text-base-content/65 hover:text-base-content"
                  }`}
                >
                  Artikel Saya
                </span>
              </button>
            </div>
          )}

          <div
            role="group"
            aria-label="Rentang hari grafik"
            className="inline-flex h-8 items-center rounded-xl border border-base-content/12 bg-base-300 p-0.5"
          >
            <button
              type="button"
              aria-pressed={rangeDays === 7}
              onClick={() => setRangeDays(7)}
              className="relative h-full rounded-[9px] px-2.5 text-xs"
            >
              {rangeDays === 7 && (
                <motion.span
                  layoutId="daily-views-range-pill"
                  className="absolute inset-0 rounded-[9px] bg-base-200 shadow-xs"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span
                className={`relative z-10 transition-colors duration-150 ${
                  rangeDays === 7
                    ? "font-medium text-base-content"
                    : "text-base-content/65 hover:text-base-content"
                }`}
              >
                7 Hari
              </span>
            </button>
            <button
              type="button"
              aria-pressed={rangeDays === 14}
              onClick={() => setRangeDays(14)}
              className="relative h-full rounded-[9px] px-2.5 text-xs"
            >
              {rangeDays === 14 && (
                <motion.span
                  layoutId="daily-views-range-pill"
                  className="absolute inset-0 rounded-[9px] bg-base-200 shadow-xs"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                />
              )}
              <span
                className={`relative z-10 transition-colors duration-150 ${
                  rangeDays === 14
                    ? "font-medium text-base-content"
                    : "text-base-content/65 hover:text-base-content"
                }`}
              >
                14 Hari
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Consolidated Dashboard KPI Strip (Single Unified Location) */}
      {hasOverviewStats && overviewStats && (
        <div
          aria-label="Ringkasan statistik redaksi"
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {overviewStats.map((stat) => (
            <StatKpiCard
              key={stat.label}
              label={stat.label}
              value={stat.value}
              desc={stat.desc}
              valueClassName={
                stat.accent ? "text-primary" : "text-base-content"
              }
              cardClassName="border-base-content/10 bg-base-100/90 p-4"
              chartHeight={76}
              chartData={
                stat.chartData ?? toOverlaySeries([26, 44, 38, 60, 52, 74, 82])
              }
              chartStroke={
                stat.chartStroke ??
                (stat.accent
                  ? "var(--color-primary)"
                  : "var(--color-base-content)")
              }
              chartStrokeOpacity={
                stat.chartStrokeOpacity ?? (stat.accent ? 0.68 : 0.34)
              }
              chartFillOpacity={
                stat.chartFillOpacity ?? (stat.accent ? 0.24 : 0.14)
              }
            />
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="mt-5 space-y-5">
          <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
            <div className="space-y-1.5">
              <div className="skeleton h-6 w-20 rounded" />
              <div className="skeleton h-2.5 w-28 rounded" />
            </div>
            <div className="space-y-1.5">
              <div className="skeleton h-4 w-14 rounded" />
              <div className="skeleton h-2.5 w-24 rounded" />
            </div>
            <div className="space-y-1.5">
              <div className="skeleton h-4 w-14 rounded" />
              <div className="skeleton h-2.5 w-24 rounded" />
            </div>
          </div>
          <div className="skeleton h-72 w-full rounded-xl" />
        </div>
      ) : visibleData.length === 0 ? (
        <div className="mt-5 rounded-xl border border-base-content/10 bg-base-100 px-4 py-10 text-center">
          <p className="text-sm text-base-content/70">
            Data pembacaan harian belum tersedia untuk ditampilkan.
          </p>
        </div>
      ) : (
        <div className="mt-5">
          {/* Pure AreaChart Canvas */}
          <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
              <div>
                <p className="font-mono text-2xl font-semibold leading-none text-base-content tabular-nums">
                  {totalViews.toLocaleString("id-ID")}
                </p>
                <p className="mt-1.5 text-[11px] text-base-content/50">
                  total dibaca · {visibleData.length} hari
                </p>
              </div>
              <div>
                <p className="font-mono text-sm font-medium leading-none text-base-content/80 tabular-nums">
                  {averagePerDay.toLocaleString("id-ID", {
                    maximumFractionDigits: 1,
                  })}
                </p>
                <p className="mt-1.5 text-[11px] text-base-content/50">
                  rata-rata per hari
                </p>
              </div>
              {peakPoint && peakValue > 0 && (
                <div>
                  <p className="font-mono text-sm font-medium leading-none text-primary tabular-nums">
                    {peakValue.toLocaleString("id-ID")}
                  </p>
                  <p className="mt-1.5 text-[11px] text-base-content/50">
                    puncak · {peakPoint.label}
                  </p>
                </div>
              )}
            </div>

            {showComparisonSeries && (
              <div className="flex items-center gap-3 text-[11px] text-base-content/60">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full bg-primary"
                    aria-hidden="true"
                  />
                  <span>Semua pembaca</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2 w-2 rounded-full bg-secondary"
                    aria-hidden="true"
                  />
                  <span>Artikel Anda</span>
                </span>
              </div>
            )}
          </div>

          <div className="h-72 w-full">
            {isClient ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 14, right: 12, left: -14, bottom: 2 }}
                >
                  <defs>
                    <linearGradient
                      id={primaryGradientId}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--color-primary)"
                        stopOpacity={0.3}
                      />
                      <stop
                        offset="65%"
                        stopColor="var(--color-primary)"
                        stopOpacity={0.08}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--color-primary)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                    <linearGradient
                      id={secondaryGradientId}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--color-secondary)"
                        stopOpacity={0.16}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--color-secondary)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="color-mix(in oklab, var(--color-base-content) 8%, transparent)"
                  />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                    tickMargin={8}
                    tick={{
                      fontSize: 11,
                      fill: "color-mix(in oklab, var(--color-base-content) 55%, transparent)",
                      fontFamily: "var(--font-mono)",
                    }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    width={40}
                    domain={[0, yMax]}
                    tick={{
                      fontSize: 11,
                      fill: "color-mix(in oklab, var(--color-base-content) 50%, transparent)",
                      fontFamily: "var(--font-mono)",
                    }}
                  />
                  <Tooltip
                    cursor={{
                      stroke:
                        "color-mix(in oklab, var(--color-primary) 40%, transparent)",
                      strokeWidth: 1.5,
                      strokeDasharray: "4 4",
                    }}
                    content={
                      <DailyViewsTooltip showSeriesToggle={showSeriesToggle} />
                    }
                  />
                  {showComparisonSeries && (
                    <Area
                      key={`compare-${series}-${rangeDays}`}
                      type="monotone"
                      dataKey="myViewsValue"
                      name="Artikel Anda"
                      isAnimationActive
                      animationDuration={500}
                      animationEasing="ease-out"
                      stroke="var(--color-secondary)"
                      strokeWidth={1.5}
                      strokeDasharray="4 3"
                      fill={`url(#${secondaryGradientId})`}
                      dot={false}
                      activeDot={{
                        r: 4,
                        fill: "var(--color-secondary)",
                        stroke: "var(--color-base-100)",
                        strokeWidth: 2,
                      }}
                    />
                  )}
                  <Area
                    key={`active-${series}-${rangeDays}`}
                    type="monotone"
                    dataKey="activeViews"
                    name="Dibaca"
                    isAnimationActive
                    animationDuration={500}
                    animationEasing="ease-out"
                    stroke="var(--color-primary)"
                    strokeWidth={2.5}
                    fill={`url(#${primaryGradientId})`}
                    dot={false}
                    activeDot={{
                      r: 5,
                      fill: "var(--color-primary)",
                      stroke: "var(--color-base-100)",
                      strokeWidth: 2.5,
                    }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="skeleton h-full w-full rounded-xl" />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
