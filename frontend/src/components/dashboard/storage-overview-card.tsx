"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Database } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { StorageProviderSummary } from "@/lib/types";

export interface StorageStat {
  name: string;
  used: number;
  limit: number | null;
  color: string;
}

interface StorageOverviewCardProps {
  stats: StorageStat[];
  providers?: StorageProviderSummary[];
  isLoading?: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i > 1 ? 1 : 0)} ${units[i]}`;
}

type PieDatum = {
  name: string;
  value: number;
  color: string;
};

function isPieDatum(value: unknown): value is PieDatum {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.name === "string" && typeof v.value === "number" && typeof v.color === "string";
}

export function StorageOverviewCard({
  stats = [],
  providers = [],
  isLoading = false,
}: StorageOverviewCardProps) {
  const [selectedProviderName, setSelectedProviderName] = useState<string | null>(null);
  const chartWrapRef = useRef<HTMLDivElement | null>(null);
  const [chartHasSize, setChartHasSize] = useState(false);

  useEffect(() => {
    const node = chartWrapRef.current;
    if (!node) return;

    const updateSize = () => {
      const rect = node.getBoundingClientRect();
      setChartHasSize(rect.width > 0 && rect.height > 0);
    };

    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const providerByName = useMemo(() => {
    const map = new Map<string, StorageProviderSummary>();
    for (const p of providers) map.set(p.provider, p);
    return map;
  }, [providers]);

  const totalUsed = stats.reduce((acc, s) => acc + s.used, 0);
  const totalLimit = stats.reduce((acc, s) => acc + (s.limit ?? 0), 0);

  const selectedStat = selectedProviderName 
    ? stats.find(s => s.name === selectedProviderName) 
    : null;

  const chartData = selectedStat
    ? [
        { name: "Used", value: selectedStat.used, color: selectedStat.color },
        {
          name: "Free",
          value: Math.max(0, (selectedStat.limit ?? selectedStat.used) - selectedStat.used),
          color: "#f4f4f5",
        },
      ]
    : totalUsed > 0
      ? stats
          .filter((s) => s.used > 0)
          .map((s) => ({
            name: s.name,
            value: s.used,
            color: s.color,
          }))
      : (() => {
          // No uploads yet — still show a meaningful ring when we know a quota/capacity.
          const withLimits = stats.filter((s) => typeof s.limit === "number" && s.limit > 0);
          if (withLimits.length === 1) {
            const s = withLimits[0]!;
            return [
              { name: "Used", value: s.used, color: s.color },
              {
                name: "Free",
                value: Math.max(0, (s.limit as number) - s.used),
                color: "#f4f4f5",
              },
            ];
          }

          if (withLimits.length > 1) {
            return withLimits.map((s) => ({
              name: s.name,
              value: s.limit as number,
              color: s.color,
            }));
          }

          return [];
        })();

  const displayUsed = selectedStat ? selectedStat.used : totalUsed;
  const displayLimit = selectedStat ? selectedStat.limit : totalLimit;
  const hasLimit = typeof displayLimit === "number" && displayLimit > 0;
  const usedPercent = hasLimit ? (displayUsed / (displayLimit as number)) * 100 : 0;

  const isEmpty =
    stats.length === 0 ||
    (!selectedStat && totalUsed === 0 && chartData.length === 0);

  const providerTitle = (providerName: string) => {
    const meta = providerByName.get(providerName);
    if (!meta) return undefined;

    const bits = [
      meta.active ? "Active provider" : "Inactive provider",
      meta.configured ? "Configured" : "Not configured",
      `Source: ${meta.source}`,
    ];

    if (meta.message) bits.push(meta.message);
    return bits.join(" · ");
  };

  return (
    <Card className="space-y-5 overflow-hidden px-4 py-4.5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
            {selectedStat ? `${selectedStat.name} Storage` : "Total Storage"}
          </p>
          {isLoading ? (
            <div className="mt-1 h-9 w-24 animate-pulse rounded bg-zinc-100" />
          ) : (
            <p className="mt-0.5 text-3xl font-bold tracking-tight text-zinc-900">
              {hasLimit ? formatBytes(displayLimit as number) : "—"}
            </p>
          )}
          {!isLoading && !hasLimit && (
            <p className="mt-1 text-[11px] text-zinc-500">
              {totalUsed === 0 ? (
                <>
                  No documents stored yet.{" "}
                  <span className="font-semibold text-zinc-700">Provider capacity</span> is not available for this provider in the dashboard.
                </>
              ) : (
                <>
                  Showing <span className="font-semibold text-zinc-700">used by app</span> (provider capacity unavailable)
                </>
              )}
            </p>
          )}
        </div>
        {selectedStat && (
          <button 
            onClick={() => setSelectedProviderName(null)}
            className="rounded-full bg-zinc-100 px-2.5 py-1 text-[10px] font-semibold text-zinc-600 transition-colors hover:bg-zinc-200"
          >
            ← Back
          </button>
        )}
      </div>

      <div className="border-t border-dashed border-zinc-200" />

      <div className="relative flex justify-center py-2 min-h-[166px]">
        {isEmpty && !isLoading ? (
          <div className="flex flex-col items-center justify-center py-4">
            <Database className="h-10 w-10 text-zinc-100 mb-4" strokeWidth={1} />
            <p className="text-sm font-medium text-zinc-400">Storage is empty</p>
            <p className="text-[11px] text-zinc-300">No data stored yet</p>
          </div>
        ) : (
          <div
            ref={chartWrapRef}
            className="h-[150px] min-w-[100px] w-full max-w-[220px] [&_.recharts-surface]:outline-none [&_.recharts-surface]:focus-visible:outline-none"
          >
            {chartHasSize ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={100} minHeight={150} debounce={50}>
                <PieChart>
                  <Pie
                    data={chartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    stroke="none"
                    strokeWidth={0}
                    startAngle={90}
                    endAngle={-270}
                    onClick={(data) => {
                      if (selectedStat) return;
                      if (!isPieDatum(data)) return;

                      // In the "0 uploads" capacity ring, segments are "Used"/"Free" — don't treat those as providers.
                      if (data.name === "Used" || data.name === "Free") return;

                      setSelectedProviderName(data.name);
                    }}
                    className="cursor-pointer"
                  >
                    {chartData.map((entry, index) => (
                      <Cell 
                        key={`cell-${index}`} 
                        fill={entry.color} 
                        stroke="none"
                        className="transition-opacity hover:opacity-80"
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    cursor={false}
                    allowEscapeViewBox={{ x: true, y: true }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const entry = payload[0];
                      if (!entry) return null;

                      const datum = entry.payload as unknown;
                      if (!isPieDatum(datum)) return null;

                      return (
                        <div className="flex items-center gap-2 border border-zinc-100 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 shadow-xl">
                          <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: datum.color }}
                          />
                          <span>
                            {datum.name}: {formatBytes(datum.value)}
                          </span>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : null}
          </div>
        )}
        {!isLoading && !isEmpty && hasLimit && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pt-2 pointer-events-none">
            <span className="text-xl font-bold text-zinc-900">{usedPercent.toFixed(0)}%</span>
            <span className="text-[10px] text-zinc-500 uppercase font-semibold tracking-tighter">used</span>
          </div>
        )}
      </div>

      <div className="border-t border-dashed border-zinc-200" />

      <div className="space-y-4">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
          {hasLimit ? (
            <div
              className="h-full transition-all duration-700 ease-out"
              style={{ 
                width: `${usedPercent}%`,
                backgroundColor: selectedStat?.color || "#8B5CF6"
              }}
            />
          ) : (
            <div className="h-full w-0" />
          )}
        </div>

        {!selectedStat ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {stats.map((s) => (
              <button
                key={s.name}
                onClick={() => setSelectedProviderName(s.name)}
                title={providerTitle(s.name)}
                className="flex items-center gap-2 text-[11px] hover:opacity-80 transition-opacity"
              >
                <div className="size-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="truncate text-zinc-600">{s.name}</span>
                <span className="ml-auto font-bold text-zinc-900">{((s.used / (totalUsed || 1)) * 100).toFixed(0)}%</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center justify-between text-[11px] font-medium">
            <div className="flex items-center gap-1.5">
              <span className="text-zinc-500 uppercase tracking-wide">Used:</span>
              <span className="text-zinc-900 font-bold">{formatBytes(displayUsed)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-zinc-500 uppercase tracking-wide">Capacity:</span>
              <span className="text-zinc-900 font-bold">
                {hasLimit ? formatBytes(displayLimit as number) : "—"}
              </span>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
