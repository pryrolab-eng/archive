"use client"

import { ColumnDef } from "@tanstack/react-table"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { User } from "@/lib/types"
import { UserActions } from "./user-actions"
import { cn } from "@/lib/utils"
import { UserAvatar } from "./user-avatar"

export const columns: ColumnDef<User>[] = [
  {
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={
          table.getIsAllPageRowsSelected() ||
          (table.getIsSomePageRowsSelected() && "indeterminate")
        }
        onCheckedChange={(value: any) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onCheckedChange={(value: any) => row.toggleSelected(!!value)}
        aria-label="Select row"
      />
    ),
    enableSorting: false,
    enableHiding: false,
  },
  {
    accessorKey: "name",
    header: "Full name",
    cell: ({ row, table }) => {
      const user = row.original
      const meta = table.options.meta as any
      return (
        <div 
          className="flex items-center gap-3 cursor-pointer group/name"
          onClick={() => meta?.onViewMember?.(user)}
        >
          <UserAvatar user={user} size="sm" className="group-hover/name:border-zinc-400 transition-colors" />
          <span className="font-bold text-zinc-900 group-hover/name:underline underline-offset-4 decoration-zinc-300 transition-all">
            {user.name ?? user.email.split('@')[0]}
          </span>
        </div>
      )
    },
  },
  {
    accessorKey: "email",
    header: "@ Email",
    cell: ({ row }) => (
      <span className="text-zinc-500 font-medium underline underline-offset-4 decoration-zinc-200 hover:text-zinc-900 transition-colors cursor-pointer">
        {row.getValue("email")}
      </span>
    ),
  },
  {
    accessorKey: "role",
    header: "Role",
    cell: ({ row }) => {
      const user = row.original
      return (
        <div className="flex flex-col gap-1">
          <span className="text-zinc-600 font-medium">{row.getValue("role")}</span>
          {user.departmentId && user.department?.name && (
            <span className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100 w-fit">
              {user.department.name}
            </span>
          )}
        </div>
      )
    },
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.getValue("status") as string
      return (
        <div className="flex items-center gap-2">
          <div className={cn(
            "h-1.5 w-1.5 rounded ring-[3px]",
            status === "ACTIVE" ? "bg-emerald-500 ring-emerald-500/10" : "bg-red-400 ring-red-400/10"
          )} />
          <span className={cn(
            "text-xs font-semibold px-2 py-0.5 rounded border",
            status === "ACTIVE" 
              ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
              : "bg-zinc-50 text-zinc-600 border-zinc-200"
          )}>
            {status}
          </span>
        </div>
      )
    },
  },
  {
    accessorKey: "createdAt",
    header: "Joined date",
    cell: ({ row }) => {
      const date = new Date(row.getValue("createdAt"))
      return (
        <span className="text-[12px] text-zinc-500 font-medium whitespace-nowrap">
          {date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
      )
    },
  },
  {
    accessorKey: "twoFactorEnabled",
    header: "2F Auth",
    cell: ({ row }) => {
      const enabled = row.getValue("twoFactorEnabled")
      if (enabled) {
        return (
          <div className="bg-[#fff9e6] border border-[#fbebb3] rounded-md px-2 py-0.5 inline-flex items-center">
            <span className="text-[#a1811e] text-[10px] font-bold uppercase tracking-wider">Enabled</span>
          </div>
        )
      }
      return (
        <div className="bg-zinc-50 border border-zinc-200 rounded-md px-2 py-0.5 inline-flex items-center">
          <span className="text-zinc-400 text-[10px] font-bold uppercase tracking-wider">Disabled</span>
        </div>
      )
    },
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row, table }) => {
      const meta = table.options.meta as any
      return (
        <UserActions 
          user={row.original} 
          onViewProfile={() => meta?.onViewMember?.(row.original)} 
          onRefresh={() => meta?.onRefresh?.()}
        />
      )
    },
  },
]
