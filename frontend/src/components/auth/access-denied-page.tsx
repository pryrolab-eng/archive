"use client";

import Link from "next/link";
import { Lock } from "lucide-react";

export function AccessDeniedPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50">
      <div className="flex flex-col items-center gap-4 text-center">
        <Lock className="text-zinc-400" size={48} />
        <h1 className="text-2xl font-semibold text-zinc-900">Access Denied</h1>
        <p className="text-sm text-zinc-500">
          You don&apos;t have permission to access this page.
        </p>
        <Link
          href="/dashboard"
          className="mt-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-[#0070d9] transition-colors"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
