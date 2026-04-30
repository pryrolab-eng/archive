"use client";

import { useMemo, useState, useEffect } from "react";
import { FileText, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";

import { Card } from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from "@/components/ui/chart";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

type RangeKey = "7d" | "30d" | "12m";

interface RangeOption {
  key: RangeKey;
  label: string;
  shortLabel: string;
}

interface ChartDataPoint {
  label: string;
  uploads: number;
  downloads: number; // Placeholder for now as backend doesn't track downloads yet
}

export interface FileActivityCardProps {
  summaryData: { date: string; count: number }[];
  isLoading?: boolean;
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const UPLOAD_COLOR = "#0084ff";
const DOWNLOAD_COLOR = "#4ADE80";

const chartConfig = {
  uploads: { label: "Uploads", color: UPLOAD_COLOR },
  downloads: { label: "Downloads", color: DOWNLOAD_COLOR },
} satisfies ChartConfig;

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export function FileActivityCard({ summaryData, isLoading }: FileActivityCardProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const chartData = useMemo(() => {
    // Convert backend {date, count} to ChartDataPoint with DAY label
    return summaryData.map(item => {
      const date = new Date(item.date);
      return {
        label: DAY_NAMES[date.getDay()],
        uploads: item.count,
        downloads: 0, // Placeholder
      };
    });
  }, [summaryData]);

  // Summary stats for the data provided
  const summary = useMemo(() => {
    const totalUploads = chartData.reduce((s, d) => s + d.uploads, 0);
    const totalDownloads = 0;

    // Simplified trend calculation based on the 7d data
    const mid = Math.floor(chartData.length / 2);
    const firstHalfCount = chartData.slice(0, mid).reduce((s, d) => s + d.uploads, 0);
    const secondHalfCount = chartData.slice(mid).reduce((s, d) => s + d.uploads, 0);
    const uploadTrend = firstHalfCount === 0 ? 0 : ((secondHalfCount - firstHalfCount) / firstHalfCount) * 100;

    return { totalUploads, totalDownloads, uploadTrend };
  }, [chartData]);

  const yMax = useMemo(() => {
    const max = Math.max(...chartData.map((d) => d.uploads), 1);
    return Math.ceil(max / 5) * 5 + 5;
  }, [chartData]);

  const yTicks = useMemo(() => {
    const step = Math.max(1, Math.ceil(yMax / 4));
    return Array.from({ length: 4 }, (_, i) => (i + 1) * step);
  }, [yMax]);

  return (
    <Card className="rounded border-zinc-200 overflow-hidden flex flex-col h-full p-3">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded border border-zinc-100 text-zinc-600">
            <FileText className="h-4 w-4" strokeWidth={2} />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-zinc-800">File activity</h3>
            <p className="text-[11px] text-zinc-400">Last 7 days (Approved)</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Legend */}
          <div className="hidden sm:flex shrink-0 items-center gap-4 text-xs font-medium text-zinc-600">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded"
                style={{ backgroundColor: UPLOAD_COLOR }}
              />
              Uploads
            </span>
          </div>
        </div>
      </div>

      {/* Summary stats */}
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 mb-1">
        <div className="flex items-center gap-2">
          <div
            className="flex h-8 w-8 items-center justify-center"
            style={{ backgroundColor: `${UPLOAD_COLOR}14` }}
          >
            <ArrowUpRight className="h-3.5 w-3.5" style={{ color: UPLOAD_COLOR }} />
          </div>
          <div>
            <p className="text-lg font-semibold tabular-nums text-zinc-900">{summary.totalUploads}</p>
            <p className="text-[11px] text-zinc-400">Total Uploads</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className={`flex h-8 w-8 items-center justify-center ${
            summary.uploadTrend >= 0 ? "bg-emerald-50" : "bg-rose-50"
          }`}>
            {summary.uploadTrend >= 0 ? (
              <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5 text-rose-500" />
            )}
          </div>
          <div>
            <p className={`text-lg font-semibold tabular-nums ${
              summary.uploadTrend >= 0 ? "text-emerald-600" : "text-rose-600"
            }`}>
              {summary.uploadTrend >= 0 ? "+" : ""}{summary.uploadTrend.toFixed(0)}%
            </p>
            <p className="text-[11px] text-zinc-400">7D Trend</p>
          </div>
        </div>
      </div>

      {/* Chart or Empty State */}
      {!mounted || isLoading ? (
        <div className="mt-3 flex h-[220px] items-center justify-center">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-600" />
        </div>
      ) : summary.totalUploads === 0 ? (
        <div className="mt-3 flex h-[220px] flex-col items-center justify-center border-t border-dashed border-zinc-100 bg-zinc-50/30">
          <FileText className="h-10 w-10 text-zinc-100 mb-4" strokeWidth={1} />
          <p className="text-sm font-medium text-zinc-400">No activity recorded</p>
          <p className="text-[11px] text-zinc-300">Last 7 days (Approved)</p>
        </div>
      ) : (
        <ChartContainer
          config={chartConfig}
          className="mt-2 h-[220px] w-full [&_.recharts-cartesian-axis-tick_text]:fill-zinc-700 [&_.recharts-cartesian-axis-tick_text]:text-[12px] [&_.recharts-cartesian-axis-tick_text]:font-medium"
        >
          <BarChart
            data={chartData}
            margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
            barCategoryGap="25%"
          >
            <CartesianGrid
              strokeDasharray="4 4"
              vertical
              horizontal={false}
              stroke="#e4e4e7"
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              tick={{ fill: "#3f3f46", fontSize: 12, fontWeight: 500 }}
              interval={0}
            />
            <YAxis
              domain={[0, yMax]}
              ticks={yTicks}
              tickLine={false}
              axisLine={false}
              tickMargin={10}
              tick={{ fill: "#3f3f46", fontSize: 12, fontWeight: 500 }}
              width={36}
            />
            <ChartTooltip
              shared
              cursor={{ stroke: "#a1a1aa", strokeWidth: 1, strokeDasharray: "4 4" }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                const uploadVal = payload[0]?.value;
                return (
                  <div className="rounded border border-zinc-100 bg-white px-3 py-2.5 text-xs shadow-md">
                    <p className="font-semibold text-zinc-900">{label}</p>
                    <div className="my-2 h-px bg-zinc-200" />
                    <div className="flex justify-between gap-8">
                      <span className="text-sm text-zinc-600">Uploads</span>
                      <span
                        className="text-sm font-semibold tabular-nums"
                        style={{ color: UPLOAD_COLOR }}
                      >
                        {uploadVal}
                      </span>
                    </div>
                  </div>
                );
              }}
            />
            <Bar
              dataKey="uploads"
              fill="var(--color-uploads)"
              radius={[0, 0, 0, 0]}
              maxBarSize={40}
              animationDuration={400}
            />
          </BarChart>
        </ChartContainer>
      )}
    </Card>
  );
}
