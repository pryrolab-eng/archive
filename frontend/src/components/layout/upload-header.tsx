"use client";

import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface UploadHeaderProps {
  title: string;
}

export function UploadHeader({ title }: UploadHeaderProps) {
  const router = useRouter();

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-zinc-200 bg-white px-6">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.back()}
          className="h-8 w-8 rounded border border-transparent hover:border-zinc-200 hover:bg-zinc-50"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </Button>
        <h1 className="text-lg font-medium text-zinc-900">{title}</h1>
      </div>
    </header>
  );
}
