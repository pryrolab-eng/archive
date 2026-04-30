import { Module } from '@nestjs/common';
import { PERMISSIONS_REPOSITORY } from './permissions.constants';
import { PrismaPermissionsRepository } from './prisma-permissions.repository';
import { PermissionsService } from './permissions.service';

@Module({
  providers: [
    PermissionsService,
    PrismaPermissionsRepository,
    {
      provide: PERMISSIONS_REPOSITORY,
      useExisting: PrismaPermissionsRepository,
    },
  ],
  exports: [PermissionsService],
})
export class PermissionsModule {}

