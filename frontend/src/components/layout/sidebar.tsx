"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
  BadgeCheck,
  ChevronRight,
  FileText,
  Inbox,
  LayoutDashboard,
  Settings,
  Tags,
  Upload,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

import { useAuth } from "@/components/auth/auth-provider";
import { NAV_PERMISSION_MAP } from "@/lib/permission-config";
import { UserAvatar } from "../users/user-avatar";

type SidebarProps = {
  className?: string;
  onNavigate?: () => void;
};

export function Sidebar({ className, onNavigate }: SidebarProps) {
  const pathname = usePathname();
  const { user, hasPermission } = useAuth();
  
  const links = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/documents", label: "Documents", icon: FileText },
    { href: "/uploads", label: "Uploads", icon: Upload },
    { href: "/categories", label: "Categories", icon: Tags },
    { href: "/workflows", label: "Workflows", icon: Inbox },
    { href: "/users", label: "Users", icon: Users },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  const visibleLinks = links.filter((link) => {
    const required = NAV_PERMISSION_MAP[link.href];
    return required === undefined || hasPermission(required);
  });

  const getMatchScore = (href: string) => {
    if (pathname === href) return href.length + 1000;
    if (pathname.startsWith(`${href}/`)) return href.length;
    return -1;
  };
  const activeIndex = visibleLinks.reduce((bestIndex, link, index) => {
    const currentScore = getMatchScore(link.href);
    const bestScore = bestIndex >= 0 ? getMatchScore(visibleLinks[bestIndex].href) : -1;
    return currentScore > bestScore ? index : bestIndex;
  }, -1);

  const userInitials = user?.name
    ? user.name.split(" ").map(n => n[0]).join("").toUpperCase()
    : user?.email[0].toUpperCase() || "??";

  return (
    <aside
      className={cn(
        "flex h-full min-h-0 w-[190px] shrink-0 flex-col border-r border-zinc-200 bg-white",
        className,
      )}
    >
      <div className="border-b border-zinc-100 px-6 py-5">
        <div className="flex items-center gap-3">
          <p className="text-lg font-semibold tracking-tight text-zinc-900">UbumweArchive</p>
        </div>
      </div>
      <nav className="relative flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 py-4">
        {visibleLinks.map((link) => {
          const active = activeIndex >= 0 && visibleLinks[activeIndex].href === link.href;
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={onNavigate}
              className={cn(
                "group relative flex h-10 items-center gap-3 rounded pl-4 pr-3 text-sm font-medium tracking-tight transition-colors duration-200",
                active
                  ? "bg-primary/10 text-primary"
                  : "text-zinc-400 hover:bg-zinc-50 hover:text-primary",
              )}
            >
              {active && (
                <motion.span
                  layoutId="indicator"
                  className="absolute left-0 h-5 w-[3px] rounded-r-full bg-primary"
                  transition={{
                    type: "spring",
                    stiffness: 300,
                    damping: 30,
                  }}
                />
              )}
              <Icon className="h-5 w-5 shrink-0" strokeWidth={2} />
              {link.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-zinc-200 px-2 py-3">
        <Link
          href="/settings"
          className="flex items-center gap-3 rounded px-2 py-2 transition-colors hover:bg-zinc-50"
          aria-label={`Account: ${user?.name || user?.email}`}
        >
          {user && <UserAvatar user={user} size="lg" className="border-none" />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-zinc-950">{user?.name || "User"}</p>
            <p className="truncate text-xs font-normal text-zinc-500">{user?.email}</p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" strokeWidth={2} aria-hidden />
        </Link>
      </div>
    </aside>
  );
}
