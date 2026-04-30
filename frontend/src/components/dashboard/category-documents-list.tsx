"use client"

import { useState } from "react"
import { FileText, MoreVertical, FileDown, Eye, ShieldAlert, Lock, Users, Loader2, Share2, Info, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { useDocuments } from "@/hooks/use-documents"
import { Document } from "@/lib/types"
import { DocumentDetailSheet } from "./document-detail-sheet"
import { downloadDocument } from "@/lib/file"
import { PermissionGuard } from "@/components/auth/permission-guard"
import { useAuth } from "@/components/auth/auth-provider"

interface CategoryDocumentsListProps {
  categoryId: string
}

export function CategoryDocumentsList({ categoryId }: CategoryDocumentsListProps) {
  const { data: documents = [], isLoading } = useDocuments()
  const { hasPermission } = useAuth()
  
  // State for detail sheet
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null)
  const [isSheetOpen, setIsSheetOpen] = useState(false)

  // Filter by categoryIds array in real documents
  const categoryDocs = documents.filter((doc) => doc.categoryIds?.includes(categoryId))

  const handleView = (doc: Document) => {
    setSelectedDoc(doc)
    setIsSheetOpen(true)
  }

  const handleDownload = (doc: Document) => {
    downloadDocument(doc)
  }

  const handleShare = (doc: Document) => {
    // Copy share link to clipboard if available, otherwise log
    if (doc.shareToken) {
      navigator.clipboard.writeText(`${window.location.origin}/shared/${doc.shareToken}`)
    } else {
      console.log("Share link not yet generated for:", doc.id)
    }
  }

  if (isLoading) {
    return (
      <div className="flex h-16 items-center border-l-2 border-zinc-200 ml-12 px-6 text-xs text-zinc-400">
        <Loader2 className="h-3 w-3 animate-spin mr-2" />
        fetching archives...
      </div>
    )
  }

  if (categoryDocs.length === 0) {
    return (
      <div className="flex h-16 items-center border-l-2 border-zinc-200 ml-12 px-6 text-xs italic text-zinc-400">
        No documents archived in this category yet.
      </div>
    )
  }

  return (
    <div className="py-2 ml-4">
      {/* Detail Sheet Integration */}
      <DocumentDetailSheet 
        document={selectedDoc} 
        open={isSheetOpen} 
        onOpenChange={setIsSheetOpen} 
      />

      <div className="space-y-0.5">
        {categoryDocs.map((doc, index) => {
          const isLast = index === categoryDocs.length - 1
          
          return (
            <div key={doc.id} className="group/doc flex items-start">
              {/* Tree Connector Lines */}
              <div className="relative flex flex-col items-center ml-8 w-10 shrink-0">
                {/* Vertical line segment */}
                <div className={cn(
                  "absolute h-full w-[1px] bg-zinc-200",
                  isLast ? "h-6 top-0" : "h-full"
                )} />
                {/* Horizontal line segment */}
                <div className="absolute top-6 left-0 w-8 h-[1px] bg-zinc-200" />
              </div>

              {/* Document Item content */}
              <div className="flex-1 bg-white border border-zinc-100 hover:border-primary transition-all duration-200 my-1 ml-2 p-3 flex items-center justify-between shadow-sm group-hover/doc:shadow-md">
                <div className="flex items-center gap-4 cursor-pointer" onClick={() => handleView(doc)}>
                  <div className="h-10 w-10 flex items-center justify-center bg-zinc-50 border border-zinc-100 text-zinc-400 group-hover/doc:bg-primary group-hover/doc:text-white transition-colors">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-zinc-900 leading-none mb-1 group-hover/doc:underline">{doc.title}</h4>
                    <div className="flex items-center gap-3">
                       <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-tight">
                         {doc.mimeType?.split('/')[1]?.toUpperCase() || 'FILE'} • {(parseInt(doc.sizeBytes || "0") / (1024 * 1024)).toFixed(1)} MB
                       </span>
                       <div className="flex items-center gap-2">
                        {doc.classification === "CONFIDENTIAL" && (
                          <div className="flex items-center text-[10px] font-bold text-red-600 uppercase bg-red-50 px-1.5 py-0.5 border border-red-100">
                            <Lock className="h-2.5 w-2.5 mr-1" /> Confidential
                          </div>
                        )}
                        {doc.classification === "RESTRICTED" && (
                          <div className="flex items-center text-[10px] font-bold text-amber-600 uppercase bg-amber-50 px-1.5 py-0.5 border border-amber-100">
                            <ShieldAlert className="h-2.5 w-2.5 mr-1" /> Restricted
                          </div>
                        )}
                        {doc.classification === "INTERNAL" && (
                          <div className="flex items-center text-[10px] font-bold text-blue-600 uppercase bg-blue-50 px-1.5 py-0.5 border border-blue-100">
                            <Users className="h-2.5 w-2.5 mr-1" /> Internal
                          </div>
                        )}
                       </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 opacity-0 group-hover/doc:opacity-100 transition-opacity">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-8 w-8 p-0 hover:bg-zinc-100"
                    onClick={() => handleView(doc)}
                    title="View Details"
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                  <PermissionGuard permissions="DOCUMENT_DOWNLOAD">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="h-8 w-8 p-0 hover:bg-zinc-100"
                      onClick={() => handleDownload(doc)}
                      title="Download"
                    >
                      <FileDown className="h-4 w-4" />
                    </Button>
                  </PermissionGuard>
                  
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-zinc-100">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="rounded border-zinc-200">
                      <DropdownMenuLabel className="text-[10px] uppercase font-bold text-zinc-400">Archive Actions</DropdownMenuLabel>
                      <DropdownMenuItem className="text-xs cursor-pointer focus:bg-zinc-50" onClick={() => handleView(doc)}>
                        <Info className="h-3.5 w-3.5 mr-2" /> View Details
                      </DropdownMenuItem>
                      <PermissionGuard permissions="DOCUMENT_DOWNLOAD">
                        <DropdownMenuItem className="text-xs cursor-pointer focus:bg-zinc-50" onClick={() => handleDownload(doc)}>
                          <FileDown className="h-3.5 w-3.5 mr-2" /> Download
                        </DropdownMenuItem>
                      </PermissionGuard>
                      <PermissionGuard permissions="DOCUMENT_SHARE">
                        <DropdownMenuItem className="text-xs cursor-pointer focus:bg-zinc-50" onClick={() => handleShare(doc)}>
                          <Share2 className="h-3.5 w-3.5 mr-2" /> Generate Share Link
                        </DropdownMenuItem>
                      </PermissionGuard>
                      <PermissionGuard permissions="DOCUMENT_DELETE">
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-xs cursor-pointer focus:bg-zinc-50 text-red-600">
                          <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete Archive
                        </DropdownMenuItem>
                      </PermissionGuard>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
