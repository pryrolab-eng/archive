import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditEventsService } from '../../audit/audit-events.service';
import { AUDIT_ACTION, AuditActionValue } from '../../audit/audit.constants';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditEvents: AuditEventsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const req = ctx.getRequest();

    return next.handle().pipe(
      tap(() => {
        // Only trigger log if we have a user and it is an action worth logging (POST, PUT, PATCH, DELETE or explicitly mapped GET)
        const user = req.user as { userId?: string; id?: string } | undefined;
        if (!user || req.method === 'OPTIONS') return;

        const url = req.url;
        const method = req.method;

        let action: AuditActionValue | null = null;
        let details: any = { url, method };

        // Basic heuristic mapping (Could be enhanced with custom decorators later)
        if (url.includes('/auth/logout') && method === 'POST')
          action = AUDIT_ACTION.USER_LOGOUT;
        else if (url.match(/\/documents\/.*\/download/) && method === 'GET')
          action = AUDIT_ACTION.DOCUMENT_DOWNLOAD;
        else if (url.match(/\/documents\/.*\/approve/) && method === 'POST')
          action = AUDIT_ACTION.DOCUMENT_APPROVE;
        else if (url.match(/\/documents\/.*\/reject/) && method === 'POST')
          action = AUDIT_ACTION.DOCUMENT_REJECT;
        else if (url.match(/\/documents\/.*\/share/) && method === 'POST')
          action = AUDIT_ACTION.DOCUMENT_SHARED;
        else if (
          url.match(/\/documents\/.*\/unshare/) &&
          ['POST', 'PATCH', 'DELETE'].includes(method)
        )
          action = AUDIT_ACTION.DOCUMENT_UNSHARED;
        else if (url.includes('/documents') && method === 'POST')
          action = AUDIT_ACTION.DOCUMENT_UPLOAD;
        else if (url.includes('/documents') && method === 'DELETE')
          action = AUDIT_ACTION.DOCUMENT_DELETE;
        else if (
          url.match(/\/access-requests\/.*\/approve/) &&
          method === 'POST'
        )
          action = AUDIT_ACTION.ACCESS_REQUEST_APPROVED;
        else if (
          url.match(/\/access-requests\/.*\/reject/) &&
          method === 'POST'
        )
          action = AUDIT_ACTION.ACCESS_REQUEST_REJECTED;
        else if (url.includes('/access-requests') && method === 'POST')
          action = AUDIT_ACTION.ACCESS_REQUEST_CREATED;
        else if (url.includes('/users') && method === 'PATCH')
          action = AUDIT_ACTION.UPDATE_PROFILE;
        else if (url.includes('/2fa/enable') && method === 'POST')
          action = AUDIT_ACTION.ENABLE_2FA;
        else if (url.includes('/2fa/disable') && method === 'POST')
          action = AUDIT_ACTION.DISABLE_2FA;
        else if (url.includes('/permissions/grant') && method === 'POST')
          action = AUDIT_ACTION.PERMISSION_GRANTED;
        else if (url.includes('/permissions/revoke') && method === 'POST')
          action = AUDIT_ACTION.PERMISSION_REVOKED;

        const actorUserId = user.userId ?? user.id;
        if (!actorUserId) return;

        if (action) {
          // We queue it in the event loop asynchronously so it doesn't block response time.
          setTimeout(() => {
            this.auditEvents
              .record({
                userId: actorUserId,
                action,
                details,
                req,
              })
              .catch(console.error);
          }, 0);
        }
      }),
    );
  }
}
