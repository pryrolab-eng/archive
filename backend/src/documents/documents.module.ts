import { Module, forwardRef } from '@nestjs/common';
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

@Module({
  imports: [
    PermissionsModule,
    PrismaModule,
    StorageModule,
    SettingsModule,
    EventsModule,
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

