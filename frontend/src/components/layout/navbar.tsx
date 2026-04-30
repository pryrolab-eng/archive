"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronRight, Clock3, Languages, LogOut, Menu, SunMedium } from "lucide-react";
import { GlobalSearch } from "@/components/layout/global-search";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

function formatCurrentTime() {
  const now = new Date();
  const hours = now.getHours();
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

import { useAuth } from "@/components/auth/auth-provider";
import { NotificationBell } from "@/components/notifications/notification-bell";

type NavbarProps = {
  onMenuClick?: () => void;
};

export function Navbar({ onMenuClick }: NavbarProps) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const [currentTime, setCurrentTime] = useState(formatCurrentTime);

  const breadcrumbs = useMemo(() => {
    const paths = ["Dashboard"];
    if (!pathname || pathname === "/" || pathname === "/dashboard") {
      return paths;
    }

    const segments = pathname.split("/").filter(Boolean);
    
    // We already have 'Dashboard' as the root crumb, avoid repeating it if the path includes it
    if (segments[0] === "dashboard") {
      segments.shift();
    }

    segments.forEach((segment) => {
      paths.push(
        segment
          .split("-")
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
          .join(" ")
      );
    });

    return paths;
  }, [pathname]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentTime(formatCurrentTime());
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  return (
    <TooltipProvider>
      <header className="relative flex shrink-0 flex-wrap items-center justify-between gap-2 bg-white px-3 py-3 sm:gap-3 sm:px-6 sm:py-4">
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-3 right-3 h-px bg-zinc-200 sm:left-6 sm:right-6"
        />
        
        {/* Breadcrumb Navigation */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onMenuClick}
            className="inline-flex h-10 w-10 items-center justify-center rounded border border-zinc-200 bg-zinc-50 text-zinc-700 md:hidden"
            aria-label="Open sidebar menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center">
          <ol className="flex items-center gap-1.5 text-sm font-medium sm:gap-2">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <li key={idx} className="flex items-center gap-1.5 sm:gap-2">
                  <span
                    className={
                      isLast
                        ? "text-lg font-semibold text-zinc-900 sm:text-2xl"
                        : "text-zinc-500 transition-colors hover:text-zinc-900"
                    }
                  >
                    {crumb}
                  </span>
                  {!isLast && (
                    <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
                  )}
                </li>
              );
            })}
          </ol>
          </nav>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto sm:flex-wrap sm:justify-end">
          <GlobalSearch className="h-10 w-auto min-w-0 flex-1 sm:w-[300px] sm:flex-none" />

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="hidden h-10 w-10 items-center justify-center rounded border border-zinc-200 bg-zinc-50 text-zinc-600 sm:inline-flex"
                aria-label="Current time"
              >
                <Clock3 className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{currentTime}</p>
            </TooltipContent>
          </Tooltip>


          <NotificationBell />

          <button
            type="button"
            onClick={logout}
            className="inline-flex h-10 w-10 items-center justify-center gap-2 rounded border border-zinc-200 bg-zinc-50 px-0 text-sm text-zinc-700 transition-colors hover:border-red-200 hover:bg-[#e8000c] hover:text-white sm:w-auto sm:px-3"
            aria-label="Logout"
          >
            <LogOut className="h-4 w-4" strokeWidth={2.5} />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>
    </TooltipProvider>
  );
}
