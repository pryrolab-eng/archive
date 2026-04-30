"use client"

import * as React from "react"
import { 
  Building2, 
  CircleDot, 
  Calendar, 
  User as UserIcon, 
  Activity, 
  ShieldCheck, 
  Mail, 
  FileText,
  MoreHorizontal,
  ExternalLink,
  Lock,
  History
} from "lucide-react"
import { User } from "@/lib/types"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { useUserPermissions, useTogglePermission, SystemPermission } from "@/hooks/use-permissions"
import { useUpdateUser, useUsers } from "@/hooks/use-users"
import { useRoles } from "@/hooks/use-roles"
import { useDepartments, useAddDepartmentMember, useRemoveDepartmentMember } from "@/hooks/use-departments"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Loader2 } from "lucide-react"
import { PERMISSIONS_CONFIG } from "@/lib/permissions-data"
import { useUserAuditLogs } from "@/hooks/use-audit"
import { ActivityItem } from "@/components/audit/activity-item"
import { UserAvatar } from "./user-avatar"
import { useToast } from "@/hooks/use-toast"

interface UserDetailPanelProps {
  user: User
  isAdmin?: boolean // To check if current user can edit
}

export function UserDetailPanel({ user, isAdmin = true }: UserDetailPanelProps) {
  const { data: userPermissions = [], isLoading: loadingPerms } = useUserPermissions(user.id)
  const { data: roles = [] } = useRoles()
  const { data: departments = [] } = useDepartments()
  const { data: auditLogs = [], isLoading: loadingAudit } = useUserAuditLogs(user.id)
  const togglePermission = useTogglePermission()
  const updateUser = useUpdateUser()
  const addMember = useAddDepartmentMember()
  const removeMember = useRemoveDepartmentMember()
  const { emitToast } = useToast()

  const [selectedRole, setSelectedRole] = React.useState(user.roleId || "")
  const [selectedDepartment, setSelectedDepartment] = React.useState(user.departmentId || "")
  const [userName, setUserName] = React.useState(user.name || "")

  React.useEffect(() => {
    setSelectedRole(user.roleId || "")
    setSelectedDepartment(user.departmentId || "")
    setUserName(user.name || "")
  }, [user])

  const handleToggle = (permission: SystemPermission, currentHas: boolean) => {
    togglePermission.mutate({
      userId: user.id,
      permission,
      action: currentHas ? 'revoke' : 'grant'
    })
  }

  const handleSave = async () => {
    try {
      await updateUser.mutateAsync({
        id: user.id,
        name: userName,
        roleId: selectedRole
      })

      // Handle department change
      const prevDeptId = user.departmentId || ""
      if (selectedDepartment !== prevDeptId) {
        if (selectedDepartment) {
          await addMember.mutateAsync({ departmentId: selectedDepartment, userId: user.id })
        } else if (prevDeptId) {
          await removeMember.mutateAsync({ departmentId: prevDeptId, userId: user.id })
        }
      }

      emitToast({ name: "Changes saved", message: `${userName || user.email} has been updated successfully.` })
    } catch (error) {
      console.error("Failed to save changes:", error)
      emitToast({ name: "Save failed", message: "Could not save changes. Please try again." })
    }
  }

  const roleName = roles.find(r => r.id === selectedRole)?.name || user.role

  return (
    <div className="flex flex-col h-full bg-white overflow-y-auto custom-scrollbar">
      {/* Top Banner / Hero region */}
      <div className="h-32 bg-zinc-50 border-b border-zinc-100 relative shrink-0">
        <div className="absolute -bottom-8 left-8">
          <UserAvatar 
            user={user} 
            size="xl" 
            className="border-white shadow-sm" 
          />
        </div>
      </div>

      {/* Profile Header Block */}
      <div className="pt-12 px-8 pb-6 border-b border-zinc-100 shrink-0">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-2xl font-bold text-zinc-950 tracking-tight">{user.name}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-sm font-medium text-zinc-500">{roleName}</span>
              <span className="text-zinc-300">•</span>
              <div className="flex items-center gap-1.5">
                <div className={cn(
                  "h-1.5 w-1.5 rounded ring-[3px]",
                  user.status === "ACTIVE" ? "bg-emerald-500 ring-emerald-500/10" : "bg-zinc-400 ring-zinc-400/10"
                )} />
                <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">{user.status}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="p-2 text-zinc-400 hover:text-zinc-900 border border-zinc-100 rounded bg-zinc-50/50 hover:bg-white transition-all shadow-sm">
              <Mail className="h-4 w-4" />
            </button>
            <button className="p-2 text-zinc-400 hover:text-zinc-900 border border-zinc-100 rounded bg-zinc-50/50 hover:bg-white transition-all shadow-sm">
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="px-8 py-8 flex flex-col gap-10">
        {/* Core Attributes Selection */}
        <section>
          <h3 className="text-[11px] font-bold text-zinc-400 uppercase tracking-[0.1em] mb-4">Member Details</h3>
          <div className="grid grid-cols-1 gap-y-4">
            <Attribute icon={Mail} label="Email address" value={user.email} isLink />
            <div className="flex items-center justify-between group py-1">
              <div className="flex items-center gap-3 text-zinc-400">
                <UserIcon className="h-4 w-4" strokeWidth={1.5} />
                <span className="text-sm font-medium text-zinc-500">System Role</span>
              </div>
              {isAdmin ? (
                <Select value={selectedRole} onValueChange={setSelectedRole}>
                  <SelectTrigger className="h-7 w-[180px] rounded border-zinc-200 text-xs font-bold">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent className="rounded border-zinc-200">
                    {roles.map((r) => (
                      <SelectItem key={r.id} value={r.id} className="text-xs font-bold uppercase">
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <span className="text-sm font-bold text-zinc-900">{roleName}</span>
              )}
            </div>
            <div className="flex items-center justify-between group py-1">
              <div className="flex items-center gap-3 text-zinc-400">
                <Building2 className="h-4 w-4" strokeWidth={1.5} />
                <span className="text-sm font-medium text-zinc-500">Department</span>
              </div>
              {isAdmin ? (
                <Select value={selectedDepartment || "none"} onValueChange={(v) => setSelectedDepartment(v === "none" ? "" : v)}>
                  <SelectTrigger className="h-7 w-[180px] rounded border-zinc-200 text-xs font-bold">
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent className="rounded border-zinc-200">
                    <SelectItem value="none" className="text-xs font-bold">None</SelectItem>
                    {departments.map((d) => (
                      <SelectItem key={d.id} value={d.id} className="text-xs font-bold">
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <span className="text-sm font-bold text-zinc-900">
                  {departments.find(d => d.id === selectedDepartment)?.name ?? "—"}
                </span>
              )}
            </div>
            <Attribute icon={Calendar} label="Member Since" value={user.createdAt} />            <Attribute icon={ShieldCheck} label="Account Security" value={user.twoFactorEnabled ? "2FA Active" : "Disabled"} status={user.twoFactorEnabled ? "success" : "warning"} />
            <Attribute icon={Lock} label="User ID" value={user.id} isMono />
          </div>
        </section>

        {/* System Permissions Section */}
        {isAdmin && (
          <section className="bg-zinc-50/50 -mx-8 px-8 py-8 border-y border-zinc-100">
            <h3 className="text-[11px] font-bold text-zinc-400 uppercase tracking-[0.1em] mb-6 flex items-center gap-2">
              <ShieldCheck className="h-3.5 w-3.5" /> System Permissions
            </h3>
            <div className="flex flex-col gap-5">
              {PERMISSIONS_CONFIG.map((pm) => {
                const hasPerm = userPermissions.includes(pm.key)
                return (
                  <div key={pm.key} className="flex items-start justify-between gap-4">
                    <div className="flex flex-col gap-0.5">
                      <label htmlFor={pm.key} className="text-sm font-bold text-zinc-900 cursor-pointer">
                        {pm.label}
                      </label>
                      <p className="text-xs text-zinc-500 leading-normal max-w-[340px]">
                        {pm.desc}
                      </p>
                    </div>
                    <Checkbox 
                      id={pm.key}
                      checked={hasPerm}
                      disabled={loadingPerms || togglePermission.isPending}
                      onCheckedChange={() => handleToggle(pm.key, hasPerm)}
                      className="mt-1 border-zinc-300 data-[state=checked]:bg-primary data-[state=checked]:border-primary rounded h-5 w-5 text-white"
                    />
                  </div>
                )
              })}
            </div>
            {loadingPerms && (
               <p className="text-[10px] font-bold text-zinc-400 mt-4 animate-pulse">Synchronizing permissions...</p>
            )}
          </section>
        )}

        {/* Account Activity Timeline */}
        <section>
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-[11px] font-bold text-zinc-400 uppercase tracking-[0.1em]">Recent Activity</h3>
            <button className="text-[10px] font-bold text-primary hover:underline flex items-center gap-1">
              <History className="h-3 w-3" /> View Full History
            </button>
          </div>
          <div className="flex flex-col gap-6 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-px before:bg-zinc-100">
            {loadingAudit ? (
              <p className="text-[10px] font-bold text-zinc-400 animate-pulse px-4">Loading activity trail...</p>
            ) : auditLogs.length > 0 ? (
              auditLogs.map((log) => (
                <ActivityItem 
                  key={log.id}
                  action={log.action}
                  title={log.action.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase())}
                  subtitle={log.details?.message || `Performed ${log.action.toLowerCase().replace(/_/g, ' ')}`}
                  time={log.createdAt}
                  user={log.user || "System"}
                />
              ))
            ) : (
              <p className="text-[10px] font-bold text-zinc-400 px-4">No recent activity recorded.</p>
            )}
          </div>
        </section>
      </div>

      {/* Footer Actions */}
      <div className="mt-auto px-8 py-6 border-t border-zinc-100 flex items-center justify-between bg-zinc-50/30">
        <button className="text-xs font-bold text-red-500 hover:text-red-600 transition-colors">
          Deactivate Member
        </button>
        <div className="flex items-center gap-3">
          <button 
            type="button"
            className="px-4 py-2 text-xs font-bold text-zinc-600 hover:text-zinc-950 transition-colors"
          >
            Cancel
          </button>
          <button 
            onClick={handleSave}
            disabled={updateUser.isPending}
            className="px-6 py-2 text-xs font-bold text-white bg-primary hover:bg-[#0070d9] transition-all rounded shadow-premium flex items-center gap-2"
          >
            {updateUser.isPending && <Loader2 className="h-3 w-3 animate-spin" />}
            Save Changes
          </button>
        </div>
      </div>
    </div>
  )
}

function Attribute({ icon: Icon, label, value, isLink, isMono, status }: any) {
  return (
    <div className="flex items-center justify-between group py-1">
      <div className="flex items-center gap-3 text-zinc-400">
        <Icon className="h-4 w-4" strokeWidth={1.5} />
        <span className="text-sm font-medium text-zinc-500">{label}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className={cn(
          "text-sm font-bold text-zinc-900",
          isLink && "underline underline-offset-4 decoration-zinc-200 hover:text-primary cursor-pointer",
          isMono && "font-mono text-xs text-zinc-500",
          status === "success" && "text-emerald-600",
          status === "warning" && "text-amber-600"
        )}>
          {value}
        </span>
        {isLink && <ExternalLink className="h-3 w-3 text-zinc-300 opacity-0 group-hover:opacity-100 transition-opacity" />}
      </div>
    </div>
  )
}
