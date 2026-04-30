import React, { useState } from "react"
import { useDepartments, useCreateDepartment, useUpdateDepartment, useDeleteDepartment } from "@/hooks/use-departments"
import { useRoles } from "@/hooks/use-roles"
import { Department } from "@/lib/types"
import { PermissionGuard } from "@/components/auth/permission-guard"

import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, Plus, Pencil, Trash2, Building2 } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface DepartmentFormState {
  name: string
  description: string
  defaultRoleId: string
}

const emptyForm: DepartmentFormState = { name: "", description: "", defaultRoleId: "" }

export function DepartmentsSettings() {
  const { data: departments = [], isLoading } = useDepartments()
  const { data: roles = [] } = useRoles()
  const createDepartment = useCreateDepartment()
  const updateDepartment = useUpdateDepartment()
  const deleteDepartment = useDeleteDepartment()

  const [createOpen, setCreateOpen] = useState(false)
  const [editDept, setEditDept] = useState<Department | null>(null)
  const [deleteDept, setDeleteDept] = useState<Department | null>(null)
  const [form, setForm] = useState<DepartmentFormState>(emptyForm)
  const [conflictError, setConflictError] = useState("")

  const openCreate = () => {
    setForm(emptyForm)
    setConflictError("")
    setCreateOpen(true)
  }

  const openEdit = (dept: Department) => {
    setForm({
      name: dept.name,
      description: dept.description ?? "",
      defaultRoleId: dept.defaultRoleId ?? "",
    })
    setConflictError("")
    setEditDept(dept)
  }

  const handleCreate = async () => {
    setConflictError("")
    try {
      await createDepartment.mutateAsync({
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        defaultRoleId: form.defaultRoleId || undefined,
      })
      setCreateOpen(false)
      setForm(emptyForm)
    } catch (e: any) {
      if (e.response?.status === 409) {
        setConflictError("A department with this name already exists.")
      }
    }
  }

  const handleUpdate = async () => {
    if (!editDept) return
    setConflictError("")
    try {
      await updateDepartment.mutateAsync({
        id: editDept.id,
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        defaultRoleId: form.defaultRoleId || null,
      })
      setEditDept(null)
      setForm(emptyForm)
    } catch (e: any) {
      if (e.response?.status === 409) {
        setConflictError("A department with this name already exists.")
      }
    }
  }

  const handleDelete = async () => {
    if (!deleteDept) return
    await deleteDepartment.mutateAsync(deleteDept.id)
    setDeleteDept(null)
  }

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
    <>
      <Card className="rounded border-zinc-200">
        <CardHeader className="flex flex-col items-start justify-between gap-3 border-b border-zinc-100 pb-4 sm:flex-row">
          <div>
            <CardTitle className="text-xl font-semibold">Departments</CardTitle>
            <CardDescription>
              Manage organizational departments and their members.
            </CardDescription>
          </div>
          <PermissionGuard permissions="DEPARTMENT_CREATE">
            <Button
              onClick={openCreate}
              size="sm"
              className="rounded bg-primary text-white hover:bg-[#0070d9] h-9 px-4 whitespace-nowrap flex items-center gap-2"
            >
              <Plus className="h-4 w-4" /> New Department
            </Button>
          </PermissionGuard>
        </CardHeader>

        <CardContent className="p-0">
          {departments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-zinc-400">
              <Building2 className="h-10 w-10 mb-3 opacity-30" />
              <p className="text-sm font-medium">No departments yet.</p>
              <p className="text-xs mt-1">Create one to start organizing your team.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/50">
                  <th className="text-left px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Name</th>
                  <th className="text-left px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Description</th>
                  <th className="text-left px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Members</th>
                  <th className="text-left px-6 py-3 text-[10px] font-bold uppercase tracking-widest text-zinc-400">Created</th>
                  <th className="px-6 py-3" />
                </tr>
              </thead>
              <tbody>
                {departments.map((dept) => (
                  <tr key={dept.id} className="border-b border-zinc-100 hover:bg-zinc-50/50 transition-colors">
                    <td className="px-6 py-4 font-semibold text-zinc-900">{dept.name}</td>
                    <td className="px-6 py-4 text-zinc-500 text-xs max-w-[200px] truncate">
                      {dept.description || "—"}
                    </td>
                    <td className="px-6 py-4 text-zinc-600 text-xs font-medium">
                      {dept._count?.users ?? 0}
                    </td>
                    <td className="px-6 py-4 text-zinc-400 text-xs">
                      {new Date(dept.createdAt).toLocaleDateString("en-GB", {
                        day: "2-digit", month: "short", year: "numeric",
                      })}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 justify-end">
                        <PermissionGuard permissions="DEPARTMENT_UPDATE">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 hover:bg-zinc-100"
                            onClick={() => openEdit(dept)}
                          >
                            <Pencil className="h-3.5 w-3.5 text-zinc-400" />
                          </Button>
                        </PermissionGuard>
                        <PermissionGuard permissions="DEPARTMENT_DELETE">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 hover:bg-red-50"
                            onClick={() => setDeleteDept(dept)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-400" />
                          </Button>
                        </PermissionGuard>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="rounded sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Department</DialogTitle>
            <DialogDescription>Add a new organizational department.</DialogDescription>
          </DialogHeader>
          <DepartmentForm
            form={form}
            onChange={setForm}
            roles={roles}
            conflictError={conflictError}
          />
          <DialogFooter>
            <Button variant="outline" className="rounded" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!form.name.trim() || createDepartment.isPending}
              className="rounded bg-primary text-white hover:bg-[#0070d9]"
            >
              {createDepartment.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editDept} onOpenChange={(open) => { if (!open) setEditDept(null) }}>
        <DialogContent className="rounded sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Department</DialogTitle>
            <DialogDescription>Update department details.</DialogDescription>
          </DialogHeader>
          <DepartmentForm
            form={form}
            onChange={setForm}
            roles={roles}
            conflictError={conflictError}
          />
          <DialogFooter>
            <Button variant="outline" className="rounded" onClick={() => setEditDept(null)}>
              Cancel
            </Button>
            <Button
              onClick={handleUpdate}
              disabled={!form.name.trim() || updateDepartment.isPending}
              className="rounded bg-primary text-white hover:bg-[#0070d9]"
            >
              {updateDepartment.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteDept} onOpenChange={(open) => { if (!open) setDeleteDept(null) }}>
        <AlertDialogContent className="rounded border-zinc-200 bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="uppercase font-black tracking-tight">Delete Department?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              This will permanently delete{" "}
              <span className="font-bold text-zinc-900">{deleteDept?.name}</span>.
              All members will be unassigned from this department.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded border-zinc-200 uppercase text-[10px] font-black">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleDelete() }}
              disabled={deleteDepartment.isPending}
              className="rounded bg-red-600 hover:bg-red-700 text-white uppercase text-[10px] font-black"
            >
              {deleteDepartment.isPending ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : <Trash2 className="h-3 w-3 mr-2" />}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function DepartmentForm({
  form,
  onChange,
  roles,
  conflictError,
}: {
  form: DepartmentFormState
  onChange: (f: DepartmentFormState) => void
  roles: { id: string; name: string }[]
  conflictError: string
}) {
  return (
    <div className="space-y-4 py-2">
      <div className="space-y-1.5">
        <Label className="text-xs font-bold uppercase text-zinc-500">Name *</Label>
        <Input
          value={form.name}
          onChange={(e) => onChange({ ...form, name: e.target.value })}
          placeholder="e.g. Engineering"
          className="rounded h-9"
        />
        {conflictError && (
          <p className="text-xs text-red-600">{conflictError}</p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-bold uppercase text-zinc-500">Description</Label>
        <Input
          value={form.description}
          onChange={(e) => onChange({ ...form, description: e.target.value })}
          placeholder="Optional description"
          className="rounded h-9"
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs font-bold uppercase text-zinc-500">Default Role</Label>
        <Select
          value={form.defaultRoleId || "none"}
          onValueChange={(v) => onChange({ ...form, defaultRoleId: v === "none" ? "" : v })}
        >
          <SelectTrigger className="h-9 rounded border-zinc-200 text-xs">
            <SelectValue placeholder="None" />
          </SelectTrigger>
          <SelectContent className="rounded border-zinc-200">
            <SelectItem value="none" className="text-xs">None</SelectItem>
            {roles.map((r) => (
              <SelectItem key={r.id} value={r.id} className="text-xs font-bold uppercase">
                {r.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
