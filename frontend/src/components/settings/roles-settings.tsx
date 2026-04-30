import React, { useState, useEffect } from "react"
import { useRoles, useCreateRole, useUpdateRole, useDeleteRole, useSetRolePermissions, Role } from "@/hooks/use-roles"
import { PERMISSIONS_CONFIG } from "@/lib/permissions-data"
import type { SystemPermission } from "@/lib/types"

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Loader2, Plus, ShieldCheck, Trash2 } from "lucide-react"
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

export function RolesSettings() {
  const { data: roles = [], isLoading } = useRoles()
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null)

  // Track the raw roles to auto-select the first one if possible
  useEffect(() => {
    if (!selectedRoleId && roles.length > 0) {
      setSelectedRoleId(roles[0].id)
    }
  }, [roles, selectedRoleId])

  const selectedRole = roles.find((r) => r.id === selectedRoleId)

  if (isLoading) {
    return (
      <Card className="rounded border-zinc-200">
        <CardContent className="p-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-zinc-400" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="rounded border-zinc-200">
      <CardHeader className="flex flex-col items-start justify-between gap-3 border-b border-zinc-100 pb-4 sm:flex-row">
        <div>
          <CardTitle className="text-xl font-semibold">Roles & Permissions</CardTitle>
          <CardDescription>
            Manage roles and their system-wide permissions. Users mapped to these roles will inherit their access.
          </CardDescription>
        </div>
        <CreateRoleButton />
      </CardHeader>

      <div className="flex flex-col md:flex-row min-h-[500px]">
        {/* Roles List Sidebar */}
        <div className="w-full md:w-1/3 border-r border-zinc-100 bg-zinc-50/30 flex flex-col">
          {roles.map((role) => (
            <button
              key={role.id}
              onClick={() => setSelectedRoleId(role.id)}
              className={`flex flex-col items-start px-4 py-3 border-b border-zinc-100 transition-colors text-left ${
                selectedRoleId === role.id ? "bg-white border-l-2 border-l-primary" : "hover:bg-zinc-50"
              }`}
            >
              <span className={`text-sm font-semibold ${selectedRoleId === role.id ? "text-primary" : "text-zinc-700"}`}>
                {role.name}
              </span>
              {role.description && (
                <span className="text-xs text-zinc-500 mt-0.5 line-clamp-1">{role.description}</span>
              )}
            </button>
          ))}
          {roles.length === 0 && (
            <div className="p-4 text-xs text-zinc-500 text-center mt-4">No roles configured.</div>
          )}
        </div>

        {/* Role Detail View */}
        <div className="w-full md:w-2/3 p-6 flex flex-col bg-white overflow-y-auto max-h-[800px] custom-scrollbar">
          {selectedRole ? (
            <RoleDetailPanel role={selectedRole} />
          ) : (
            <div className="flex-1 flex items-center justify-center text-zinc-400 text-sm">
              Select or create a role to manage its permissions.
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

function CreateRoleButton() {
  const [isCreating, setIsCreating] = useState(false)
  const [name, setName] = useState("")
  const [desc, setDesc] = useState("")
  const createRole = useCreateRole()

  const handleCreate = async () => {
    if (!name.trim()) return
    await createRole.mutateAsync({ name: name.trim().toUpperCase(), description: desc.trim() })
    setIsCreating(false)
    setName("")
    setDesc("")
  }

  if (isCreating) {
    return (
      <div className="flex items-center gap-2">
        <Input 
          placeholder="Role Name (e.g. EDITOR)" 
          value={name} 
          onChange={(e) => setName(e.target.value)} 
          className="h-9 text-xs rounded w-40 bg-zinc-50 border-zinc-200" 
        />
        <Button size="sm" onClick={handleCreate} disabled={createRole.isPending} className="h-9 rounded bg-primary text-white hover:bg-[#0070d9] border-none">
          {createRole.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}
        </Button>
        <Button size="sm" variant="outline" onClick={() => setIsCreating(false)} className="h-9 rounded px-3 border-zinc-200 hover:bg-zinc-50 text-zinc-600">
          Cancel
        </Button>
      </div>
    )
  }

  return (
    <Button 
      onClick={() => setIsCreating(true)} 
      size="sm" 
      className="rounded bg-primary text-white hover:bg-[#0070d9] h-9 px-4 whitespace-nowrap flex items-center gap-2"
    >
      <Plus className="h-4 w-4" /> New Role
    </Button>
  )
}

function RoleDetailPanel({ role }: { role: Role }) {
  const updateRole = useUpdateRole()
  const deleteRole = useDeleteRole()
  const setPermissions = useSetRolePermissions()

  const [name, setName] = useState(role.name)
  const [desc, setDesc] = useState(role.description ?? "")
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  
  // Track selected permissions locally before saving
  const [selectedPerms, setSelectedPerms] = useState<SystemPermission[]>([])

  useEffect(() => {
    setName(role.name)
    setDesc(role.description ?? "")
    setSelectedPerms(role.permissions.map(rp => rp.permission) || [])
  }, [role])

  const handleSaveMetadata = async () => {
    await updateRole.mutateAsync({ id: role.id, name, description: desc })
  }

  const handleDelete = async () => {
    await deleteRole.mutateAsync(role.id)
    setShowDeleteConfirm(false)
  }

  const handleSavePermissions = async () => {
    await setPermissions.mutateAsync({ id: role.id, permissions: selectedPerms })
  }

  const handleToggle = (permission: SystemPermission, checked: boolean) => {
    setSelectedPerms(prev => {
      if (checked) return [...prev, permission]
      return prev.filter(p => p !== permission)
    })
  }

  // Group permissions logically by prefix (e.g. DOCUMENT, USER, ROLE)
  const groupedPermissions = PERMISSIONS_CONFIG.reduce((acc, curr) => {
    const groupName = curr.key.split('_')[0]
    if (!acc[groupName]) acc[groupName] = []
    acc[groupName].push(curr)
    return acc
  }, {} as Record<string, typeof PERMISSIONS_CONFIG>)

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      
      {/* Settings Header */}
      <div className="space-y-4 pb-6 border-b border-zinc-100">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-zinc-900 border-l-2 border-primary pl-2 -ml-2">
            Role Profile
          </h3>
          <Button variant="outline" size="sm" onClick={() => setShowDeleteConfirm(true)} className="text-red-600 border-red-100 hover:bg-red-50 h-8 rounded">
            <Trash2 className="h-3 w-3 mr-1.5" /> Delete
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs uppercase text-zinc-500 font-bold tracking-wider">Role Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={handleSaveMetadata} className="rounded h-9 bg-zinc-50 font-mono text-sm uppercase" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase text-zinc-500 font-bold tracking-wider">Description</Label>
            <Input value={desc} onChange={(e) => setDesc(e.target.value)} onBlur={handleSaveMetadata} className="rounded h-9 bg-zinc-50 text-sm" placeholder="Optional brief description" />
          </div>
        </div>
      </div>

      {/* Permission Matrix */}
      <div className="space-y-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-zinc-900 font-semibold">
            <ShieldCheck className="h-4 w-4" /> Permission Matrix
          </div>
          <Button 
            onClick={handleSavePermissions} 
            disabled={setPermissions.isPending} 
            size="sm" 
            className="rounded h-8 bg-primary text-white hover:bg-[#0070d9]"
          >
            {setPermissions.isPending && <Loader2 className="h-3 w-3 mr-1.5 animate-spin" />}
            Save Permissions
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-8">
          {Object.entries(groupedPermissions).map(([group, perms]) => (
            <div key={group} className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-widest text-zinc-400 border-b border-zinc-100 pb-1 mb-3">
                {group} Management
              </h4>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {perms.map(pm => {
                  const isChecked = selectedPerms.includes(pm.key)
                  return (
                    <div 
                      key={pm.key} 
                      className={`flex items-start gap-3 p-3 border transition-colors ${isChecked ? "border-zinc-300 bg-zinc-50" : "border-zinc-100 hover:border-zinc-200"}`}
                    >
                      <Checkbox 
                        id={`${role.id}-${pm.key}`}
                        checked={isChecked}
                        onCheckedChange={(c) => handleToggle(pm.key, c as boolean)}
                        className="mt-1 data-[state=checked]:bg-primary data-[state=checked]:border-primary rounded border-zinc-300" 
                      />
                      <div className="flex-1 space-y-1">
                        <Label 
                          htmlFor={`${role.id}-${pm.key}`}
                          className="text-sm font-semibold cursor-pointer text-zinc-900 block"
                        >
                          {pm.label}
                        </Label>
                        <p className="text-xs text-zinc-500 leading-relaxed">
                          {pm.desc}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-4 border-t border-zinc-100 flex justify-end">
        <Button 
          onClick={handleSavePermissions} 
          disabled={setPermissions.isPending} 
          className="rounded bg-primary text-white hover:bg-[#0070d9] px-8"
        >
          {setPermissions.isPending && <Loader2 className="h-3 w-3 mr-1.5 animate-spin" />}
          Apply Role Permissions
        </Button>
      </div>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent className="rounded border-zinc-200 bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="uppercase font-black tracking-tight">Delete Role?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              This will permanently delete the role{" "}
              <span className="font-bold text-zinc-900">{role.name}</span>.
              All users assigned to this role will lose their inherited permissions.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded border-zinc-200 uppercase text-[10px] font-black">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleDelete(); }}
              disabled={deleteRole.isPending}
              className="rounded bg-red-600 hover:bg-red-700 text-white uppercase text-[10px] font-black"
            >
              {deleteRole.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : <Trash2 className="h-3 w-3 mr-2" />}
              Delete Role
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
