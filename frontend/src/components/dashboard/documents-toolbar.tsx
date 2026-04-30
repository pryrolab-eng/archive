"use client"

import * as React from "react"
import { 
  LayoutGrid, 
  List, 
  Calendar, 
  ArrowUpDown, 
  Filter, 
  FileText,
  User,
  Star,
  Share2,
  Trash2,
  Search,
  ChevronDown,
  Check,
  X,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuCheckboxItem,
} from "@/components/ui/dropdown-menu"

export type DocumentFilter = "all" | "my" | "favorites" | "sharing" | "deleted"
export type DocumentView = "table" | "grid"
export type DocumentSortField = "createdAt" | "title" | "status" | "classification"
export type DocumentSortDir = "asc" | "desc"
export type DocumentGroupBy = "none" | "status" | "classification"

export interface DocumentFilterState {
  status: string[]
  classification: string[]
}

interface DocumentsToolbarProps {
  view: DocumentView
  onViewChange: (view: DocumentView) => void
  activeFilter: DocumentFilter
  onFilterChange: (filter: DocumentFilter) => void
  sortField: DocumentSortField
  sortDir: DocumentSortDir
  onSortChange: (field: DocumentSortField, dir: DocumentSortDir) => void
  groupBy: DocumentGroupBy
  onGroupByChange: (group: DocumentGroupBy) => void
  filters: DocumentFilterState
  onFiltersChange: (filters: DocumentFilterState) => void
}

const TABS: { id: DocumentFilter; label: string; icon: React.ElementType }[] = [
  { id: "all", label: "All docs", icon: FileText },
  { id: "my", label: "My docs", icon: User },
  { id: "favorites", label: "Favorites", icon: Star },
  { id: "sharing", label: "Sharing", icon: Share2 },
  { id: "deleted", label: "Deleted", icon: Trash2 },
]

const SORT_OPTIONS: { field: DocumentSortField; label: string }[] = [
  { field: "createdAt", label: "Date Added" },
  { field: "title", label: "Title" },
  { field: "status", label: "Status" },
  { field: "classification", label: "Classification" },
]

const STATUS_OPTIONS = ["PENDING", "APPROVED", "REJECTED"]
const CLASSIFICATION_OPTIONS = ["INTERNAL", "RESTRICTED", "CONFIDENTIAL"]

