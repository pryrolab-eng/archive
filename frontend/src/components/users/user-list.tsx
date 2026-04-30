import * as React from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { User } from "@/lib/types"
import { cn } from "@/lib/utils"
import { UserActions } from "./user-actions"
import { UserAvatar } from "./user-avatar"

interface UserListProps {
  data: User[]
  onViewMember?: (user: User) => void
}

export function UserList({ data, onViewMember }: UserListProps) {
  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="h-12 w-12 rounded bg-zinc-50 flex items-center justify-center border border-zinc-100 mb-4">
          <span className="text-zinc-400 text-xl font-bold">?</span>
        </div>
        <h3 className="text-zinc-900 font-bold">No members found</h3>
        <p className="text-zinc-500 text-sm mt-1">Try adjusting your search query.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col border border-zinc-100 rounded bg-white shadow-sm overflow-hidden">
      {data.map((user, index) => (
        <div 
          key={user.id}
          className={cn(
            "group flex items-center gap-4 p-4 hover:bg-zinc-50/50 transition-all",
            index !== data.length - 1 && "border-b border-zinc-100/50"
          )}
        >
          {/* Selection Checkbox */}
          <div className="flex items-center">
            <Checkbox className="rounded h-4 w-4" />
          </div>

          {/* User Primary Info */}
          <div 
            className="flex items-center gap-4 flex-1 cursor-pointer group/info"
            onClick={() => onViewMember?.(user)}
          >
            <div className="relative">
              <UserAvatar 
                user={user} 
                className="h-10 w-10 border border-zinc-200 group-hover/info:border-zinc-400 transition-colors" 
              />
              <div className={cn(
                "absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded border-2 border-white ring-1",
                user.status === "ACTIVE" ? "bg-emerald-500 ring-emerald-500/10" : "bg-red-400 ring-red-400/10"
              )} />
            </div>
            
            <div className="flex flex-col">
              <span className="text-sm font-bold text-zinc-900 group-hover/info:underline underline-offset-4 decoration-zinc-300 transition-all">
                {user.name}
              </span>
              <span className="text-xs text-zinc-500 font-medium whitespace-nowrap overflow-hidden text-ellipsis max-w-[150px] md:max-w-none">
                {user.email}
              </span>
            </div>
          </div>

          {/* User Secondary Metadata */}
          <div className="flex items-center gap-6 lg:gap-12">
            {/* Role & 2FA Info */}
            <div className="hidden sm:flex flex-col items-end min-w-[100px] lg:min-w-[120px]">
              <span className="text-xs font-bold text-zinc-900">{user.role}</span>
              {user.departmentId && user.department?.name && (
                <span className="text-[9px] font-bold text-blue-700 bg-blue-50 px-1 border border-blue-100 uppercase mt-0.5">
                  {user.department.name}
                </span>
              )}
              {user.twoFactorEnabled ? (
                <span className="text-[9px] font-bold text-amber-600 bg-amber-50 px-1 border border-amber-100 uppercase mt-0.5">2FA Enabled</span>
              ) : (
                <span className="text-[10px] text-zinc-400 font-medium uppercase tracking-wider mt-0.5">Role</span>
              )}
            </div>

            {/* Status & Joined stack */}
            <div className="hidden md:flex flex-col items-end min-w-[100px] lg:min-w-[140px]">
              <div className={cn(
                "text-[10px] font-bold px-2 py-0.5 rounded border inline-block mb-1",
                user.status === "ACTIVE" 
                  ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                  : "bg-zinc-50 text-zinc-600 border-zinc-200 text-zinc-500"
              )}>
                {user.status}
              </div>
              <span className="text-[10px] text-zinc-400 font-medium whitespace-nowrap">Joined {user.createdAt.split(',')[0]}</span>
            </div>

            {/* Actions */}
            <div className="flex items-center">
              <UserActions 
                user={user} 
                onViewProfile={() => onViewMember?.(user)} 
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
