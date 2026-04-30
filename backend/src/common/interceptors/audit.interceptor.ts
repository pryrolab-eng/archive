import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AuditService } from '../../audit/audit.service';
import { AuditAction } from '@prisma/client';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditService) {}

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
        
        let action: AuditAction | null = null;
        let details: any = { url, method };

        // Basic heuristic mapping (Could be enhanced with custom decorators later)
        if (url.includes('/auth/login') && method === 'POST') action = AuditAction.USER_LOGIN;
        else if (url.includes('/auth/logout') && method === 'POST') action = AuditAction.USER_LOGOUT;
        else if (url.includes('/documents') && method === 'POST') action = AuditAction.DOCUMENT_UPLOAD;
        else if (url.includes('/documents') && method === 'DELETE') action = AuditAction.DOCUMENT_DELETE;
        else if (url.match(/\/documents\/.*\/download/) && method === 'GET') action = AuditAction.DOCUMENT_DOWNLOAD;
        else if (url.match(/\/documents\/.*\/approve/) && method === 'PUT') action = AuditAction.DOCUMENT_APPROVE;
        else if (url.match(/\/documents\/.*\/reject/) && method === 'PUT') action = AuditAction.DOCUMENT_REJECT;
        else if (url.includes('/access-requests') && method === 'POST') action = AuditAction.ACCESS_REQUEST_CREATED;
        else if (url.match(/\/access-requests\/.*\/approve/) && method === 'PUT') action = AuditAction.ACCESS_REQUEST_APPROVED;
        else if (url.match(/\/access-requests\/.*\/reject/) && method === 'PUT') action = AuditAction.ACCESS_REQUEST_REJECTED;
        else if (url.includes('/users') && method === 'PATCH') action = AuditAction.UPDATE_PROFILE;
        else if (url.includes('/2fa/enable') && method === 'POST') action = AuditAction.ENABLE_2FA;
        else if (url.includes('/2fa/disable') && method === 'POST') action = AuditAction.DISABLE_2FA;
        else if (url.includes('/permissions/grant') && method === 'POST') action = AuditAction.PERMISSION_GRANTED;
        else if (url.includes('/permissions/revoke') && method === 'POST') action = AuditAction.PERMISSION_REVOKED;

        const actorUserId = user.userId ?? user.id;
        if (!actorUserId) return;

        if (action) {
          // We queue it in the event loop asynchronously so it doesn't block response time.
          setTimeout(() => {
            this.auditService.log({
              userId: actorUserId,
              action,
              details,
              ipAddress: req.ip || req.connection?.remoteAddress,
              userAgent: req.headers['user-agent']
            }).catch(console.error);
          }, 0);
        }
      }),
    );
  }
}
