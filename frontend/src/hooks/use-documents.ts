import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Document } from "@/lib/types";

export type UploadDepartmentOption = { id: string; name: string };

export function useDepartmentsForUpload() {
  return useQuery<UploadDepartmentOption[]>({
    queryKey: ["departments", "for-upload"],
    queryFn: async () => {
      const response = await api.get("/departments/for-upload");
      return response.data;
    },
  });
}

export function useDocuments() {
  return useQuery<Document[]>({
    queryKey: ["documents"],
    queryFn: async () => {
      const response = await api.get("/documents");
      return response.data;
    },
  });
}

export function usePendingDocuments() {
  return useQuery<Document[]>({
    queryKey: ["documents", "pending"],
    queryFn: async () => {
      const response = await api.get("/documents/pending");
      return response.data;
    },
  });
}

export function useDocument(id: string) {
  return useQuery<Document>({
    queryKey: ["documents", id],
    queryFn: async () => {
      const response = await api.get(`/documents/${id}`);
      return response.data;
    },
    enabled: !!id,
  });
}

export function useApproveDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post(`/documents/${id}/approve`);
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}

export function useRejectDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      const response = await api.post(`/documents/${id}/reject`, {
        rejectionReason: reason,
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      formData,
      onProgress,
    }: {
      formData: FormData;
      onProgress?: (pct: number) => void;
    }) => {
      const response = await api.post("/documents", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total && onProgress) {
            const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            onProgress(pct);
          }
        },
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
    },
  });
}

export function useToggleFavorite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.patch(`/documents/${id}/favorite`);
      return response.data as { isFavorite: boolean };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
  });
}

export function useShareDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.post(`/documents/${id}/share`);
      return response.data as { shareToken: string; shareUrl: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
  });
}

export function useUnshareDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.patch(`/documents/${id}/unshare`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documents"] });
    },
  });
}

export function useSharedDocument(token: string) {
  return useQuery({
    queryKey: ["shared-document", token],
    queryFn: async () => {
      const response = await api.get(`/shared/${token}`);
      return response.data;
    },
    enabled: !!token,
    retry: false, // Don't retry if the token is invalid or expired
  });
}
