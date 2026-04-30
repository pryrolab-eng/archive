"use client"

import * as React from "react"
import { 
  Plus, 
  Search, 
  Settings2, 
  Download, 
  Filter, 
  Table as TableIcon, 
  LayoutDashboard, 
  List, 
  ChevronDown,
  EyeOff,
  SlidersHorizontal
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/ui/data-table"
import { columns } from "@/components/users/columns"
import { useUsers, useMe } from "@/hooks/use-users"
import { useDepartments } from "@/hooks/use-departments"
import { AnimatePresence } from "framer-motion"
import { cn } from "@/lib/utils"
import { CustomToast } from "@/components/ui/custom-toast"
import { Input } from "@/components/ui/input"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { DataTableViewOptions } from "@/components/users/column-toggle"
import { AddUserDialog } from "@/components/users/add-user-dialog"
import { useRoles } from "@/hooks/use-roles"
import { UserList } from "@/components/users/user-list"
import {
  Sheet,
  SheetContent,
} from "@/components/ui/sheet"
import { UserDetailPanel } from "@/components/users/user-detail-panel"
import { User } from "@/lib/types"
import { RouteGuard } from "@/components/auth/route-guard"

export default function UsersPage() {
  const [activeToast, setActiveToast] = React.useState<{ name: string; message: string; onViewProfile?: boolean } | null>(null)
  const [activeTab, setActiveTab] = React.useState("table")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [table, setTable] = React.useState<any>(null)
  const [isSearchVisible, setIsSearchVisible] = React.useState(false)
  
  const { data: users = [], isLoading, refetch } = useUsers()
  const { data: roles = [] } = useRoles()
  const { data: departments = [] } = useDepartments()
  const { data: currentUser } = useMe()
  const isAdmin = currentUser?.role === 'ADMIN'

  // Filter state
  const [roleFilter, setRoleFilter] = React.useState<string | null>(null)
  const [twoFactorFilter, setTwoFactorFilter] = React.useState<boolean | null>(null)
  const [statusFilter, setStatusFilter] = React.useState<string | null>(null)
  const [dateFilter, setDateFilter] = React.useState<string | null>(null)
  const [departmentFilter, setDepartmentFilter] = React.useState<string | null>(null)
  
  // Selection state for side panel
  const [selectedUser, setSelectedUser] = React.useState<User | null>(null)
  const [isPanelOpen, setIsPanelOpen] = React.useState(false)
  const [isAddUserOpen, setIsAddUserOpen] = React.useState(false)

  const handleViewMember = (user: User) => {
    setSelectedUser(user)
    setIsPanelOpen(true)
  }
  
  // Ref for focusing search input
  const searchInputRef = React.useRef<HTMLInputElement>(null)

  const handleSearchToggle = () => {
    setIsSearchVisible(prev => !prev)
    // We'll use a timeout to let the DOM update before focusing
    if (!isSearchVisible) {
      setTimeout(() => {
        searchInputRef.current?.focus()
      }, 100)
    }
  }

  // Filtered users for both Table and List views
  const filteredUsers = React.useMemo(() => {
    return users.filter((user) => {
      const searchStr = searchQuery.toLowerCase()
      const matchesSearch = 
        user.name?.toLowerCase().includes(searchStr) ||
        user.email.toLowerCase().includes(searchStr) ||
        (user.role?.toLowerCase() ?? "").includes(searchStr)

      const matchesRole = !roleFilter || user.role === roleFilter
      const matches2FA = twoFactorFilter === null || user.twoFactorEnabled === twoFactorFilter
      const matchesStatus = !statusFilter || user.status === statusFilter
      const matchesDepartment = !departmentFilter || user.departmentId === departmentFilter

      let matchesDate = true
      if (dateFilter) {
        const joinedDate = new Date(user.createdAt)
        const now = new Date()
        const diffDays = (now.getTime() - joinedDate.getTime()) / (1000 * 3600 * 24)

        if (dateFilter === "Today") {
          matchesDate = diffDays < 1 && joinedDate.getDate() === now.getDate()
        } else if (dateFilter === "Last 7 days") {
          matchesDate = diffDays <= 7
        } else if (dateFilter === "Last 30 days") {
          matchesDate = diffDays <= 30
        }
      }

      return matchesSearch && matchesRole && matches2FA && matchesStatus && matchesDate && matchesDepartment
    })
  }, [searchQuery, users, roleFilter, twoFactorFilter, statusFilter, dateFilter, departmentFilter])

  const handleExport = (type: 'CSV' | 'PDF') => {
    // Basic CSV export for now
    if (type === 'CSV') {
      const headers = ['Name', 'Email', 'Role', 'Status', '2FA'].join(',')
      const rows = filteredUsers.map(u => [
        `"${u.name || ''}"`,
        `"${u.email}"`,
        `"${u.role || ''}"`,
        `"${u.status}"`,
        u.twoFactorEnabled ? 'Enabled' : 'Disabled'
      ].join(','))
      
      const csv = [headers, ...rows].join('\n')
      const blob = new Blob([csv], { type: 'text/csv' })
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `users-${new Date().toISOString().split('T')[0]}.csv`
      a.click()
      window.URL.revokeObjectURL(url)
    } else {
      setActiveToast({
        name: "Data Export",
        message: "Your member list is being prepared for download."
      })
    }
  }

  return (
    <RouteGuard permission="USER_VIEW">
    <Sheet open={isPanelOpen} onOpenChange={setIsPanelOpen}>
      <div className="flex h-full flex-col uppercase-details">
        {/* Interaction Feedback Toast */}
        <AnimatePresence>
          {activeToast && (
            <CustomToast 
              name={activeToast.name} 
              message={activeToast.message}
              onClose={() => setActiveToast(null)}
              onUndo={() => setActiveToast(null)}
              onViewProfile={activeToast.onViewProfile ? () => {
                setActiveToast(null)
                const amélie = users.find(u => u.name === "Amélie Laurent")
                if (amélie) handleViewMember(amélie)
              } : undefined}
            />
          )}
        </AnimatePresence>

        {/* Non-Scrollable Header Section */}
        <div className="shrink-0 space-y-4 pb-4 sm:space-y-6 sm:pb-6">
          <div className="flex flex-col space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-zinc-950 sm:text-2xl">
                User management
              </h1>
              <span className="text-sm font-medium text-zinc-400 mt-1">{users.length}</span>
            </div>
            <p className="text-xs text-zinc-500 sm:text-sm">
              Manage your team members and their account permissions here.
            </p>
          </div>

          {/* View & Actions Toolbar */}
          <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4">
            <div className="-mx-1 overflow-x-auto pb-1">
              <div className="inline-flex min-w-max items-center gap-1 rounded border border-zinc-100 bg-zinc-50 p-1">
              <button 
                onClick={() => setActiveTab("table")}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded transition-all",
                  activeTab === "table" ? "bg-white text-zinc-950 shadow-sm border border-zinc-200" : "text-zinc-500 hover:text-zinc-900"
                )}
              >
                <TableIcon className="h-3.5 w-3.5" /> Table
              </button>
              <button 
                onClick={() => setActiveTab("list")}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 text-xs font-bold rounded transition-all",
                  activeTab === "list" ? "bg-white text-zinc-950 shadow-sm border border-zinc-200" : "text-zinc-500 hover:text-zinc-900"
                )}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button 
                onClick={handleSearchToggle}
                className={cn(
                  "flex items-center gap-1 px-2 py-1.5 cursor-pointer transition-all rounded",
                  isSearchVisible ? "bg-zinc-100 text-zinc-950" : "text-zinc-500 hover:text-zinc-900"
                )}
              >
                <Search className="h-4 w-4" />
                <span className="hidden text-xs font-bold sm:inline">Search</span>
              </button>
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-1 text-zinc-500 hover:text-zinc-900 px-2 py-1.5 cursor-pointer transition-colors">
                    <SlidersHorizontal className="h-4 w-4" />
                    <span className="hidden text-xs font-bold sm:inline">Customize</span>
                  </button>
                </DropdownMenuTrigger>
                <DataTableViewOptions table={table} />
              </DropdownMenu>

              <div className="h-4 w-px bg-zinc-200 mx-1" />
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="h-9 rounded border-zinc-200 px-2 text-xs font-bold sm:px-3"
                  >
                    <Download className="h-4 w-4 text-zinc-400 sm:mr-2" />
                    <span className="hidden sm:inline">Export</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="rounded border-zinc-200">
                  <DropdownMenuItem onClick={() => handleExport('CSV')} className="text-xs font-bold uppercase cursor-pointer">
                    Excel (.csv)
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleExport('PDF')} className="text-xs font-bold uppercase cursor-pointer">
                    PDF (.pdf)
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              
              <Button 
                size="sm" 
                onClick={() => setIsAddUserOpen(true)}
                className="h-9 rounded bg-primary px-3 text-xs font-bold text-white hover:bg-[#0070d9] sm:px-4"
              >
                <span className="hidden sm:inline">Add User</span>
                <span className="sm:hidden">Add</span>
                <Plus className="ml-1 h-3.5 w-3.5 opacity-50 sm:ml-2" />
              </Button>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="-mx-1 overflow-x-auto pb-1">
            <div className="inline-flex min-w-max items-center gap-2 px-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 rounded border-zinc-200 bg-zinc-50/50 px-2 text-[11px] font-semibold text-zinc-600 sm:px-4 sm:text-xs">
                  <Settings2 className="mr-2 h-3.5 w-3.5 text-zinc-400" /> 
                  <span className="sm:hidden">{roleFilter || "Role"}</span>
                  <span className="hidden sm:inline">Role: {roleFilter || "All"}</span>
                  <ChevronDown className="ml-2 h-3 w-3 opacity-40" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="rounded border-zinc-200">
                <DropdownMenuItem onClick={() => setRoleFilter(null)} className="text-[10px] font-black uppercase">
                  All Roles
                </DropdownMenuItem>
                {roles.map(role => (
                  <DropdownMenuItem key={role.id} onClick={() => setRoleFilter(role.name)} className="text-[10px] font-black uppercase">
                    {role.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 rounded border-zinc-200 bg-zinc-50/50 px-2 text-[11px] font-semibold text-zinc-600 sm:px-4 sm:text-xs">
                  <Filter className="mr-2 h-3.5 w-3.5 text-zinc-400" /> 
                  <span className="sm:hidden">{twoFactorFilter === null ? "2FA" : twoFactorFilter ? "On" : "Off"}</span>
                  <span className="hidden sm:inline">2F Auth: {twoFactorFilter === null ? "All" : twoFactorFilter ? "Enabled" : "Disabled"}</span>
                  <ChevronDown className="ml-2 h-3 w-3 opacity-40" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="rounded border-zinc-200">
                <DropdownMenuItem onClick={() => setTwoFactorFilter(null)} className="text-[10px] font-black uppercase">
                  All
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTwoFactorFilter(true)} className="text-[10px] font-black uppercase">
                  Enabled
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTwoFactorFilter(false)} className="text-[10px] font-black uppercase">
                  Disabled
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            
            {departmentFilter && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 rounded border-zinc-200 bg-zinc-50/50 px-2 text-[11px] font-semibold text-zinc-600 sm:px-4 sm:text-xs">
                    <span className="max-w-[84px] truncate sm:max-w-none">Dept: {departments.find(d => d.id === departmentFilter)?.name ?? departmentFilter}</span>
                    <ChevronDown className="ml-2 h-3 w-3 opacity-40" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="rounded border-zinc-200">
                  <DropdownMenuItem onClick={() => setDepartmentFilter(null)} className="text-[10px] font-black uppercase">Remove filter</DropdownMenuItem>
                  {departments.map(dept => (
                    <DropdownMenuItem key={dept.id} onClick={() => setDepartmentFilter(dept.id)} className="text-[10px] font-black uppercase">
                      {dept.name}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {statusFilter && (              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 rounded border-zinc-200 bg-zinc-50/50 px-2 text-[11px] font-semibold text-zinc-600 sm:px-4 sm:text-xs">
                    Status: {statusFilter} <ChevronDown className="ml-2 h-3 w-3 opacity-40" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="rounded border-zinc-200">
                  <DropdownMenuItem onClick={() => setStatusFilter(null)} className="text-[10px] font-black uppercase">Remove filter</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setStatusFilter("ACTIVE")} className="text-[10px] font-black uppercase">Active</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setStatusFilter("INACTIVE")} className="text-[10px] font-black uppercase">Inactive</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setStatusFilter("SUSPENDED")} className="text-[10px] font-black uppercase">Suspended</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {dateFilter && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-8 rounded border-zinc-200 bg-zinc-50/50 px-2 text-[11px] font-semibold text-zinc-600 sm:px-4 sm:text-xs">
                    Joined: {dateFilter} <ChevronDown className="ml-2 h-3 w-3 opacity-40" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="rounded border-zinc-200">
                  <DropdownMenuItem onClick={() => setDateFilter(null)} className="text-[10px] font-black uppercase">Remove filter</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setDateFilter("Today")} className="text-[10px] font-black uppercase">Today</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setDateFilter("Last 7 days")} className="text-[10px] font-black uppercase">Last 7 days</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setDateFilter("Last 30 days")} className="text-[10px] font-black uppercase">Last 30 days</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="text-xs font-bold text-zinc-400 hover:text-zinc-900 flex items-center gap-1 ml-1 transition-colors">
                  <Plus className="h-3.5 w-3.5" /> Add filter
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="rounded border-zinc-200 min-w-[150px]">
                 <DropdownMenuItem onClick={() => setStatusFilter("ACTIVE")} className="text-[10px] font-black uppercase cursor-pointer">
                   Status
                 </DropdownMenuItem>
                 <DropdownMenuItem onClick={() => setDateFilter("Last 7 days")} className="text-[10px] font-black uppercase cursor-pointer">
                   Date Joined
                 </DropdownMenuItem>
                 <DropdownMenuItem onClick={() => departments.length > 0 && setDepartmentFilter(departments[0].id)} className="text-[10px] font-black uppercase cursor-pointer">
                   Department
                 </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            </div>
          </div>

          {/* Local Table Toolbar (Toggleable) */}
          <div className={cn(
            "overflow-hidden py-1 transition-all duration-300",
            isSearchVisible ? "max-h-28 translate-y-0 opacity-100" : "pointer-events-none max-h-0 -translate-y-2 opacity-0"
          )}>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div className="relative w-full sm:max-w-[280px]">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <Input
                  ref={searchInputRef}
                  placeholder="Search members..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-10 rounded border-zinc-200 bg-white pl-9 shadow-sm transition-all focus-visible:ring-zinc-900 sm:focus:max-w-md"
                />
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="h-10 self-end rounded border-zinc-200 bg-white px-4 text-xs font-bold text-zinc-700 shadow-sm sm:self-auto">
                    <SlidersHorizontal className="h-4 w-4 text-zinc-400" />
                    View
                  </Button>
                </DropdownMenuTrigger>
                <DataTableViewOptions table={table} />
              </DropdownMenu>
            </div>
          </div>
        </div>

        {/* Main Content Area (Scrollable) */}
        <div className="flex-1 overflow-y-auto pb-8 sm:pb-10">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="flex flex-col items-center gap-2">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-950" />
                <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Loading members...</p>
              </div>
            </div>
          ) : activeTab === "table" ? (
          <DataTable 
            columns={columns} 
            data={filteredUsers} 
            hideToolbar={true}
            externalGlobalFilter={searchQuery}
            onGlobalFilterChange={setSearchQuery}
            onTableInstance={setTable}
            meta={{ 
              onViewMember: handleViewMember,
              onRefresh: refetch
            }}
          />
          ) : (
            <UserList data={filteredUsers} onViewMember={handleViewMember} />
          )}
        </div>

        {/* Interaction Demo Trigger (Placeholder for existing demo logic) */}
        <div className="hidden">
           <button onClick={() => setActiveToast({ name: "Amélie Laurent", message: "Action required.", onViewProfile: true })}>Trigger Demo</button>
        </div>
      </div>

      <SheetContent className="w-full max-w-full p-0 sm:max-w-[540px]">
        {selectedUser && <UserDetailPanel user={selectedUser} isAdmin={isAdmin} />}
      </SheetContent>

      <AddUserDialog 
        open={isAddUserOpen} 
        onOpenChange={setIsAddUserOpen} 
        onSuccess={() => refetch()} 
      />
    </Sheet>
    </RouteGuard>
  )
}
