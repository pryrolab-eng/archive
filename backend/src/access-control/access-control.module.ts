import { Module, Global } from '@nestjs/common';
import { AccessControlService } from './access-control.service';
import { DocumentPermissionGuard } from './document-permission.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { PermissionsModule } from '../permissions/permissions.module';

@Global()
@Module({
  imports: [PrismaModule, PermissionsModule],
  providers: [AccessControlService, DocumentPermissionGuard],
  exports: [AccessControlService, DocumentPermissionGuard],
})
export class AccessControlModule {}
