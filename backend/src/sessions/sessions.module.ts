import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';
import { SessionsService } from './sessions.service';

@Module({
  imports: [PrismaModule, AuditModule],
  providers: [SessionsService],
  exports: [SessionsService],
})
export class SessionsModule {}
