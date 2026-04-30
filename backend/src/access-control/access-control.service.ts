import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentPermission, Permission, DocumentClassification } from '@prisma/client';
import { PermissionsService } from '../permissions/permissions.service';

@Injectable()
export class AccessControlService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissionsService: PermissionsService,
  ) {}

  private readonly permissionMap: Record<DocumentPermission, Permission> = {
    [DocumentPermission.VIEW]: Permission.DOCUMENT_VIEW,
    [DocumentPermission.DOWNLOAD]: Permission.DOCUMENT_DOWNLOAD,
    [DocumentPermission.EDIT]: Permission.DOCUMENT_UPDATE,
    [DocumentPermission.DELETE]: Permission.DOCUMENT_DELETE,
    [DocumentPermission.SHARE]: Permission.DOCUMENT_SHARE,
    [DocumentPermission.MANAGE]: Permission.DOCUMENT_UPDATE,
  };

  /**
   * Checks if a user has a specific permission on a document.
   * LAYER 1: Role-based system permission (The "Wiring")
   * LAYER 2: Document-specific access (Ownership, Grants, Classification, Department)
   */
  async checkPermission(
    userId: string,
    userRole: string,
    documentId: string,
    permission: DocumentPermission,
  ): Promise<boolean> {
    const userPerms = await this.permissionsService.getUserPermissions(userId);
    const requiredSystemPerm = this.permissionMap[permission];

    if (!userPerms.has(requiredSystemPerm)) {
      if (userRole !== 'ADMIN') return false;
    }

    if (userRole === 'ADMIN') {
      return true;
    }

    if (userPerms.has(Permission.DOCUMENT_VIEW_ALL)) {
      return true;
    }

    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
      select: {
        uploadedById: true,
        classification: true,
        departmentId: true,
      },
    });

    if (!document) {
      return false;
    }

    if (document.uploadedById === userId) {
      return true;
    }

    const grant = await this.prisma.accessGrant.findUnique({
      where: {
        documentId_userId: {
          documentId,
          userId,
        },
      },
    });

    if (grant && (!grant.expiresAt || grant.expiresAt > new Date())) {
      return grant.permissions.includes(permission) || grant.permissions.includes(DocumentPermission.MANAGE);
    }

    const userRow = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { departmentId: true },
    });

    if (document.departmentId) {
      if (!userRow?.departmentId || document.departmentId !== userRow.departmentId) {
        return false;
      }
    }

    if (document.classification === DocumentClassification.INTERNAL) {
      return true;
    }

    return false;
  }
}
