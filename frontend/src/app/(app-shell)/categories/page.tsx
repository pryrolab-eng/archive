"use client";

import { useState, useMemo } from "react";
import { AddCategoryDialog } from "@/components/dashboard/add-category-dialog";
import { DataTable } from "@/components/ui/data-table";
import { CategoryDocumentsList } from "@/components/dashboard/category-documents-list";
import { createColumns } from "./columns";
import { useCategories, useDeleteCategory } from "@/hooks/use-categories";
import { useDepartments, useAssignDepartmentCategory, useRemoveDepartmentCategory } from "@/hooks/use-departments";
import { RouteGuard } from "@/components/auth/route-guard";
import { PermissionGuard } from "@/components/auth/permission-guard";
import { useAuth } from "@/components/auth/auth-provider";
import { Category } from "@/lib/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Loader2, Trash2 } from "lucide-react";

export default function CategoriesPage() {
  const { data: categories = [], isLoading } = useCategories();
  const { data: departments = [] } = useDepartments();
  const { hasPermission } = useAuth();
  const deleteCategory = useDeleteCategory();
  const assignDepartmentCategory = useAssignDepartmentCategory();
  const removeDepartmentCategory = useRemoveDepartmentCategory();

  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);
  const [categoryForDept, setCategoryForDept] = useState<Category | null>(null);
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");

  const canEdit = hasPermission("CATEGORY_UPDATE");
  const canDelete = hasPermission("CATEGORY_DELETE");

  const columns = useMemo(
    () =>
      createColumns({
        canEdit,
        canDelete,
        onDelete: (cat) => setCategoryToDelete(cat),
        onEdit: (cat) => {
          // TODO: open edit dialog when implemented
        },
        onAssignDepartment: (cat) => {
          setSelectedDeptId(cat.departmentId ?? "");
          setCategoryForDept(cat);
        },
      }),
    [canEdit, canDelete]
  );

  const handleConfirmDelete = async () => {
    if (!categoryToDelete) return;
    await deleteCategory.mutateAsync(categoryToDelete.id);
    setCategoryToDelete(null);
  };

  const handleAssignDepartment = async () => {
    if (!categoryForDept) return;
    if (selectedDeptId) {
      await assignDepartmentCategory.mutateAsync({ departmentId: selectedDeptId, categoryId: categoryForDept.id });
    } else if (categoryForDept.departmentId) {
      await removeDepartmentCategory.mutateAsync({ departmentId: categoryForDept.departmentId, categoryId: categoryForDept.id });
    }
    setCategoryForDept(null);
  };

  return (
    <RouteGuard permission="CATEGORY_VIEW">
      <div className="flex h-full flex-col space-y-6 sm:space-y-8">
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-lg font-bold uppercase tracking-tight text-zinc-950 sm:text-xl">
              Categories & Tags
            </h1>
            <p className="text-xs text-zinc-500 sm:text-sm">
              Manage archival labels and system-wide indexing schemas.
            </p>
          </div>
          <PermissionGuard permissions="CATEGORY_CREATE">
            <AddCategoryDialog />
          </PermissionGuard>
        </div>

        <div className="flex-1 overflow-auto pb-8 sm:pb-10">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-200 border-t-zinc-950" />
            </div>
          ) : (
            <DataTable
              columns={columns}
              data={categories}
              placeholder="Filter categories..."
              getRowCanExpand={() => true}
              renderSubComponent={({ row }) => (
                <CategoryDocumentsList categoryId={row.original.id} />
              )}
            />
          )}
        </div>
      </div>

      {/* Department assignment dialog */}
      <Dialog open={!!categoryForDept} onOpenChange={(open) => { if (!open) setCategoryForDept(null); }}>
        <DialogContent className="rounded sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Assign Department</DialogTitle>
            <DialogDescription>
              Assign <span className="font-semibold">{categoryForDept?.name}</span> to a department.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Select value={selectedDeptId || "none"} onValueChange={(v) => setSelectedDeptId(v === "none" ? "" : v)}>
              <SelectTrigger className="h-9 rounded border-zinc-200 text-xs">
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent className="rounded border-zinc-200">
                <SelectItem value="none" className="text-xs">None</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id} className="text-xs font-bold">
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" className="rounded" onClick={() => setCategoryForDept(null)}>Cancel</Button>
            <Button
              onClick={handleAssignDepartment}
              disabled={assignDepartmentCategory.isPending || removeDepartmentCategory.isPending}
              className="rounded bg-primary text-white hover:bg-[#0070d9]"
            >
              {(assignDepartmentCategory.isPending || removeDepartmentCategory.isPending) && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation dialog */}
      <AlertDialog        open={!!categoryToDelete}
        onOpenChange={(open) => { if (!open) setCategoryToDelete(null); }}
      >
        <AlertDialogContent className="rounded border-zinc-200 bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="uppercase font-black tracking-tight">
              Delete Category?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs">
              This will permanently delete{" "}
              <span className="font-bold text-zinc-900">{categoryToDelete?.name}</span>.
              Documents in this category will not be deleted but will lose this tag.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded border-zinc-200 uppercase text-[10px] font-black">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleConfirmDelete(); }}
              disabled={deleteCategory.isPending}
              className="rounded bg-red-600 hover:bg-red-700 text-white uppercase text-[10px] font-black"
            >
              {deleteCategory.isPending ? (
                <Loader2 className="h-3 w-3 animate-spin mr-2" />
              ) : (
                <Trash2 className="h-3 w-3 mr-2" />
              )}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </RouteGuard>
  );
}
