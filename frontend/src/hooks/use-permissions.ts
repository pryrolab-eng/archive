import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { SystemPermission, UserPermissionBreakdown } from "@/lib/types";

export type { SystemPermission };

export function useMyPermissions() {
  return useQuery<SystemPermission[]>({
    queryKey: ["my-permissions"],
    queryFn: async () => {
      const response = await api.get("/users/me/permissions");
      return response.data;
    },
  });
}

export function useUserPermissions(userId: string) {
  return useQuery<UserPermissionBreakdown>({
    queryKey: ["users", userId, "permissions"],
    queryFn: async () => {
      const response = await api.get(`/users/${userId}/permissions`);
      return response.data;
    },
    enabled: !!userId,
  });
}

export function useTogglePermission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      userId,
      permission,
      action,
    }: {
      userId: string;
      permission: SystemPermission;
      action: "grant" | "revoke";
    }) => {
      if (action === "grant") {
        await api.post(`/users/${userId}/permissions/${permission}`);
      } else {
        await api.delete(`/users/${userId}/permissions/${permission}`);
      }
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["users", variables.userId, "permissions"] });
      queryClient.invalidateQueries({ queryKey: ["my-permissions"] });
    },
  });
}
