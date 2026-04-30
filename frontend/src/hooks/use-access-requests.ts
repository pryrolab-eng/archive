import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { AccessRequest } from "@/lib/types";

export type DocumentPermission =
  | "VIEW"
  | "DOWNLOAD"
  | "EDIT"
  | "DELETE"
  | "SHARE"
  | "MANAGE";

export function useAccessRequests() {
  return useQuery<AccessRequest[]>({
    queryKey: ["access-requests", "pending"],
    queryFn: async () => {
      const response = await api.get("/access-requests");
      return response.data;
    },
  });
}

export function useSubmitAccessRequest() {
  return useMutation({
    mutationFn: async ({
      documentId,
      permissions,
      reason,
    }: {
      documentId: string;
      permissions: DocumentPermission[];
      reason?: string;
    }) => {
      const response = await api.post("/access-requests", {
        documentId,
        permissions,
        reason,
      });
      return response.data;
    },
  });
}

export function useResolveAccessRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      action,
    }: {
      id: string;
      action: "approve" | "reject";
    }) => {
      const response = await api.patch(`/access-requests/${id}/resolve`, {
        action,
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["access-requests"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}
