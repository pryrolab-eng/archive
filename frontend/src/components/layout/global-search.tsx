"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search, X, FileText, FolderOpen, Users, ArrowRight, Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/auth/auth-provider";
import { useGlobalSearch, SearchResultItem } from "@/hooks/use-global-search";

type SearchTab = "all" | "documents" | "categories" | "users";

export function GlobalSearch({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<SearchTab>("all");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { hasPermission, isAdmin } = useAuth();

  const canViewDocs = isAdmin || hasPermission("DOCUMENT_VIEW");
  const canViewCats = isAdmin || hasPermission("CATEGORY_VIEW");
  const canViewUsers = isAdmin || hasPermission("USER_VIEW");

  const { data, isFetching } = useGlobalSearch(query, activeTab, open);

  // Flatten results based on active tab
  const results: (SearchResultItem & { href: string; iconColor: string; icon: typeof FileText })[] =
    (() => {
      if (!data) return [];
      const iconMap = {
        document: { icon: FileText, iconColor: "bg-amber-500/15 text-amber-600", href: "/documents" },
        category: { icon: FolderOpen, iconColor: "bg-emerald-500/15 text-emerald-600", href: "/categories" },
        user: { icon: Users, iconColor: "bg-blue-500/15 text-blue-600", href: "/users" },
      };
      const all = [
        ...(canViewDocs ? data.documents : []),
        ...(canViewCats ? data.categories : []),
        ...(canViewUsers ? data.users : []),
      ];
      return all.map((r) => ({ ...r, ...iconMap[r.type] }));
    })();

  // Keyboard shortcut Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape" && open) setOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  // Listen for open-search custom event (e.g. from documents toolbar)
  useEffect(() => {
    const handler = (e: Event) => {
      const tab = (e as CustomEvent<{ tab?: SearchTab }>).detail?.tab;
      setOpen(true);
      if (tab) setActiveTab(tab);
    };
    window.addEventListener("open-global-search", handler);
    return () => window.removeEventListener("open-global-search", handler);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
    else { setQuery(""); setActiveTab("all"); setSelectedIndex(0); }
  }, [open]);

  useEffect(() => { setSelectedIndex(0); }, [results.length]);

  useEffect(() => {
    const container = resultsRef.current;
    if (!container) return;
    container.querySelector(`[data-index="${selectedIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const navigateTo = (result: { href: string }) => {
    router.push(result.href);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSelectedIndex((p) => Math.min(p + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSelectedIndex((p) => Math.max(p - 1, 0)); }
    else if (e.key === "Enter" && results[selectedIndex]) { e.preventDefault(); navigateTo(results[selectedIndex]); }
  };

  const tabs: { key: SearchTab; label: string; show: boolean }[] = [
    { key: "all", label: "All", show: true },
    { key: "documents", label: "Documents", show: canViewDocs },
    { key: "categories", label: "Categories", show: canViewCats },
    { key: "users", label: "Users", show: canViewUsers },
  ];

  // Group results for "all" tab
  const grouped = activeTab === "all" && results.length > 0
    ? results.reduce((acc, r) => {
        const key = r.type;
        if (!acc[key]) acc[key] = { label: key === "document" ? "Documents" : key === "category" ? "Categories" : "Users", items: [] };
        acc[key].items.push(r);
        return acc;
      }, {} as Record<string, { label: string; items: typeof results }>)
    : null;

  let flatIndex = -1;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "flex h-10 w-[210px] items-center gap-2 rounded border border-zinc-200 bg-zinc-50 px-3 text-zinc-500 transition-colors hover:border-zinc-300 hover:bg-zinc-100 sm:w-[300px]",
          className,
        )}
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="flex-1 text-left text-sm text-zinc-400">Search…</span>
        <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
          Ctrl K
        </kbd>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh]">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-in fade-in duration-150" onClick={() => setOpen(false)} />
          <div className="relative z-10 w-full max-w-xl animate-in fade-in slide-in-from-top-4 duration-200">
            <div className="overflow-hidden border border-zinc-200 bg-white shadow-2xl">
              {/* Input */}
              <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3">
                <Search className="h-5 w-5 shrink-0 text-zinc-400" />
                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Search documents, categories, users…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="flex-1 bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400"
                />
                {query && (
                  <button type="button" onClick={() => setQuery("")} className="text-zinc-400 hover:text-zinc-600 transition-colors">
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button type="button" onClick={() => setOpen(false)} className="text-zinc-400 hover:text-zinc-600 transition-colors text-xs font-medium border border-zinc-200 px-1.5 py-0.5">
                  ESC
                </button>
              </div>

              {/* Tabs — only show tabs the user has permission for */}
              <div className="flex items-center gap-1 border-b border-zinc-100 px-4 py-2 bg-zinc-50">
                {tabs.filter((t) => t.show).map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => { setActiveTab(tab.key); inputRef.current?.focus(); }}
                    className={cn(
                      "px-3 py-1.5 text-xs font-medium transition-colors",
                      activeTab === tab.key ? "bg-primary text-white" : "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Results */}
              <div ref={resultsRef} className="max-h-[50vh] overflow-y-auto overscroll-contain">
                {isFetching && query.trim() ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-zinc-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="text-sm">Searching…</span>
                  </div>
                ) : query.trim() && results.length === 0 && !isFetching ? (
                  <div className="py-12 text-center">
                    <Search className="mx-auto h-8 w-8 text-zinc-600 mb-2" />
                    <p className="text-sm text-zinc-500">No results for &ldquo;<span className="text-zinc-900 font-bold">{query}</span>&rdquo;</p>
                    <p className="text-xs text-zinc-600 mt-1">Try a different search term</p>
                  </div>
                ) : !query.trim() ? (
                  <div className="py-10 text-center">
                    <Search className="mx-auto h-7 w-7 text-zinc-600 mb-2" />
                    <p className="text-sm text-zinc-500">Start typing to search…</p>
                    <div className="flex items-center justify-center gap-4 mt-4 text-xs text-zinc-600">
                      <span className="flex items-center gap-1"><kbd className="border border-zinc-200 bg-zinc-50 px-1 py-0.5 text-[10px] text-zinc-500">↑↓</kbd> Navigate</span>
                      <span className="flex items-center gap-1"><kbd className="border border-zinc-200 bg-zinc-50 px-1 py-0.5 text-[10px] text-zinc-500">↵</kbd> Select</span>
                      <span className="flex items-center gap-1"><kbd className="border border-zinc-200 bg-zinc-50 px-1 py-0.5 text-[10px] text-zinc-500">Esc</kbd> Close</span>
                    </div>
                  </div>
                ) : grouped ? (
                  <div className="py-1">
                    {Object.entries(grouped).map(([type, group]) => (
                      <div key={type}>
                        <p className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{group.label}</p>
                        {group.items.map((result) => {
                          flatIndex++;
                          const idx = flatIndex;
                          return <ResultRow key={result.id} result={result} isSelected={selectedIndex === idx} dataIndex={idx} onClick={() => navigateTo(result)} onHover={() => setSelectedIndex(idx)} />;
                        })}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-1">
                    {results.map((result, i) => (
                      <ResultRow key={result.id} result={result} isSelected={selectedIndex === i} dataIndex={i} onClick={() => navigateTo(result)} onHover={() => setSelectedIndex(i)} />
                    ))}
                  </div>
                )}
              </div>

              {query.trim() && results.length > 0 && (
                <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-2 bg-zinc-50">
                  <span className="text-xs text-zinc-500">{results.length} result{results.length !== 1 ? "s" : ""}</span>
                  <div className="flex items-center gap-3 text-xs text-zinc-600">
                    <span className="flex items-center gap-1"><kbd className="border border-zinc-200 bg-zinc-50 px-1 py-0.5 text-[10px] text-zinc-500">↑↓</kbd> Navigate</span>
                    <span className="flex items-center gap-1"><kbd className="border border-zinc-200 bg-zinc-50 px-1 py-0.5 text-[10px] text-zinc-500">↵</kbd> Open</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function ResultRow({ result, isSelected, dataIndex, onClick, onHover }: {
  result: { title: string; subtitle: string; icon: typeof FileText; iconColor: string };
  isSelected: boolean; dataIndex: number; onClick: () => void; onHover: () => void;
}) {
  const Icon = result.icon;
  return (
    <button
      type="button"
      data-index={dataIndex}
      onClick={onClick}
      onMouseEnter={onHover}
      className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors", isSelected ? "bg-primary/5 border-l-2 border-primary" : "hover:bg-zinc-50")}
    >
      <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center", result.iconColor)}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-zinc-900 font-medium">{result.title}</p>
        <p className="truncate text-xs text-zinc-500">{result.subtitle}</p>
      </div>
      <ArrowRight className={cn("h-3.5 w-3.5 shrink-0 transition-opacity", isSelected ? "text-zinc-400 opacity-100" : "opacity-0")} />
    </button>
  );
}
