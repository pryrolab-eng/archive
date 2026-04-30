import { AuditAction } from '@prisma/client';

export class CreateAuditLogDto {
  userId: string;
  action: AuditAction;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}
