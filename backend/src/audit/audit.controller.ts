import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/types/auth-user.type';

@Controller('audit')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @Roles('ADMIN')
  async getLogs(
    @Query('userId') userId?: string,
    @Query('action') action?: string,
    @Query('category') category?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('limit') limit?: string,
  ) {
    return this.auditService.queryLogs({
      userId,
      action,
      category,
      dateFrom,
      dateTo,
      limit,
    });
  }

  @Get('me')
  async getMyLogs(@CurrentUser() user: AuthUser) {
    return this.auditService.getMyLogs(user.userId);
  }

  @Get('user/:userId')
  @Roles('ADMIN')
  async getUserLogs(@Param('userId') userId: string) {
    return this.auditService.getUserLogs(userId);
  }
}
