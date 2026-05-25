import { Injectable } from '@nestjs/common';
import {
  AUDIT_ACTION,
  AuditActionValue,
  AuditCategory,
} from './audit.constants';
import { sanitizeAuditDetails } from './audit-sanitizer';
import { AuditService } from './audit.service';

type RequestLike = {
  ip?: string;
  connection?: { remoteAddress?: string };
  headers?: Record<string, string | string[] | undefined>;
};

type AuditEventInput = {
  userId?: string | null;
  action: AuditActionValue;
  category?: AuditCategory;
  details?: Record<string, unknown>;
  req?: RequestLike;
  ipAddress?: string;
  userAgent?: string;
};

const ACTION_CATEGORY: Partial<Record<AuditActionValue, AuditCategory>> = {
  [AUDIT_ACTION.USER_LOGIN]: 'auth',
  [AUDIT_ACTION.USER_LOGIN_FAILED]: 'security',
  [AUDIT_ACTION.USER_LOGOUT]: 'auth',
  [AUDIT_ACTION.PASSWORD_RESET_REQUESTED]: 'security',
  [AUDIT_ACTION.PASSWORD_RESET_COMPLETED]: 'security',
  [AUDIT_ACTION.PASSWORD_RESET_FAILED]: 'security',
  [AUDIT_ACTION.SETTINGS_UPDATED]: 'settings',
  [AUDIT_ACTION.EMAIL_SETTINGS_UPDATED]: 'email',
  [AUDIT_ACTION.EMAIL_TEST_SENT]: 'email',
  [AUDIT_ACTION.EMAIL_TEST_FAILED]: 'email',
  [AUDIT_ACTION.SESSION_CREATED]: 'security',
  [AUDIT_ACTION.SESSION_REFRESHED]: 'security',
  [AUDIT_ACTION.SESSION_REVOKED]: 'security',
  [AUDIT_ACTION.SESSION_EXPIRED]: 'security',
  [AUDIT_ACTION.REFRESH_TOKEN_REUSED]: 'security',
  [AUDIT_ACTION.DOCUMENT_UPLOAD]: 'document',
  [AUDIT_ACTION.DOCUMENT_VIEW]: 'document',
  [AUDIT_ACTION.DOCUMENT_DOWNLOAD]: 'document',
  [AUDIT_ACTION.DOCUMENT_DELETE]: 'document',
  [AUDIT_ACTION.DOCUMENT_APPROVE]: 'document',
  [AUDIT_ACTION.DOCUMENT_REJECT]: 'document',
  [AUDIT_ACTION.DOCUMENT_SHARED]: 'document',
  [AUDIT_ACTION.DOCUMENT_UNSHARED]: 'document',
  [AUDIT_ACTION.ACCESS_REQUEST_CREATED]: 'access',
  [AUDIT_ACTION.ACCESS_REQUEST_APPROVED]: 'access',
  [AUDIT_ACTION.ACCESS_REQUEST_REJECTED]: 'access',
  [AUDIT_ACTION.PERMISSION_GRANTED]: 'permission',
  [AUDIT_ACTION.PERMISSION_REVOKED]: 'permission',
};

@Injectable()
export class AuditEventsService {
  constructor(private readonly auditService: AuditService) {}

  async record(input: AuditEventInput) {
    const userAgentHeader =
      input.req?.headers?.['user-agent'] ?? input.req?.headers?.['User-Agent'];
    const userAgent = Array.isArray(userAgentHeader)
      ? userAgentHeader.join(', ')
      : userAgentHeader;

    return this.auditService.log({
      userId: input.userId ?? null,
      action: input.action,
      details: sanitizeAuditDetails({
        category: input.category ?? ACTION_CATEGORY[input.action] ?? 'system',
        ...(input.details ?? {}),
      }),
      ipAddress:
        input.ipAddress ??
        input.req?.ip ??
        input.req?.connection?.remoteAddress,
      userAgent: input.userAgent ?? userAgent,
    });
  }
}
