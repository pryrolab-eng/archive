import type { AuditActionValue } from '../audit.constants';

export class CreateAuditLogDto {
  userId?: string | null;
  action: AuditActionValue;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}
