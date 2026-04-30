import { Controller, Get, UseGuards } from '@nestjs/common';
import { StatsService } from './stats.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/types/auth-user.type';
import { PermissionsService } from '../permissions/permissions.service';
import { Permission } from '@prisma/client';

@ApiTags('Stats')
@UseGuards(JwtAuthGuard)
@Controller('stats')
export class StatsController {
  constructor(
    private readonly statsService: StatsService,
    private readonly permissionsService: PermissionsService,
  ) {}

  @Get('summary')
  @ApiOperation({ summary: 'Get unified dashboard statistics' })
  async getSummary(@CurrentUser() user: AuthUser) {
    const perms = await this.permissionsService.getUserPermissions(user.userId);
    const hasDocumentViewAll = perms.has(Permission.DOCUMENT_VIEW_ALL);
    return this.statsService.getDashboardSummary({
      role: user.role,
      departmentId: user.departmentId ?? null,
      hasDocumentViewAll,
    });
  }

  @Get('overview')
  @ApiOperation({ summary: 'Get high-level counters and recent items' })
  async getOverview(@CurrentUser() user: AuthUser) {
    const perms = await this.permissionsService.getUserPermissions(user.userId);
    const hasDocumentViewAll = perms.has(Permission.DOCUMENT_VIEW_ALL);
    const counts = await this.statsService.getCounts();
    const recent = await this.statsService.getRecentDocuments({
      role: user.role,
      departmentId: user.departmentId ?? null,
      hasDocumentViewAll,
    });
    return { ...counts, recent };
  }

  @Get('storage-distribution')
  @ApiOperation({ summary: 'Get storage usage by provider' })
  async getStorageDistribution() {
    return this.statsService.getStorageStats();
  }

  @Get('file-activity')
  @ApiOperation({ summary: 'Get document activity trends' })
  async getFileActivity() {
    return this.statsService.getFileActivity();
  }

  @Get('storage-health')
  @ApiOperation({ summary: 'Real-time local storage health: quota usage, disk free, status' })
  async getStorageHealth() {
    return this.statsService.getStorageHealth();
  }
}
