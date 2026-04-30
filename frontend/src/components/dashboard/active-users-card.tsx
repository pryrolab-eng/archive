import Link from "next/link";
import { ArrowUpRight, Users } from "lucide-react";
import type { User } from "@/lib/types";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface ActiveUsersCardProps {
  items: User[];
  isLoading?: boolean;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

const avatarStyles = [
  "bg-violet-100 text-violet-700",
  "bg-sky-100 text-sky-700",
  "bg-amber-100 text-amber-800",
  "bg-emerald-100 text-emerald-800",
];

function formatLastLogin(lastLogin?: string): string {
  if (!lastLogin) return "Never";
  const date = new Date(lastLogin);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return "Online";
  if (diffMins < 60) return `${diffMins} min ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} hr ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export function ActiveUsersCard({ items, isLoading }: ActiveUsersCardProps) {
  if (isLoading) {
    return (
      <Card className="overflow-hidden p-3 xl:col-span-1 xl:min-w-0 animate-pulse">
        <div className="h-5 w-24 bg-zinc-100 rounded mb-3" />
        <div className="border-t border-zinc-100 pt-3 space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3 rounded bg-zinc-50 px-3 py-2.5">
              <div className="h-10 w-10 rounded bg-zinc-100" />
              <div className="flex-1 space-y-1">
                <div className="h-3 w-24 bg-zinc-100 rounded" />
                <div className="h-3 w-16 bg-zinc-50 rounded" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  const activeUsers = items.slice(0, 5);

  return (
    <Card className="overflow-hidden p-3 xl:col-span-1 xl:min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Users className="h-4 w-4 shrink-0 text-zinc-500" strokeWidth={2} />
          <h3 className="text-sm font-medium text-zinc-600">Active Users</h3>
        </div>
        <Link
          href="/users"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border border-zinc-200 bg-white text-zinc-500 transition-colors hover:bg-zinc-50"
          aria-label="View all users"
        >
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2.2} />
        </Link>
      </div>

      <div className="mt-3 border-t border-zinc-100 pt-3">
        {activeUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 border-t border-dashed border-zinc-100 bg-zinc-50/30 -mx-3 -mb-3">
            <Users className="h-10 w-10 text-zinc-100 mb-4" strokeWidth={1} />
            <p className="text-sm font-medium text-zinc-400 text-center">No active users</p>
            <p className="text-[11px] text-zinc-300 text-center">Nobody online in the last 15 mins</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {activeUsers.map((user, index) => (
              <li
                key={user.id}
                className="flex items-center gap-3 rounded bg-blue-100/50 px-3 py-2.5"
              >
                <span
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded text-xs font-semibold",
                    avatarStyles[index % avatarStyles.length],
                  )}
                  aria-hidden
                >
                  {initials(user.name || user.email)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-zinc-950">
                    {user.name || user.email}
                  </p>
                  <p className="mt-0.5 text-xs font-normal text-zinc-500">
                    {user.role ?? "—"} <span className="text-zinc-400">•</span>{" "}
                    {formatLastLogin(user.lastLogin)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
