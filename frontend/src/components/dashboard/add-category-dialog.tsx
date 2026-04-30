"use client";

import { useState } from "react";
import { Plus, Tag } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCreateCategory } from "@/hooks/use-categories";
import { useMyPermissions } from "@/hooks/use-permissions";

interface AddCategoryDialogProps {
  onAdd?: (category: any) => void;
}

export function AddCategoryDialog({ onAdd }: AddCategoryDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const { data: permissions = [] } = useMyPermissions();
  const createCategory = useCreateCategory();

  const canManage = permissions.includes('CATEGORY_CREATE');
  
  if (!canManage) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;

    try {
      const result = await createCategory.mutateAsync({
        name,
        description: description || undefined,
      });

      if (onAdd) onAdd(result);
      
      setName("");
      setDescription("");
      setOpen(false);
    } catch (error) {
      console.error("Failed to create category:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium border border-zinc-200 bg-zinc-50 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 transition-colors"
          title="Add New Category"
        >
          <Plus className="h-3 w-3" />
          Add
        </button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Tag className="h-5 w-5 text-zinc-400" />
              Add Category
            </DialogTitle>
            <DialogDescription>
              Create a new category to organize your archives.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="name" className="text-xs uppercase font-bold text-zinc-500">
                Name
              </Label>
              <Input
                id="name"
                placeholder="Finance, HR, Legal..."
                className="rounded border-zinc-200"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoFocus
                required
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="description" className="text-xs uppercase font-bold text-zinc-500">
                Description (Optional)
              </Label>
              <Textarea
                id="description"
                placeholder="What documents belong here?"
                className="rounded border-zinc-200 min-h-[100px]"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded border-zinc-200"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="rounded bg-primary text-white hover:bg-[#0070d9]"
              disabled={!name}
            >
              Create Category
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
