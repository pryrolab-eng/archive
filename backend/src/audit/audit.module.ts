import { Module } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditController } from './audit.controller';
import { AuditEventsService } from './audit-events.service';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [PrismaModule, NotificationsModule],
  controllers: [AuditController],
  providers: [AuditService, AuditEventsService],
  exports: [AuditService, AuditEventsService],
})
export class AuditModule {}
