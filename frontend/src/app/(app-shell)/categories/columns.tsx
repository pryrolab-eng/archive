"use client"

import { ColumnDef } from "@tanstack/react-table"
import { Tag, MoreHorizontal, Copy, Trash, Edit, Building2 } from "lucide-react"

import { Category } from "@/lib/types"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export interface CategoryColumnMeta {
  onDelete?: (category: Category) => void
  onEdit?: (category: Category) => void
  onAssignDepartment?: (category: Category) => void
  canEdit?: boolean
  canDelete?: boolean
}

export function createColumns(meta: CategoryColumnMeta): ColumnDef<Category>[] {
  return [
    {
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
      enableHiding: false,
    },
    {
      accessorKey: "name",
      header: "Category Name",
      cell: ({ row }) => {
        const category = row.original
        const isExpanded = row.getIsExpanded()
        return (
          <div className="flex items-center gap-3 py-1">
            <button
              onClick={row.getToggleExpandedHandler()}
              className={cn(
                "flex h-8 w-8 items-center justify-center border transition-all duration-300 shadow-sm hover:shadow-md active:scale-95",
                isExpanded
                  ? "bg-primary border-primary text-white rotate-12 scale-110"
                  : "bg-white border-zinc-200 text-zinc-400 hover:border-primary hover:text-primary"
              )}
              style={{
                borderColor: !isExpanded && category.color ? category.color : undefined,
                color: !isExpanded && category.color ? category.color : undefined,
              }}
            >
              <Tag className={cn("h-4 w-4", isExpanded && "text-white")} />
            </button>
            <span className="font-semibold text-zinc-900">{row.getValue("name")}</span>
          </div>
        )
      },
    },
    {
      accessorKey: "id",
      header: "Identifier",
      cell: ({ row }) => (
        <code className="rounded bg-zinc-100 px-1 py-0.5 text-[10px] font-bold text-zinc-600 uppercase">
          {row.getValue("id")}
        </code>
      ),
    },
    {
      accessorKey: "description",
      header: "Description",
      cell: ({ row }) => (
        <div className="max-w-[400px] truncate text-zinc-500 text-xs">
          {row.getValue("description") || "—"}
        </div>
      ),
    },
    {
      id: "department",
      header: "Department",
      cell: ({ row }) => {
        const category = row.original
        if (!category.departmentId || !category.department?.name) return <span className="text-zinc-300 text-xs">—</span>
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100">
            <Building2 className="h-3 w-3" />
            {category.department.name}
          </span>
        )
      },
    },
    {
      accessorKey: "createdAt",
      header: "Created",
      cell: ({ row }) => {
        const date = new Date(row.getValue("createdAt"))
        return (
          <span className="text-[10px] font-bold uppercase text-zinc-400">
            {date.toLocaleDateString()}
          </span>
        )
      },
    },
    {
      id: "actions",
      cell: ({ row }) => {
        const category = row.original
        const showEdit = meta.canEdit !== false
        const showDelete = meta.canDelete !== false

        if (!showEdit && !showDelete) {
          return (
            <Button
              variant="ghost"
              className="h-8 w-8 p-0 hover:bg-zinc-100"
              onClick={() => navigator.clipboard.writeText(category.id)}
            >
              <Copy className="h-4 w-4 text-zinc-400" />
            </Button>
          )
        }

        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0 hover:bg-zinc-100">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded border-zinc-200">
              <DropdownMenuLabel className="text-[10px] uppercase font-bold text-zinc-400">Actions</DropdownMenuLabel>
              <DropdownMenuItem
                className="text-xs cursor-pointer focus:bg-zinc-50"
                onClick={() => navigator.clipboard.writeText(category.id)}
              >
                <Copy className="mr-2 h-3 w-3" /> Copy ID
              </DropdownMenuItem>
              {(showEdit || showDelete) && <DropdownMenuSeparator />}
              {showEdit && (
                <DropdownMenuItem
                  className="text-xs cursor-pointer focus:bg-zinc-50"
                  onClick={() => meta.onEdit?.(category)}
                >
                  <Edit className="mr-2 h-3 w-3" /> Edit category
                </DropdownMenuItem>
              )}
              {meta.canEdit && (
                <DropdownMenuItem
                  className="text-xs cursor-pointer focus:bg-zinc-50"
                  onClick={() => meta.onAssignDepartment?.(category)}
                >
                  <Building2 className="mr-2 h-3 w-3" /> Assign department
                </DropdownMenuItem>
              )}
              {showDelete && (
                <DropdownMenuItem
                  className="text-xs cursor-pointer focus:bg-zinc-50 text-red-600 focus:text-red-600"
                  onClick={() => meta.onDelete?.(category)}
                >
                  <Trash className="mr-2 h-3 w-3" /> Delete
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
    },
  ]
}
