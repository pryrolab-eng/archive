"use client"

import * as React from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "../ui/form"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { User, UserStatus } from "@/lib/types"
import { api } from "@/lib/api"
import { Loader2 } from "lucide-react"
import { useQuery } from "@tanstack/react-query"

interface Role {
  id: string;
  name: string;
  description?: string;
}

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  email: z.string().email("Invalid email address"),
  roleId: z.string().min(1, "Role is required"),
  status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]),
})

interface EditUserDialogProps {
  user: User
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
  isMe?: boolean
}

export function EditUserDialog({ user, open, onOpenChange, onSuccess, isMe }: EditUserDialogProps) {
  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const { data: roles = [] } = useQuery<Role[]>({
    queryKey: ["roles"],
    queryFn: async () => {
      const res = await api.get("/roles")
      return res.data
    },
  })

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: user.name || "",
      email: user.email,
      roleId: user.roleId ?? "",
      status: user.status,
    },
  })

  React.useEffect(() => {
    if (open) {
      form.reset({
        name: user.name || "",
        email: user.email,
        roleId: user.roleId ?? "",
        status: user.status,
      })
    }
  }, [user, open, form])

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsSubmitting(true)
    try {
      await api.patch(`/users/${user.id}`, values)
      onSuccess()
      onOpenChange(false)
    } catch (error) {
      console.error("Failed to update user:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px] rounded border-zinc-200">
        <DialogHeader>
          <DialogTitle className="text-xl font-black uppercase tracking-tight">Edit Member Profile</DialogTitle>
          <DialogDescription className="text-xs text-zinc-500">
            Modify the account details, system role, and access status for this user.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 py-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }: { field: any }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-black uppercase text-zinc-500">Full Name</FormLabel>
                  <FormControl>
                    <Input {...field} className="rounded border-zinc-200 focus-visible:ring-primary" />
                  </FormControl>
                  <FormMessage className="text-[10px]" />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }: { field: any }) => (
                <FormItem>
                  <FormLabel className="text-[10px] font-black uppercase text-zinc-500">Email Address</FormLabel>
                  <FormControl>
                    <Input {...field} type="email" className="rounded border-zinc-200 focus-visible:ring-primary" />
                  </FormControl>
                  <FormMessage className="text-[10px]" />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="roleId"
                render={({ field }: { field: any }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] font-black uppercase text-zinc-500">System Role</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value} disabled={isMe}>
                      <FormControl>
                        <SelectTrigger className="rounded border-zinc-200 focus:ring-primary">
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded border-zinc-200">
                        {roles.map((r) => (
                          <SelectItem key={r.id} value={r.id}>
                            {r.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {isMe && (
                      <p className="text-[9px] text-amber-600 mt-1 uppercase font-bold">You cannot change your own role to prevent system lockout.</p>
                    )}
                    <FormMessage className="text-[10px]" />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="status"
                render={({ field }: { field: any }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] font-black uppercase text-zinc-500">Account Status</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value} disabled={isMe}>
                      <FormControl>
                        <SelectTrigger className="rounded border-zinc-200 focus:ring-primary">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded border-zinc-200">
                        <SelectItem value="ACTIVE">ACTIVE</SelectItem>
                        <SelectItem value="INACTIVE">INACTIVE</SelectItem>
                        <SelectItem value="SUSPENDED">SUSPENDED</SelectItem>
                      </SelectContent>
                    </Select>
                    {isMe && (
                      <p className="text-[9px] text-amber-600 mt-1 uppercase font-bold">Admin cannot self-suspend.</p>
                    )}
                    <FormMessage className="text-[10px]" />
                  </FormItem>
                )}
              />
            </div>
            <DialogFooter className="pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="rounded border-zinc-200 text-[10px] font-black uppercase"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="rounded bg-primary text-white hover:bg-[#0070d9] text-[10px] font-black uppercase flex items-center gap-2"
              >
                {isSubmitting && <Loader2 className="h-3 w-3 animate-spin" />}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
