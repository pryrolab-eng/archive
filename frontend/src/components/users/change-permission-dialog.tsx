"use client"

import * as React from "react"
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { User } from "@/lib/types"
import { api } from "@/lib/api"
import { Loader2, ShieldCheck, ShieldAlert } from "lucide-react"

import { PERMISSIONS_CONFIG } from "@/lib/permissions-data"

interface ChangePermissionDialogProps {
  user: User
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function ChangePermissionDialog({ user, open, onOpenChange, onSuccess }: ChangePermissionDialogProps) {
  const [currentPermissions, setCurrentPermissions] = React.useState<string[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSaving, setIsSaving] = React.useState(false)

  React.useEffect(() => {
    if (open) {
      setIsLoading(true)
      api.get(`/users/${user.id}/permissions`)
        .then(res => {
          setCurrentPermissions(res.data)
        })
        .catch(err => console.error("Failed to fetch permissions:", err))
        .finally(() => setIsLoading(false))
    }
  }, [user.id, open])

  const handleToggle = (permId: string) => {
    setCurrentPermissions(prev => 
      prev.includes(permId) ? prev.filter(p => p !== permId) : [...prev, permId]
    )
  }

  const handleSave = async () => {
    setIsSaving(true)
    try {
      // Fetch fresh state to compare and apply diff
      const res = await api.get(`/users/${user.id}/permissions`)
      const serverPerms = res.data as string[]
      
      const toGrant = currentPermissions.filter(p => !serverPerms.includes(p))
      const toRevoke = serverPerms.filter(p => !currentPermissions.includes(p))

      await Promise.all([
        ...toGrant.map(p => api.post(`/users/${user.id}/permissions/${p}`)),
        ...toRevoke.map(p => api.delete(`/users/${user.id}/permissions/${p}`))
      ])

      onSuccess()
      onOpenChange(false)
    } catch (err) {
      console.error("Failed to update permissions:", err)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] rounded border-zinc-200">
        <DialogHeader>
          <DialogTitle className="text-xl font-black uppercase tracking-tight flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-primary" />
            System Permissions
          </DialogTitle>
          <DialogDescription className="sr-only">
            Configure detailed system permissions and access overrides for this user.
          </DialogDescription>
        </DialogHeader>

        <div className="py-2">
          <p className="text-xs text-zinc-500 mb-6 bg-zinc-50 border border-zinc-100 p-3 italic">
            Assign specific capability flags to <span className="font-bold text-zinc-900">{user.name || user.email}</span>. These override role-based defaults for granular control.
          </p>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-3">
              <Loader2 className="h-6 w-6 animate-spin text-zinc-300" />
              <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-widest">Loading ACL State...</span>
            </div>
          ) : (
            <div className="custom-scrollbar-thin space-y-4 max-h-[60vh] overflow-y-auto pr-2">
              {PERMISSIONS_CONFIG.map((perm) => (
                <div 
                  key={perm.key} 
                  className="flex items-start space-x-3 space-y-0 group cursor-pointer"
                  onClick={() => handleToggle(perm.key)}
                >
                  <Checkbox 
                    id={perm.key} 
                    checked={currentPermissions.includes(perm.key)}
                    className="mt-1 rounded data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                  />
                  <div className="flex flex-col">
                    <label 
                      htmlFor={perm.key}
                      className="text-sm font-bold leading-none cursor-pointer group-hover:text-primary transition-colors"
                    >
                      {perm.label}
                    </label>
                    <p className="text-[11px] text-zinc-500 mt-1">{perm.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <DialogFooter className="pt-6 border-t border-zinc-100 mt-4">
          <Button 
            variant="outline" 
            onClick={() => onOpenChange(false)}
            className="rounded border-zinc-200 text-[10px] font-black uppercase"
          >
            Cancel
          </Button>
          <Button 
            disabled={isLoading || isSaving}
            onClick={handleSave}
            className="rounded bg-primary text-white hover:bg-[#0070d9] text-[10px] font-black uppercase flex items-center gap-2 px-8"
          >
            {isSaving && <Loader2 className="h-3 w-3 animate-spin" />}
            Provision Permissions
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
