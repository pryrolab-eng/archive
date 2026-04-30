"use client"

import * as React from "react"
import { usePendingDocuments, useApproveDocument, useRejectDocument } from "@/hooks/use-documents"
import { useAccessRequests, useResolveAccessRequest } from "@/hooks/use-access-requests"
import { Button } from "@/components/ui/button"
import { 
  Loader2, 
  CheckCircle, 
  XCircle, 
  User, 
  FileText, 
  Clock, 
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  FileCheck2
} from "lucide-react"
import { RouteGuard } from "@/components/auth/route-guard"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

export default function WorkflowsPage() {
  const { 
    data: requests = [], 
    isLoading: isReqLoading, 
    error: reqError 
  } = useAccessRequests()

  const { 
    data: pendingDocs = [], 
    isLoading: isDocsLoading, 
    error: docsError 
  } = usePendingDocuments()

  const resolveAccessRequest = useResolveAccessRequest()
  const approveDocument = useApproveDocument()
  const rejectDocument = useRejectDocument()

  const isLoading = isReqLoading || isDocsLoading
  const error = reqError || docsError

  // Rejection dialog state
  const [rejectDocId, setRejectDocId] = React.useState<string | null>(null)
  const [rejectReason, setRejectReason] = React.useState("")

  const handleResolveRequest = async (id: string, action: 'approve' | 'reject') => {
    try {
      await resolveAccessRequest.mutateAsync({ id, action })
    } catch (err: any) {
      console.error(`Failed to ${action} request:`, err)
    }
  }

  const handleResolveDocument = async (id: string, action: 'approve' | 'reject') => {
    try {
      if (action === 'approve') {
        await approveDocument.mutateAsync(id)
      } else {
        setRejectDocId(id)
        setRejectReason("")
      }
    } catch (err: any) {
      console.error(`Failed to ${action} document:`, err)
    }
  }

  const handleConfirmReject = async () => {
    if (!rejectDocId || !rejectReason.trim()) return
    await rejectDocument.mutateAsync({ id: rejectDocId, reason: rejectReason })
    setRejectDocId(null)
    setRejectReason("")
  }

  const isResolving = (id: string) => 
    (resolveAccessRequest.isPending && resolveAccessRequest.variables?.id === id) ||
    (approveDocument.isPending && approveDocument.variables === id) ||
    (rejectDocument.isPending && rejectDocument.variables?.id === id)

  const totalItems = requests.length + pendingDocs.length

  return (
    <>
    <RouteGuard permission="ACCESS_REQUEST_VIEW">
    <div className="flex h-full flex-col space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="shrink-0 space-y-1">
        <h1 className="flex items-center gap-2 text-lg font-bold uppercase tracking-tight text-zinc-950 sm:text-xl">
          Workflows & Approvals
          {totalItems > 0 && (
            <span className="flex h-5 w-5 items-center justify-center bg-zinc-950 text-[10px] font-black text-white ml-2">
              {totalItems}
            </span>
          )}
        </h1>
        <p className="text-xs text-zinc-500 sm:text-sm">
          Manage pending approvals and system requests in a unified queue.
        </p>
      </div>

      <div className="flex-1 overflow-auto pb-8 sm:pb-10">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64 space-y-4">
             <Loader2 className="h-8 w-8 animate-spin text-zinc-300" />
             <p className="text-sm text-zinc-500 font-medium tracking-tight uppercase">Synchronizing queue...</p>
          </div>
        ) : error ? (
          <div className="bg-red-50/50 border border-red-100 p-8 flex flex-col items-center justify-center text-center space-y-3">
            <AlertCircle className="h-8 w-8 text-red-400" />
            <p className="text-sm font-medium text-red-600">Failed to load workflow queue.</p>
          </div>
        ) : totalItems === 0 ? (
          <div className="flex flex-col items-center justify-center space-y-4 border border-zinc-100 bg-zinc-50/30 p-10 sm:p-20">
            <div className="h-12 w-12 rounded bg-white flex items-center justify-center border border-zinc-200 shadow-sm text-zinc-400">
               <ShieldCheck className="h-6 w-6" />
            </div>
            <div className="text-center">
              <p className="text-sm font-bold text-zinc-900 uppercase tracking-tight">Queue is Clear</p>
              <p className="text-xs text-zinc-500 max-w-[250px] mt-1 mx-auto">
                No pending access requests or document approvals require attention at this time.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Document Approvals Section */}
            {pendingDocs.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <div className="h-px flex-1 bg-zinc-100" />
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">Pending Document Reviews ({pendingDocs.length})</span>
                  <div className="h-px flex-1 bg-zinc-100" />
                </div>
                
                <div className="grid gap-4">
                  {pendingDocs.map((doc) => (
                    <div 
                      key={doc.id} 
                      className="group relative flex flex-col gap-6 border border-zinc-200 bg-white p-4 transition-all duration-300 hover:border-emerald-500 sm:p-5 md:flex-row md:items-center"
                    >
                      <div className="flex-1 min-w-0 space-y-4">
                        <div className="flex items-start gap-4">
                          <div className="h-10 w-10 bg-emerald-50 flex items-center justify-center border border-emerald-100 group-hover:border-emerald-500 transition-colors">
                            <FileCheck2 className="h-5 w-5 text-emerald-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-black uppercase text-emerald-600 tracking-wider">New Upload Review</span>
                              <div className="h-px w-4 bg-zinc-200" />
                              <span className="text-[10px] font-bold text-zinc-500 uppercase">
                                {new Date(doc.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-zinc-950 truncate">{doc.title}</h3>
                            <p className="text-[10px] text-zinc-500 mt-0.5 uppercase font-medium">
                              {doc.mimeType} • {(parseInt(doc.sizeBytes) / 1024 / 1024).toFixed(2)} MB • {doc.classification}
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 md:border-l md:border-zinc-100 md:pl-6">
                        <Button 
                          variant="outline" size="sm"
                          className="flex-1 md:flex-none h-10 px-4 rounded border-zinc-200 text-red-600 hover:bg-red-50 font-bold uppercase text-[10px] tracking-wider"
                          disabled={isResolving(doc.id)}
                          onClick={() => handleResolveDocument(doc.id, 'reject')}
                        >
                          Reject
                        </Button>
                        <Button 
                          size="sm"
                          className="flex-1 md:flex-none h-10 px-6 rounded bg-emerald-600 text-white hover:bg-emerald-700 font-bold uppercase text-[10px] tracking-wider"
                          disabled={isResolving(doc.id)}
                          onClick={() => handleResolveDocument(doc.id, 'approve')}
                        >
                          {isResolving(doc.id) ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Approve Upload"}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Access Requests Section */}
            {requests.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <div className="h-px flex-1 bg-zinc-100" />
                  <span className="text-[10px] font-black uppercase text-zinc-400 tracking-[0.2em]">Access Requests ({requests.length})</span>
                  <div className="h-px flex-1 bg-zinc-100" />
                </div>

                <div className="grid gap-4">
                  {requests.map((request) => (
                    <div
                      key={request.id} 
                      className="group relative flex flex-col gap-6 border border-zinc-200 bg-white p-4 transition-all duration-300 hover:border-zinc-900 sm:p-5 md:flex-row md:items-center"
                    >
                      <div className="flex-1 min-w-0 space-y-4">
                        <div className="flex items-start gap-4">
                          <div className="h-10 w-10 bg-zinc-50 flex items-center justify-center border border-zinc-100 group-hover:border-zinc-900 transition-colors">
                            <FileText className="h-5 w-5 text-zinc-400 group-hover:text-zinc-900" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Access Request</span>
                              <div className="h-px w-4 bg-zinc-200" />
                              <span className="text-[10px] font-bold text-zinc-500 uppercase">
                                {new Date(request.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-zinc-950 truncate flex items-center gap-1.5">
                              {request.document?.title || "Unknown Document"}
                              <ExternalLink className="h-3 w-3 text-zinc-300 inline cursor-help" />
                            </h3>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 pl-0 sm:grid-cols-2 sm:pl-14">
                          <div className="flex items-center gap-2.5">
                            <div className="h-6 w-6 rounded-full bg-zinc-100 flex items-center justify-center border border-zinc-200 overflow-hidden">
                               <User className="h-3 w-3 text-zinc-400" />
                            </div>
                            <div>
                              <p className="text-[10px] font-bold text-zinc-950 leading-none">{request.user?.name || "Requestor"}</p>
                              <p className="text-[9px] text-zinc-400">{request.user?.email}</p>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-2.5">
                            <Clock className="h-3 w-3 text-zinc-400" />
                            <div className="flex flex-wrap gap-1">
                              {request.requestedPermissions.map(p => (
                                <span key={p} className="text-[9px] font-bold bg-zinc-50 border border-zinc-100 px-1 text-zinc-600 uppercase">
                                  {p}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="pl-0 sm:pl-14">
                          <div className="bg-zinc-50/50 border-l border-zinc-200 p-3 italic text-xs text-zinc-500">
                            &ldquo;{request.reason}&rdquo;
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 md:border-l md:border-zinc-100 md:pl-6">
                        <Button 
                          variant="outline" 
                          size="sm"
                          className="flex-1 md:flex-none h-10 px-4 rounded border-zinc-200 text-red-600 hover:bg-red-50 hover:border-red-200 hover:text-red-700 font-bold uppercase text-[10px] tracking-wider transition-all"
                          disabled={isResolving(request.id)}
                          onClick={() => handleResolveRequest(request.id, 'reject')}
                        >
                          <XCircle className="h-3.5 w-3.5 mr-2" />
                          Reject
                        </Button>
                        <Button 
                          size="sm"
                          className="flex-1 md:flex-none h-10 px-6 rounded bg-zinc-950 text-white hover:bg-zinc-800 font-bold uppercase text-[10px] tracking-wider transition-all"
                          disabled={isResolving(request.id)}
                          onClick={() => handleResolveRequest(request.id, 'approve')}
                        >
                          {isResolving(request.id) ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <>
                              <CheckCircle className="h-3.5 w-3.5 mr-2" />
                              Approve
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
    </RouteGuard>

    {/* Rejection reason dialog */}
    <AlertDialog open={!!rejectDocId} onOpenChange={(open) => { if (!open) setRejectDocId(null) }}>
      <AlertDialogContent className="rounded border-zinc-200 bg-white">
        <AlertDialogHeader>
          <AlertDialogTitle className="uppercase font-black tracking-tight">Reject Document?</AlertDialogTitle>
          <AlertDialogDescription className="text-xs">
            Provide a reason for rejection. This will be visible to the uploader.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <textarea
          autoFocus
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Reason for rejection (required)..."
          className="mt-2 min-h-[90px] w-full resize-none rounded border border-zinc-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-zinc-900"
        />
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded border-zinc-200 uppercase text-[10px] font-black">Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => { e.preventDefault(); handleConfirmReject() }}
            disabled={!rejectReason.trim() || rejectDocument.isPending}
            className="rounded bg-red-600 hover:bg-red-700 text-white uppercase text-[10px] font-black"
          >
            {rejectDocument.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : <XCircle className="h-3 w-3 mr-2" />}
            Confirm Reject
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    </>
  )
}
