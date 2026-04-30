"use client"

import * as React from "react"
import { Document } from "@/lib/types"
import { DocumentCard } from "./document-card"

interface DocumentGridProps {
  documents: Document[]
  onRequestAccess?: (doc: Document) => void
  onViewDetails?: (doc: Document) => void
}

type GroupedDocuments = {
  [key: string]: Document[]
}

export function DocumentGrid({ documents, onRequestAccess, onViewDetails }: DocumentGridProps) {
  const grouped = React.useMemo(() => {
    const categories: GroupedDocuments = {
      "Previous 7 days": [],
      "Previous 30 days": [],
      "Previous 3 months": [],
      "Older": [],
    }

    const now = new Date()
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    const threeMonthsAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000)

    documents.forEach((doc) => {
      const created = new Date(doc.createdAt)
      if (created >= sevenDaysAgo) {
        categories["Previous 7 days"].push(doc)
      } else if (created >= thirtyDaysAgo) {
        categories["Previous 30 days"].push(doc)
      } else if (created >= threeMonthsAgo) {
        categories["Previous 3 months"].push(doc)
      } else {
        categories["Older"].push(doc)
      }
    })

    return categories
  }, [documents])

  return (
    <div className="space-y-12">
      {Object.entries(grouped).map(([label, docs]) => {
        if (docs.length === 0) return null

        return (
          <div key={label} className="space-y-6">
            <div className="flex items-center gap-4">
               <h2 className="text-sm font-bold uppercase tracking-widest text-zinc-950">
                 {label}
               </h2>
               <div className="flex items-center justify-center h-5 px-1.5 bg-zinc-100 text-[10px] font-black text-zinc-400">
                 {docs.length.toString().padStart(2, '0')}
               </div>
               <div className="flex-1 h-[1px] bg-zinc-100" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6 gap-6">
              {docs.map((doc) => (
                <DocumentCard key={doc.id} document={doc} onRequestAccess={onRequestAccess} onViewDetails={onViewDetails} />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
