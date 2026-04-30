import { forwardRef, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { NotificationType, Permission } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionsService } from '../permissions/permissions.service';
import { NotificationsGateway } from './notifications.gateway';
import type { NotificationResponseDto } from './dto/notification-response.dto';
import type { NotificationPreferenceResponseDto } from './dto/notification-preference.dto';

interface CreateNotificationDto {
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl: string;
  relatedDocumentId?: string | null;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => NotificationsGateway))
    private readonly gateway: NotificationsGateway,
    private readonly permissionsService: PermissionsService,
  ) {}

  async createAndEmit(dto: CreateNotificationDto): Promise<void> {
    const notification = await this.prisma.notification.create({
      data: {
        recipientId: dto.recipientId,
        type: dto.type,
        title: dto.title,
        message: dto.message,
        actionUrl: dto.actionUrl,
        relatedDocumentId: dto.relatedDocumentId ?? undefined,
      },
    });
    this.gateway.emitToUser(dto.recipientId, notification as NotificationResponseDto);
  }

  /**
   * When a document is approved or rejected: update existing pending-approval
   * notifications for that document, then notify the uploader if they did not
   * receive a pending row (e.g. they are not an approver).
   */
  async onDocumentReviewResolved(params: {
    documentId: string;
    documentTitle: string;
    uploadedById: string;
    outcome: 'APPROVED' | 'REJECTED';
    rejectionReason?: string | null;
  }): Promise<void> {
    const pendingRows = await this.prisma.notification.findMany({
      where: {
        relatedDocumentId: params.documentId,
        type: NotificationType.DOCUMENT_PENDING_APPROVAL,
      },
    });
    const approverRecipientIds = new Set(pendingRows.map((r) => r.recipientId));

    const genericMessage =
      params.outcome === 'APPROVED'
        ? `"${params.documentTitle}" was approved and is now in the document library.`
        : `"${params.documentTitle}" was rejected and is not published.${
            params.rejectionReason?.trim()
              ? ` Reason: ${params.rejectionReason.trim()}`
              : ''
          }`;

    for (const row of pendingRows) {
      const forUploader = row.recipientId === params.uploadedById;
      const message =
        forUploader && params.outcome === 'APPROVED'
          ? `Your document "${params.documentTitle}" was approved and is now in the library.`
          : forUploader && params.outcome === 'REJECTED'
            ? `Your document "${params.documentTitle}" was rejected and is not published.${
                params.rejectionReason?.trim()
                  ? ` Reason: ${params.rejectionReason.trim()}`
                  : ''
              }`
            : genericMessage;

      const updated = await this.prisma.notification.update({
        where: { id: row.id },
        data: {
          type:
            params.outcome === 'APPROVED'
              ? NotificationType.DOCUMENT_APPROVED
              : NotificationType.DOCUMENT_REJECTED,
          title:
            params.outcome === 'APPROVED'
              ? 'Document approved'
              : 'Document rejected',
          message,
          actionUrl: '/documents',
          isRead: true,
        },
      });
      this.gateway.emitNotificationUpdated(
        row.recipientId,
        updated as NotificationResponseDto,
      );
    }

    if (!approverRecipientIds.has(params.uploadedById)) {
      const type =
        params.outcome === 'APPROVED'
          ? NotificationType.DOCUMENT_APPROVED
          : NotificationType.DOCUMENT_REJECTED;
      const pref = await this.prisma.notificationPreference.findUnique({
        where: { userId_type: { userId: params.uploadedById, type } },
      });
      if (!pref || pref.enabled) {
        await this.createAndEmit({
          recipientId: params.uploadedById,
          type,
          title:
            params.outcome === 'APPROVED'
              ? 'Your document was approved'
              : 'Your document was rejected',
          message:
            params.outcome === 'APPROVED'
              ? `"${params.documentTitle}" is now available in the library.`
              : `"${params.documentTitle}" was rejected and is not published.${
                  params.rejectionReason?.trim()
                    ? ` Reason: ${params.rejectionReason.trim()}`
                    : ''
                }`,
          actionUrl: '/documents',
          relatedDocumentId: params.documentId,
        });
      }
    }
  }

  async notifyUsersWithPermission(
    permission: Permission,
    data: Omit<CreateNotificationDto, 'recipientId'>,
  ): Promise<void> {
    let userIds: string[];
    try {
      userIds = await this.permissionsService.getUsersWithPermission(permission);
    } catch (err) {
      this.logger.error(`Failed to get users with permission ${permission}`, err);
      return;
    }

    await Promise.all(
      userIds.map(async (recipientId) => {
        // Check if user has disabled this notification type
        const pref = await this.prisma.notificationPreference.findUnique({
          where: { userId_type: { userId: recipientId, type: data.type } },
        });
        if (pref && !pref.enabled) return;

        return this.createAndEmit({ ...data, recipientId }).catch((err) => {
          this.logger.error(`Failed to create notification for user ${recipientId}`, err);
        });
      }),
    );
  }

  async findForUser(userId: string, page: number, limit: number): Promise<NotificationResponseDto[]> {
    const notifications = await this.prisma.notification.findMany({
      where: { recipientId: userId },
      orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    });
    return notifications as NotificationResponseDto[];
  }

  async getUnreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({
      where: { recipientId: userId, isRead: false },
    });
  }

  async markAsRead(id: string, userId: string): Promise<NotificationResponseDto> {
    const result = await this.prisma.notification.updateMany({
      where: { id, recipientId: userId },
      data: { isRead: true },
    });
    if (result.count === 0) {
      throw new NotFoundException('Notification not found');
    }
    const notification = await this.prisma.notification.findUnique({ where: { id } });
    return notification as NotificationResponseDto;
  }

  async markAllAsRead(userId: string): Promise<{ updated: number }> {
    const result = await this.prisma.notification.updateMany({
      where: { recipientId: userId, isRead: false },
      data: { isRead: true },
    });
    return { updated: result.count };
  }

  async getPreferences(userId: string): Promise<NotificationPreferenceResponseDto[]> {
    const { NotificationType } = await import('@prisma/client');
    const allTypes = Object.values(NotificationType) as NotificationType[];

    const saved = await this.prisma.notificationPreference.findMany({
      where: { userId },
    });
    const savedMap = new Map(saved.map((p) => [p.type, p.enabled]));

    // Return all types, defaulting to enabled=true if no preference saved
    return allTypes.map((type) => ({
      type,
      enabled: savedMap.has(type) ? savedMap.get(type)! : true,
    }));
  }

  async updatePreference(userId: string, type: NotificationType, enabled: boolean): Promise<NotificationPreferenceResponseDto> {
    const pref = await this.prisma.notificationPreference.upsert({
      where: { userId_type: { userId, type } },
      update: { enabled },
      create: { userId, type, enabled },
    });
    return { type: pref.type, enabled: pref.enabled };
  }
}
