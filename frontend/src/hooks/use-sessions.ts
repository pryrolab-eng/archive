import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { UserSession } from "@/lib/types";

export function useMySessions() {
  return useQuery<UserSession[]>({
    queryKey: ["sessions", "me"],
    queryFn: async () => {
      const response = await api.get("/auth/sessions");
      return response.data;
    },
  });
}

export function useRevokeMySession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const response = await api.delete(`/auth/sessions/${sessionId}`);
      return response.data as { success: boolean; revokedCurrent?: boolean };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sessions", "me"] });
    },
  });
}

export function useUserSessions(userId: string) {
  return useQuery<UserSession[]>({
    queryKey: ["sessions", "user", userId],
    queryFn: async () => {
      const response = await api.get(`/users/${userId}/sessions`);
      return response.data;
    },
    enabled: !!userId,
  });
}

export function useRevokeUserSession(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const response = await api.delete(
        `/users/${userId}/sessions/${sessionId}`,
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sessions", "user", userId] });
    },
  });
}
