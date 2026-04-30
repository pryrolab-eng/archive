import type { NotificationType } from '@prisma/client';

export class NotificationResponseDto {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  actionUrl: string;
  relatedDocumentId?: string | null;
  createdAt: Date;
}
