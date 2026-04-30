"use client"

import * as React from "react"
import { DataTable } from "@/components/ui/data-table"
import { DocumentsToolbar, DocumentView, DocumentFilter, DocumentSortField, DocumentSortDir, DocumentGroupBy, DocumentFilterState } from "@/components/dashboard/documents-toolbar"
import { DocumentGrid } from "@/components/dashboard/document-grid"
import { RequestPermissionsModal } from "@/components/dashboard/request-permissions-modal"
import { DocumentDetailSheet } from "@/components/dashboard/document-detail-sheet"
import { columns } from "./columns"
import { useDocuments } from "@/hooks/use-documents"
import { Document } from "@/lib/types"
import { Loader2 } from "lucide-react"
import { useAuth } from "@/components/auth/auth-provider"
import { RouteGuard } from "@/components/auth/route-guard"

export default function DocumentsPage() {
  const [view, setView] = React.useState<DocumentView>("grid")
  const [activeFilter, setActiveFilter] = React.useState<DocumentFilter>("all")
  const [sortField, setSortField] = React.useState<DocumentSortField>("createdAt")
  const [sortDir, setSortDir] = React.useState<DocumentSortDir>("desc")
  const [groupBy, setGroupBy] = React.useState<DocumentGroupBy>("none")
  const [filters, setFilters] = React.useState<DocumentFilterState>({ status: [], classification: [] })
  const { user } = useAuth()

  const { data: documents = [], isLoading, isError, refetch } = useDocuments()

  const [selectedDoc, setSelectedDoc] = React.useState<Document | null>(null)
  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [detailDoc, setDetailDoc] = React.useState<Document | null>(null)
  const [isSheetOpen, setIsSheetOpen] = React.useState(false)

  const handleRequestAccess = (doc: Document) => { setSelectedDoc(doc); setIsModalOpen(true) }
  const handleViewDetails = (doc: Document) => { setDetailDoc(doc); setIsSheetOpen(true) }
  const handleSortChange = (field: DocumentSortField, dir: DocumentSortDir) => { setSortField(field); setSortDir(dir) }

  const processedDocuments = React.useMemo(() => {
    let result = documents.filter((doc) => {
      if (activeFilter === "deleted") return doc.isDeleted === true
      if (doc.isDeleted) return false
      switch (activeFilter) {
        case "favorites": return doc.isFavorite === true
        case "sharing":   return doc.isShared === true
        case "my":        return doc.uploadedById === user?.id
        default:          return true
      }
    })

    // Apply status/classification filters
    if (filters.status.length > 0) result = result.filter(d => filters.status.includes(d.status))
    if (filters.classification.length > 0) result = result.filter(d => filters.classification.includes(d.classification))

    // Sort
    result = [...result].sort((a, b) => {
      let aVal: string, bVal: string
      switch (sortField) {
        case "title": aVal = a.title.toLowerCase(); bVal = b.title.toLowerCase(); break
        case "status": aVal = a.status; bVal = b.status; break
        case "classification": aVal = a.classification; bVal = b.classification; break
        default: aVal = a.createdAt; bVal = b.createdAt
      }
      return sortDir === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal)
    })

    return result
  }, [documents, activeFilter, user?.id, filters, sortField, sortDir])

  // Group documents if groupBy is set
  const groupedDocuments = React.useMemo(() => {
    if (groupBy === "none") return null
    const groups: Record<string, Document[]> = {}
    processedDocuments.forEach(doc => {
      const key = groupBy === "status" ? doc.status : doc.classification
      if (!groups[key]) groups[key] = []
      groups[key].push(doc)
    })
    return groups
  }, [processedDocuments, groupBy])

  return (
    <RouteGuard permission="DOCUMENT_VIEW">
    <div className="flex h-full min-w-0 flex-col space-y-4 sm:space-y-6">
      <RequestPermissionsModal document={selectedDoc} open={isModalOpen} onOpenChange={setIsModalOpen} />
      <DocumentDetailSheet document={detailDoc} open={isSheetOpen} onOpenChange={setIsSheetOpen} />

      <div className="shrink-0 space-y-1">
        <h1 className="text-lg font-bold uppercase tracking-tight text-zinc-950 sm:text-xl">Advanced Archive Explorer</h1>
        <p className="text-xs text-zinc-500 sm:text-sm">Browse, filter, and organize legal and financial assets in the Ubumwe database.</p>
      </div>

      <DocumentsToolbar
        view={view} onViewChange={setView}
        activeFilter={activeFilter} onFilterChange={setActiveFilter}
        sortField={sortField} sortDir={sortDir} onSortChange={handleSortChange}
        groupBy={groupBy} onGroupByChange={setGroupBy}
        filters={filters} onFiltersChange={setFilters}
      />

      <div className="flex-1 overflow-auto pb-8">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center space-y-4 p-10 sm:p-20">
            <Loader2 className="h-8 w-8 animate-spin text-zinc-400" />
            <p className="text-sm text-zinc-500 font-medium">Loading archives...</p>
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-100 p-10 italic sm:p-20">
            <p className="text-sm text-red-500">Failed to load documents. Please try again.</p>
            <button onClick={() => refetch()} className="mt-4 text-xs font-bold uppercase underline">Retry</button>
          </div>
        ) : processedDocuments.length === 0 ? (
          <div className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-100 p-10 text-zinc-400 italic sm:p-20">
            <p className="text-sm">No documents found matching the filter.</p>
          </div>
        ) : groupedDocuments ? (
          <div className="space-y-8 mt-4">
            {Object.entries(groupedDocuments).map(([group, docs]) => (
              <div key={group}>
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-[11px] font-black uppercase tracking-widest text-zinc-400">{group}</span>
                  <span className="text-[10px] font-bold text-zinc-400 bg-zinc-100 px-1.5 py-0.5 rounded">{docs.length}</span>
                  <div className="flex-1 h-px bg-zinc-100" />
                </div>
                {view === "table" ? (
                  <DataTable columns={columns} data={docs} placeholder="Filter by title..." meta={{ onViewDetails: handleViewDetails }} />
                ) : (
                  <DocumentGrid documents={docs} onRequestAccess={handleRequestAccess} onViewDetails={handleViewDetails} />
                )}
              </div>
            ))}
          </div>
        ) : view === "table" ? (
          <div className="mt-4">
            <DataTable columns={columns} data={processedDocuments} placeholder="Filter by title..." meta={{ onViewDetails: handleViewDetails }} />
          </div>
        ) : (
          <div className="mt-6">
            <DocumentGrid documents={processedDocuments} onRequestAccess={handleRequestAccess} onViewDetails={handleViewDetails} />
          </div>
        )}
      </div>
    </div>
    </RouteGuard>
  )
}
