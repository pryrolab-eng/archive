import { Module, forwardRef } from '@nestjs/common';
import { AccessRequestsService } from './access-requests.service';
import { AccessRequestsController } from './access-requests.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { PermissionsModule } from '../permissions/permissions.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [PrismaModule, PermissionsModule, forwardRef(() => NotificationsModule)],
  providers: [AccessRequestsService],
  controllers: [AccessRequestsController],
})
export class AccessRequestsModule {}
