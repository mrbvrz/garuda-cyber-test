"use client";

import { useId, useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  YAxis,
} from "recharts";

export interface StatOverlayPoint {
  step: number;
  value: number;
}

interface StatCardOverlayChartProps {
  data: StatOverlayPoint[];
  strokeColor: string;
  strokeOpacity?: number;
  fillTopOpacity?: number;
  height?: number;
  className?: string;
}

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

/** Overlay area-chart dekoratif beresolusi SVG di latar kartu statistik KPI. */
export default function StatCardOverlayChart({
  data,
  strokeColor,
  strokeOpacity = 0.65,
  fillTopOpacity = 0.22,
  height = 84,
  className = "",
}: StatCardOverlayChartProps) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot,
  );
  const rawId = useId();
  const gradientId = `stat-overlay-${rawId.replace(/:/g, "")}`;

  if (!isClient || data.length === 0) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      data-stat-overlay-chart="true"
      className={`pointer-events-none absolute right-0 bottom-0 w-[66%] select-none ${className}`.trim()}
      style={{
        height: `${height}px`,
        maskImage:
          "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.35) 30%, rgba(0,0,0,1) 66%)",
        WebkitMaskImage:
          "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.35) 30%, rgba(0,0,0,1) 66%)",
      }}
    >
      <ResponsiveContainer width="100%" height={height} minWidth={0}>
        <AreaChart
          data={data}
          margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={strokeColor}
                stopOpacity={fillTopOpacity}
              />
              <stop
                offset="72%"
                stopColor={strokeColor}
                stopOpacity={fillTopOpacity * 0.25}
              />
              <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={[0, 100]} />
          <Area
            type="natural"
            dataKey="value"
            stroke={strokeColor}
            strokeWidth={2}
            strokeOpacity={strokeOpacity}
            strokeLinecap="round"
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