export function DocumentsToolbar({
  view, onViewChange,
  activeFilter, onFilterChange,
  sortField, sortDir, onSortChange,
  groupBy, onGroupByChange,
  filters, onFiltersChange,
}: DocumentsToolbarProps) {

  const activeFilterCount = filters.status.length + filters.classification.length

  const toggleStatus = (s: string) => {
    const next = filters.status.includes(s)
      ? filters.status.filter(x => x !== s)
      : [...filters.status, s]
    onFiltersChange({ ...filters, status: next })
  }

  const toggleClassification = (c: string) => {
    const next = filters.classification.includes(c)
      ? filters.classification.filter(x => x !== c)
      : [...filters.classification, c]
    onFiltersChange({ ...filters, classification: next })
  }

  const clearFilters = () => onFiltersChange({ status: [], classification: [] })

  return (
    <div className="sticky top-0 z-10 flex flex-col space-y-3 border-b border-zinc-100 bg-white pb-2">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Navigation Tabs */}
        <div className="-mx-1 overflow-x-auto pb-1">
          <div className="inline-flex min-w-max items-center gap-1 rounded border border-zinc-100 bg-zinc-50 p-1">
          {TABS.map((tab) => {
            const Icon = tab.icon
            return (
              <Button
                key={tab.id}
                variant="ghost"
                size="sm"
                onClick={() => onFilterChange(tab.id)}
                className={cn(
                  "h-8 rounded text-xs font-semibold px-4 transition-all duration-200",
                  activeFilter === tab.id 
                    ? "bg-white text-zinc-950 shadow-sm border border-zinc-200" 
                    : "text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100"
                )}
              >
                <Icon className={cn("mr-2 h-3.5 w-3.5", activeFilter === tab.id ? "text-zinc-950" : "text-zinc-400")} />
                {tab.label}
              </Button>
            )
          })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">

          {/* GROUP */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className={cn("h-9 rounded border-zinc-200 px-3 text-xs font-bold uppercase tracking-tight", groupBy !== "none" && "border-zinc-900 bg-zinc-50")}>
                <Calendar className="mr-2 h-4 w-4 text-zinc-400" /> Group
                {groupBy !== "none" && <span className="ml-1 text-zinc-900">· {groupBy}</span>}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded w-44 border-zinc-200">
              <DropdownMenuLabel className="text-[10px] uppercase font-bold text-zinc-400">Group By</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {(["none", "status", "classification"] as DocumentGroupBy[]).map(g => (
                <DropdownMenuItem key={g} onClick={() => onGroupByChange(g)} className="text-xs cursor-pointer focus:bg-zinc-50 flex items-center justify-between">
                  {g === "none" ? "No grouping" : g.charAt(0).toUpperCase() + g.slice(1)}
                  {groupBy === g && <Check className="h-3.5 w-3.5 text-zinc-900" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* SORT */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 rounded border-zinc-200 px-3 text-xs font-bold uppercase tracking-tight">
                <ArrowUpDown className="mr-2 h-4 w-4 text-zinc-400" /> Sort
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded w-48 border-zinc-200">
              <DropdownMenuLabel className="text-[10px] uppercase font-bold text-zinc-400">Sort By</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {SORT_OPTIONS.map(opt => (
                <DropdownMenuItem
                  key={opt.field}
                  onClick={() => onSortChange(opt.field, sortField === opt.field && sortDir === "asc" ? "desc" : "asc")}
                  className="text-xs cursor-pointer focus:bg-zinc-50 flex items-center justify-between"
                >
                  {opt.label}
                  {sortField === opt.field && (
                    <span className="text-zinc-500 text-[10px] font-bold">{sortDir === "asc" ? "↑" : "↓"}</span>
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* VIEW */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-9 rounded border-zinc-200 px-3 text-xs font-bold uppercase tracking-tight">
                {view === "table" ? <List className="mr-2 h-4 w-4 text-zinc-900" /> : <LayoutGrid className="mr-2 h-4 w-4 text-zinc-900" />}
                View <ChevronDown className="ml-2 h-3 w-3 text-zinc-400" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded w-48 border-zinc-200">
              <DropdownMenuLabel className="text-[10px] uppercase font-bold text-zinc-400">Display Layout</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuRadioGroup value={view} onValueChange={(v) => onViewChange(v as DocumentView)}>
                <DropdownMenuRadioItem value="table" className="text-xs cursor-pointer focus:bg-zinc-50 py-2">
                  <List className="mr-3 h-4 w-4" /> Structured Table
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="grid" className="text-xs cursor-pointer focus:bg-zinc-50 py-2">
                  <LayoutGrid className="mr-3 h-4 w-4" /> Aesthetic Grid
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* FILTER */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className={cn("h-9 rounded border-zinc-200 px-3 text-xs font-bold uppercase tracking-tight", activeFilterCount > 0 && "border-zinc-900 bg-zinc-50")}>
                <Filter className="mr-2 h-4 w-4 text-zinc-400" /> Filter
                {activeFilterCount > 0 && <span className="ml-1 h-4 w-4 rounded-full bg-zinc-900 text-white text-[9px] flex items-center justify-center">{activeFilterCount}</span>}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded w-52 border-zinc-200">
              <div className="flex items-center justify-between px-2 py-1.5">
                <span className="text-[10px] uppercase font-bold text-zinc-400">Filters</span>
                {activeFilterCount > 0 && (
                  <button onClick={clearFilters} className="text-[10px] font-bold text-zinc-500 hover:text-zinc-900 flex items-center gap-1">
                    <X className="h-3 w-3" /> Clear
                  </button>
                )}
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[10px] uppercase font-bold text-zinc-400 py-1">Status</DropdownMenuLabel>
              {STATUS_OPTIONS.map(s => (
                <DropdownMenuCheckboxItem
                  key={s}
                  checked={filters.status.includes(s)}
                  onCheckedChange={() => toggleStatus(s)}
                  className="text-xs cursor-pointer focus:bg-zinc-50"
                >
                  {s}
                </DropdownMenuCheckboxItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-[10px] uppercase font-bold text-zinc-400 py-1">Classification</DropdownMenuLabel>
              {CLASSIFICATION_OPTIONS.map(c => (
                <DropdownMenuCheckboxItem
                  key={c}
                  checked={filters.classification.includes(c)}
                  onCheckedChange={() => toggleClassification(c)}
                  className="text-xs cursor-pointer focus:bg-zinc-50"
                >
                  {c}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="h-9 w-px bg-zinc-100 mx-1" />
          <Button
            variant="outline"
            size="sm"
            className="h-9 w-9 p-0 rounded border-zinc-200"
            onClick={() => window.dispatchEvent(new CustomEvent("open-global-search", { detail: { tab: "documents" } }))}
          >
            <Search className="h-4 w-4 text-zinc-900" />
          </Button>
        </div>
      </div>
    </div>
  )
}
