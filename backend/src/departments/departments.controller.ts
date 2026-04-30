import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Permission } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../permissions/guards/permission.guard';
import { RequirePermission } from '../permissions/decorators/permission.decorator';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/types/auth-user.type';
import { PermissionsService } from '../permissions/permissions.service';

@ApiTags('Departments')
@UseGuards(JwtAuthGuard)
@Controller('departments')
export class DepartmentsController {
  constructor(
    private readonly departmentsService: DepartmentsService,
    private readonly permissionsService: PermissionsService,
  ) {}

  @Get('for-upload')
  @ApiOperation({ summary: 'Departments assignable when uploading a document' })
  async forUpload(@CurrentUser() user: AuthUser) {
    const perms = await this.permissionsService.getUserPermissions(user.userId);
    const hasDocumentViewAll = perms.has(Permission.DOCUMENT_VIEW_ALL);
    return this.departmentsService.listForUploadSelection(
      user.role,
      user.departmentId ?? null,
      hasDocumentViewAll,
    );
  }

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.DEPARTMENT_VIEW)
  @ApiOperation({ summary: 'List all departments' })
  findAll() {
    return this.departmentsService.findAll();
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.DEPARTMENT_VIEW)
  @ApiOperation({ summary: 'Get a single department' })
  findOne(@Param('id') id: string) {
    return this.departmentsService.findById(id);
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.DEPARTMENT_CREATE)
  @ApiOperation({ summary: 'Create a new department' })
  create(
    @Body() dto: CreateDepartmentDto,
    @Req() req: { user: { userId: string } },
  ) {
    return this.departmentsService.create(dto, req.user.userId);
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.DEPARTMENT_UPDATE)
  @ApiOperation({ summary: 'Update a department' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateDepartmentDto,
    @Req() req: { user: { userId: string } },
  ) {
    return this.departmentsService.update(id, dto, req.user.userId);
  }

  @Delete(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.DEPARTMENT_DELETE)
  @ApiOperation({ summary: 'Delete a department' })
  remove(
    @Param('id') id: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.departmentsService.delete(id, req.user.userId);
  }

  // ── Members ──────────────────────────────────────────────────────────

  @Get(':id/members')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.DEPARTMENT_VIEW)
  @ApiOperation({ summary: 'Get members of a department' })
  getMembers(@Param('id') id: string) {
    return this.departmentsService.getMembers(id);
  }

  @Post(':id/members/:userId')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.DEPARTMENT_MANAGE_MEMBERS)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Add a user to a department' })
  addMember(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.departmentsService.addMember(id, userId, req.user.userId);
  }

  @Delete(':id/members/:userId')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.DEPARTMENT_MANAGE_MEMBERS)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a user from a department' })
  removeMember(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.departmentsService.removeMember(id, userId, req.user.userId);
  }

  // ── Categories ───────────────────────────────────────────────────────

  @Get(':id/categories')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.DEPARTMENT_VIEW)
  @ApiOperation({ summary: 'Get categories assigned to a department' })
  getCategories(@Param('id') id: string) {
    return this.departmentsService.getCategories(id);
  }

  @Post(':id/categories/:categoryId')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.DEPARTMENT_UPDATE)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Assign a category to a department' })
  addCategory(
    @Param('id') id: string,
    @Param('categoryId') categoryId: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.departmentsService.addCategory(id, categoryId, req.user.userId);
  }

  @Delete(':id/categories/:categoryId')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.DEPARTMENT_UPDATE)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a category from a department' })
  removeCategory(
    @Param('id') id: string,
    @Param('categoryId') categoryId: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.departmentsService.removeCategory(id, categoryId, req.user.userId);
  }
}
