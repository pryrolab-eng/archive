import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentPermission, NotificationType, Permission } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AccessRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(userId: string, documentId: string, permissions: DocumentPermission[], reason: string) {
    // Check if doc exists
    const doc = await this.prisma.document.findUnique({ where: { id: documentId } });
    if (!doc) throw new NotFoundException('Document not found');
    
    // Prevent duplicate pending requests for the same user + doc
    const existingReq = await this.prisma.accessRequest.findFirst({
      where: { documentId, userId, status: 'PENDING' },
    });
    if (existingReq) throw new BadRequestException('You already have a pending access request for this document');

    const accessRequest = await this.prisma.accessRequest.create({
      data: {
        documentId,
        userId,
        reason,
        requestedPermissions: permissions,
      },
    });

    // Notify users with ACCESS_REQUEST_REVIEW permission
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });
    const userName = user?.name || user?.email || 'Someone';
    await this.notificationsService.notifyUsersWithPermission(Permission.ACCESS_REQUEST_REVIEW, {
      type: NotificationType.ACCESS_REQUEST_SUBMITTED,
      title: 'New Access Request',
      message: `${userName} requested access to "${doc.title}"`,
      actionUrl: '/workflows',
    });

    return accessRequest;
  }

  async approve(requestId: string, reviewedById: string) {
    const request = await this.prisma.accessRequest.findUnique({ where: { id: requestId } });
    if (!request || request.status !== 'PENDING') {
      throw new NotFoundException('Access request not found or not pending');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // Mark request as APPROVED
      const updatedReq = await tx.accessRequest.update({
        where: { id: requestId },
        data: {
          status: 'APPROVED',
          reviewedById,
          reviewedAt: new Date(),
        },
      });

      // Find or create AccessGrant
      const existingGrant = await tx.accessGrant.findUnique({
        where: { documentId_userId: { documentId: request.documentId, userId: request.userId } },
      });

      if (existingGrant) {
        // Merge permissions
        const mergedPermissions = Array.from(new Set([...existingGrant.permissions, ...request.requestedPermissions]));
        await tx.accessGrant.update({
          where: { id: existingGrant.id },
          data: { permissions: mergedPermissions },
        });
      } else {
        await tx.accessGrant.create({
          data: {
            documentId: request.documentId,
            userId: request.userId,
            permissions: request.requestedPermissions,
            grantedById: reviewedById,
          },
        });
      }

      return updatedReq;
    });

    // Notify the requesting user
    const doc = await this.prisma.document.findUnique({
      where: { id: request.documentId },
      select: { title: true },
    });
    await this.notificationsService.createAndEmit({
      recipientId: request.userId,
      type: NotificationType.ACCESS_REQUEST_RESOLVED,
      title: 'Access Request Approved',
      message: `Your request for "${doc?.title ?? 'the document'}" was approved`,
      actionUrl: '/documents',
    });

    return result;
  }

  async reject(requestId: string, reviewedById: string) {
    const request = await this.prisma.accessRequest.findUnique({ where: { id: requestId } });
    if (!request || request.status !== 'PENDING') {
      throw new NotFoundException('Access request not found or not pending');
    }

    const updated = await this.prisma.accessRequest.update({
      where: { id: requestId },
      data: {
        status: 'REJECTED',
        reviewedById,
        reviewedAt: new Date(),
      },
    });

    // Notify the requesting user
    const doc = await this.prisma.document.findUnique({
      where: { id: request.documentId },
      select: { title: true },
    });
    await this.notificationsService.createAndEmit({
      recipientId: request.userId,
      type: NotificationType.ACCESS_REQUEST_RESOLVED,
      title: 'Access Request Rejected',
      message: `Your request for "${doc?.title ?? 'the document'}" was rejected`,
      actionUrl: '/documents',
    });

    return updated;
  }

  async listPending() {
    return this.prisma.accessRequest.findMany({
      where: { status: 'PENDING' },
      include: {
        document: { select: { title: true } },
        user: { select: { email: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
