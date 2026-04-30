import { Body, Controller, Get, Param, Post, Patch, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiResponse } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../permissions/guards/permission.guard';
import { RequirePermission } from '../permissions/decorators/permission.decorator';
import { Permission } from '@prisma/client';
import type { AuthUser } from '../auth/types/auth-user.type';
import { AccessRequestsService } from './access-requests.service';
import { CreateAccessRequestDto } from './dto/create-access-request.dto';
import { ResolveAccessRequestDto, AccessRequestAction } from './dto/resolve-access-request.dto';

@ApiTags('Access Requests')
@UseGuards(JwtAuthGuard)
@Controller('access-requests')
export class AccessRequestsController {
  constructor(private readonly accessRequestsService: AccessRequestsService) {}

  @Post()
  @ApiOperation({ summary: 'Submit a new access request for a restricted document' })
  @ApiBody({ type: CreateAccessRequestDto })
  async createRequest(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAccessRequestDto,
  ) {
    return this.accessRequestsService.create(
      user.userId,
      dto.documentId,
      dto.permissions,
      dto.reason,
    );
  }

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.ACCESS_REQUEST_VIEW)
  @ApiOperation({ summary: 'List all pending access requests' })
  async listPending() {
    return this.accessRequestsService.listPending();
  }

  @Patch(':id/resolve')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.ACCESS_REQUEST_REVIEW)
  @ApiOperation({ summary: 'Resolve a pending access request' })
  @ApiBody({ type: ResolveAccessRequestDto })
  async resolve(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: ResolveAccessRequestDto,
  ) {
    if (dto.action === AccessRequestAction.APPROVE) {
      return this.accessRequestsService.approve(id, user.userId);
    }
    return this.accessRequestsService.reject(id, user.userId);
  }

  @Post(':id/approve')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.ACCESS_REQUEST_REVIEW)
  @ApiOperation({ summary: 'Approve a request' })
  async approve(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.accessRequestsService.approve(id, user.userId);
  }

  @Post(':id/reject')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.ACCESS_REQUEST_REVIEW)
  @ApiOperation({ summary: 'Reject a request' })
  async reject(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.accessRequestsService.reject(id, user.userId);
  }
}
