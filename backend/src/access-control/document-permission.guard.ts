import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DocumentPermission } from '@prisma/client';
import { AccessControlService } from './access-control.service';
import { DOCUMENT_PERMISSION_KEY } from './document-permission.decorator';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DocumentPermissionGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private accessControlService: AccessControlService,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermission = this.reflector.getAllAndOverride<DocumentPermission>(
      DOCUMENT_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermission) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    
    // The document id normally comes from the url param ":id"
    const documentId = request.params.id;

    if (!documentId) {
      throw new ForbiddenException('Document ID is required to evaluate permissions');
    }

    const hasAccess = await this.accessControlService.checkPermission(
      user.userId,
      user.role,
      documentId,
      requiredPermission,
    );

    if (!hasAccess) {
      const doc = await this.prisma.document.findUnique({
        where: { id: documentId },
        select: { title: true },
      });

      throw new ForbiddenException({
        message: `You do not have ${requiredPermission} permission for this document`,
        documentId,
        documentTitle: doc?.title ?? 'this document',
        permission: requiredPermission,
      });
    }

    return true;
  }
}
