import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { AuditLog } from '@/lib/types';

export function useMyAuditLogs() {
  return useQuery<AuditLog[]>({
    queryKey: ['audit-logs', 'me'],
    queryFn: async () => {
      const response = await api.get('/audit/me');
      return response.data;
    },
  });
}

export function useUserAuditLogs(userId: string) {
  return useQuery<AuditLog[]>({
    queryKey: ['audit-logs', userId],
    queryFn: async () => {
      const response = await api.get(`/audit/user/${userId}`);
      return response.data;
    },
    enabled: !!userId,
  });
}
