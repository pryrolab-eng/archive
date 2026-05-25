import { Module, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DocumentsController } from './documents.controller';
import { DOCUMENTS_REPOSITORY } from './documents.repository';
import { DocumentsService } from './documents.service';
import { PrismaDocumentsRepository } from './prisma-documents.repository';
import { PermissionsModule } from '../permissions/permissions.module';
import { StorageModule } from '../storage/storage.module';
import { SettingsModule } from '../settings/settings.module';
import { EventsModule } from '../events/events.module';
import { PrismaModule } from '../prisma/prisma.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    PermissionsModule,
    PrismaModule,
    StorageModule,
    SettingsModule,
    EventsModule,
    JwtModule.register({}),
    UsersModule,
    forwardRef(() => NotificationsModule),
  ],
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    PrismaDocumentsRepository,
    {
      provide: DOCUMENTS_REPOSITORY,
      useExisting: PrismaDocumentsRepository,
    },
  ],
})
export class DocumentsModule {}
