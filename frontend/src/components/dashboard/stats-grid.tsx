import { Card } from "@/components/ui/card";
import { ArrowDown, ArrowUp, ArrowUpRight, FolderOpen, FileText, Clock, Users } from "lucide-react";
import type { StatItem } from "@/components/dashboard/types";

const iconMap: Record<string, React.ElementType> = {
  "Total Categories": FolderOpen,
  "Total Files": FileText,
  "Pending Approvals": Clock,
  "Active Users": Users,
};

interface StatsGridProps {
  items: StatItem[];
  isLoading?: boolean;
}

const colsMap: Record<number, string> = {
  1: "lg:grid-cols-1",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
};

export function StatsGrid({ items, isLoading }: StatsGridProps) {
  const colClass = colsMap[items.length] ?? "lg:grid-cols-4";

  if (isLoading) {
    return (
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="overflow-hidden rounded p-0 animate-pulse">
            <div className="space-y-3 p-3">
              <div className="h-10 w-10 rounded bg-zinc-100" />
              <div>
                <div className="h-3 w-20 bg-zinc-100 rounded" />
                <div className="h-7 w-12 bg-zinc-100 rounded mt-2" />
              </div>
            </div>
            <div className="h-8 border-t border-zinc-100 bg-zinc-50" />
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className={`grid gap-3 md:grid-cols-2 ${colClass}`}>
      {items.map((item) => {
        const IconComp = iconMap[item.label] || FolderOpen;
        return (
          <Card key={item.label} className="overflow-hidden rounded p-0">
            <div className="space-y-3 p-3">
              <div className="flex items-start justify-between">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded border border-zinc-100 text-zinc-600">
                  <IconComp className="h-5 w-5" strokeWidth={2.1} />
                </span>
                <span className="mt-auto inline-flex h-7 w-7 items-center justify-center rounded border border-zinc-200 text-zinc-500">
                  <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
                </span>
              </div>

              <div>
                <p className="text-xs text-zinc-500">{item.label}</p>
                <p className="mt-0.5 text-3xl font-semibold leading-none text-zinc-900">{item.value}</p>
              </div>
            </div>

            <div className="flex items-center border-t border-zinc-100 text-xs">
              <div
                className={`flex w-1/2 items-center gap-1.5 px-3 py-2 font-medium ${
                  item.trendType === "positive" ? "text-emerald-500" : "text-rose-500"
                }`}
              >
                {item.trendType === "positive" ? (
                  <ArrowUp className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDown className="h-3.5 w-3.5" />
                )}
                <span>{item.trend}</span>
              </div>
              <div className="w-1/2 border-l border-zinc-100 px-3 py-2 text-zinc-500">
                from last period
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
