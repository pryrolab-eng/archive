import { IsBoolean, IsEnum } from 'class-validator';
import { NotificationType } from '@prisma/client';

export class UpdateNotificationPreferenceDto {
  @IsEnum(NotificationType)
  type: NotificationType;

  @IsBoolean()
  enabled: boolean;
}

export class NotificationPreferenceResponseDto {
  type: NotificationType;
  enabled: boolean;
}
