"use client"

import * as React from "react"
import { 
  MoreVertical, 
  User as UserIcon, 
  Pencil, 
  Key, 
  KeyRound,
  DownloadCloud, 
  Trash2,
  AlertCircle,
  Loader2
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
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
import { Button } from "@/components/ui/button"
import { User } from "@/lib/types"
import { EditUserDialog } from "./edit-user-dialog"
import { ChangePermissionDialog } from "./change-permission-dialog"
import { useMe, useResetUserPassword, useExportUserActivity, useUpdateUser } from "@/hooks/use-users"
import { PermissionGuard } from "@/components/auth/permission-guard"

export function UserActions({ 
  user, 
  onViewProfile,
  onRefresh
}: { 
  user: User,
  onViewProfile?: () => void,
  onRefresh?: () => void
}) {
  const { data: currentUser } = useMe()
  const isMe = currentUser?.id === user.id

  const [showEdit, setShowEdit] = React.useState(false)
  const [showPermissions, setShowPermissions] = React.useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = React.useState(false)
  const [showResetPassword, setShowResetPassword] = React.useState(false)
  const updateUserMutation = useUpdateUser()
  const resetPasswordMutation = useResetUserPassword()
  const exportActivityMutation = useExportUserActivity()
  const [resetError, setResetError] = React.useState<string | null>(null)

  const handleExport = () => {
    exportActivityMutation.mutate({ userId: user.id, email: user.email })
  }

  const handleReset = async () => {
    setResetError(null)
    try {
      await resetPasswordMutation.mutateAsync(user.id)
      onRefresh?.()
      setShowResetPassword(false)
    } catch (err: any) {
      setResetError(err.response?.data?.message ?? "Failed to reset password. Please try again.")
    }
  }

  const handleDelete = async () => {
    try {
      await updateUserMutation.mutateAsync({ id: user.id, status: 'SUSPENDED' })
      onRefresh?.()
      setShowDeleteConfirm(false)
    } catch (err) {
      console.error("Failed to suspend user:", err)
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button 
            variant="ghost" 
            className="h-8 w-8 p-0 rounded hover:bg-zinc-100 data-[state=open]:bg-zinc-100"
          >
            <MoreVertical className="h-4.25 w-4.25 text-zinc-500" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-[180px] p-1 rounded border-zinc-200/60 shadow-xl overflow-hidden">
          <DropdownMenuItem 
            onSelect={onViewProfile}
            className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium cursor-pointer focus:bg-primary/5 focus:text-primary rounded group transition-colors"
          >
            <UserIcon className="h-4 w-4 text-zinc-400 group-hover:text-primary transition-colors" />
            <span>View profile</span>
          </DropdownMenuItem>
          
          <PermissionGuard permissions="USER_UPDATE">
            <DropdownMenuItem 
              onSelect={() => setShowEdit(true)}
              className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium cursor-pointer focus:bg-primary/5 focus:text-primary rounded group transition-colors"
            >
              <Pencil className="h-4 w-4 text-zinc-400 group-hover:text-primary transition-colors" />
              <span>Edit details</span>
            </DropdownMenuItem>
          </PermissionGuard>
          
          <PermissionGuard permissions={["PERMISSION_GRANT", "PERMISSION_REVOKE"]} mode="any">
            <DropdownMenuItem 
              onSelect={() => setShowPermissions(true)}
              className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium cursor-pointer focus:bg-primary/5 focus:text-primary rounded group transition-colors"
            >
              <Key className="h-4 w-4 text-zinc-400 group-hover:text-primary transition-colors" />
              <span>Change permission</span>
            </DropdownMenuItem>
          </PermissionGuard>
          
          <PermissionGuard permissions="USER_UPDATE">
            <DropdownMenuItem 
              onSelect={isMe ? undefined : () => setShowResetPassword(true)}
              disabled={isMe}
              className="flex items-center justify-between px-3 py-2.5 text-sm font-medium cursor-pointer focus:bg-primary/5 focus:text-primary rounded group transition-colors"
            >
              <div className="flex items-center gap-3">
                <KeyRound className={cn("h-4 w-4 transition-colors", isMe ? "text-zinc-200" : "text-zinc-400 group-hover:text-primary")} />
                <span className={isMe ? "text-zinc-400" : ""}>Reset password</span>
              </div>
              {isMe && (
                <span className="text-[9px] font-bold text-zinc-400 uppercase">Self</span>
              )}
            </DropdownMenuItem>
          </PermissionGuard>
          
          <DropdownMenuItem 
            onSelect={handleExport}
            disabled={exportActivityMutation.isPending}
            className="flex items-center gap-3 px-3 py-2.5 text-sm font-medium cursor-pointer focus:bg-primary/5 focus:text-primary rounded group transition-colors"
          >
            {exportActivityMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin text-zinc-400" /> : <DownloadCloud className="h-4 w-4 text-zinc-400 group-hover:text-primary transition-colors" />}
            <span>Export details</span>
          </DropdownMenuItem>
          
          <PermissionGuard permissions="USER_DELETE">
            <div className="h-px bg-zinc-100 my-1 mx-1" />
            
            <DropdownMenuItem 
              onSelect={() => setShowDeleteConfirm(true)}
              disabled={isMe}
              className="flex items-center justify-between px-3 py-2.5 text-sm font-medium cursor-pointer focus:bg-red-50 focus:text-red-600 rounded group transition-colors"
            >
              <div className="flex items-center gap-3">
                <Trash2 className={cn("h-4 w-4 transition-colors", isMe ? "text-zinc-200" : "text-zinc-400 group-focus:text-red-500")} />
                <span className={isMe ? "text-zinc-400" : ""}>Delete user</span>
              </div>
              {isMe ? (
                <span className="text-[9px] font-bold text-zinc-400 uppercase">Self</span>
              ) : (
                <AlertCircle className="h-4 w-4 text-red-400 group-focus:text-red-500" />
              )}
            </DropdownMenuItem>
          </PermissionGuard>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditUserDialog 
        user={user} 
        open={showEdit} 
        onOpenChange={setShowEdit} 
        onSuccess={() => onRefresh?.()} 
        isMe={isMe}
      />

      <ChangePermissionDialog
        user={user}
        open={showPermissions}
        onOpenChange={setShowPermissions}
        onSuccess={() => onRefresh?.()}
      />

      <AlertDialog open={showResetPassword} onOpenChange={(open) => { if (!open) { setResetError(null); setShowResetPassword(false) } }}>
        <AlertDialogContent className="rounded border-zinc-200 bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="uppercase font-black tracking-tight">Reset Password?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              This will reset the password for <span className="font-bold text-zinc-900">{user.name || user.email}</span> to the system default and invalidate all of their active sessions.
            </AlertDialogDescription>
            {resetError && (
              <p className="text-xs text-red-600 mt-1">{resetError}</p>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded border-zinc-200 uppercase text-[10px] font-black">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                handleReset()
              }}
              className="rounded bg-primary hover:bg-[#0070d9] text-white uppercase text-[10px] font-black"
              disabled={resetPasswordMutation.isPending}
            >
              {resetPasswordMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : <KeyRound className="h-3 w-3 mr-2" />}
              Reset Password
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent className="rounded border-zinc-200 bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="uppercase font-black tracking-tight">Deactivate Access?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              This will set <span className="font-bold text-zinc-900">{user.email}</span> to <span className="font-bold text-red-600">SUSPENDED</span>. They will lose all system access immediately. This is a soft-delete and can be reverted by an admin.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded border-zinc-200 uppercase text-[10px] font-black">Hold on</AlertDialogCancel>
            <AlertDialogAction 
              onClick={(e) => {
                e.preventDefault()
                handleDelete()
              }}
              className="rounded bg-red-600 hover:bg-red-700 text-white uppercase text-[10px] font-black"
              disabled={updateUserMutation.isPending}
            >
              {updateUserMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : <Trash2 className="h-3 w-3 mr-2" />}
              Confirm Suspension
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
