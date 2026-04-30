import { Module } from '@nestjs/common';
import { SharedController } from './shared.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [PrismaModule, StorageModule],
  controllers: [SharedController],
})
export class SharedModule {}
