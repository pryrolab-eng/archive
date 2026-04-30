"use client";

import { useState } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Navbar } from "@/components/layout/navbar";
import { DocumentUploadNotifier } from "@/components/layout/document-upload-notifier";
import { StorageSetupGuard } from "@/components/layout/storage-setup-guard";
import { Sheet, SheetContent } from "@/components/ui/sheet";

export default function AppShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  return (
    <StorageSetupGuard>
      <div className="flex h-dvh max-h-dvh min-h-0 w-full flex-col overflow-hidden md:flex-row">
        <Sidebar className="hidden md:flex" />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <Navbar onMenuClick={() => setIsMobileSidebarOpen(true)} />
          <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-zinc-50 p-4 sm:p-6">
            {children}
          </main>
        </div>
        <Sheet open={isMobileSidebarOpen} onOpenChange={setIsMobileSidebarOpen}>
          <SheetContent className="left-0 right-auto w-[200px] max-w-[85vw] border-l-0 border-r p-0 data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left md:hidden">
            <Sidebar
              className="h-full w-full border-r-0"
              onNavigate={() => setIsMobileSidebarOpen(false)}
            />
          </SheetContent>
        </Sheet>
        <DocumentUploadNotifier />
      </div>
    </StorageSetupGuard>
  );
}
