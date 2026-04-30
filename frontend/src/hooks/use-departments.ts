import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Department, Category, User } from "@/lib/types";

export function useDepartments() {
  return useQuery<Department[]>({
    queryKey: ["departments"],
    queryFn: async () => {
      const res = await api.get("/departments");
      return res.data;
    },
  });
}

export function useCreateDepartment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: { name: string; description?: string; defaultRoleId?: string }) => {
      const res = await api.post("/departments", data);
      return res.data as Department;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["departments"] }),
  });
}

export function useUpdateDepartment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...data }: { id: string; name?: string; description?: string; defaultRoleId?: string | null }) => {
      const res = await api.patch(`/departments/${id}`, data);
      return res.data as Department;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["departments"] }),
  });
}

export function useDeleteDepartment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/departments/${id}`);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["departments"] }),
  });
}

export function useDepartmentMembers(id: string) {
  return useQuery<Pick<User, "id" | "name" | "email" | "status">[]>({
    queryKey: ["departments", id, "members"],
    queryFn: async () => {
      const res = await api.get(`/departments/${id}/members`);
      return res.data;
    },
    enabled: !!id,
  });
}

export function useAddDepartmentMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ departmentId, userId }: { departmentId: string; userId: string }) => {
      await api.post(`/departments/${departmentId}/members/${userId}`);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["departments", variables.departmentId, "members"] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
}

export function useRemoveDepartmentMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ departmentId, userId }: { departmentId: string; userId: string }) => {
      await api.delete(`/departments/${departmentId}/members/${userId}`);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["departments", variables.departmentId, "members"] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
  });
}

export function useDepartmentCategories(id: string) {
  return useQuery<Category[]>({
    queryKey: ["departments", id, "categories"],
    queryFn: async () => {
      const res = await api.get(`/departments/${id}/categories`);
      return res.data;
    },
    enabled: !!id,
  });
}

export function useAssignDepartmentCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ departmentId, categoryId }: { departmentId: string; categoryId: string }) => {
      await api.post(`/departments/${departmentId}/categories/${categoryId}`);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["departments", variables.departmentId, "categories"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}

export function useRemoveDepartmentCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ departmentId, categoryId }: { departmentId: string; categoryId: string }) => {
      await api.delete(`/departments/${departmentId}/categories/${categoryId}`);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["departments", variables.departmentId, "categories"] });
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
  });
}
