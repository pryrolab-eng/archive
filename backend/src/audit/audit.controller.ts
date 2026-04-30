import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { User } from '@prisma/client';

@Controller('audit')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get('me')
  async getMyLogs(@CurrentUser() user: User) {
    return this.auditService.getMyLogs(user.id);
  }

  @Get('user/:userId')
  @Roles('ADMIN')
  async getUserLogs(@Param('userId') userId: string) {
    return this.auditService.getUserLogs(userId);
  }
}
