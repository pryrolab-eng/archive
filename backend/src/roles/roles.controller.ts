import {
  Controller, Get, Post, Patch, Delete,
  Param, Body, UseGuards, NotFoundException, BadRequestException,
  ConflictException, ParseEnumPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Permission } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../permissions/guards/permission.guard';
import { RequirePermission } from '../permissions/decorators/permission.decorator';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Roles')
@UseGuards(JwtAuthGuard)
@Controller('roles')
export class RolesController {
  constructor(private readonly prisma: PrismaService) {}

  private readonly systemRoles = ['ADMIN', 'USER'];
  private readonly validPermissions = new Set(Object.values(Permission));

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.ROLE_VIEW)
  @ApiOperation({ summary: 'List all roles with their permissions' })
  async findAll() {
    return this.prisma.role.findMany({
      include: { permissions: { select: { permission: true } } },
      orderBy: { name: 'asc' },
    });
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.ROLE_VIEW)
  @ApiOperation({ summary: 'Get a single role with its permissions' })
  async findOne(@Param('id') id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: { permissions: { select: { permission: true } } },
    });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }

  @Post()
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.ROLE_CREATE)
  @ApiOperation({ summary: 'Create a new role' })
  async create(@Body() body: { name: string; description?: string; permissions?: Permission[] }) {
    if (!body.name?.trim()) throw new BadRequestException('Role name is required');
    this.assertValidPermissions(body.permissions);
    return this.prisma.role.create({
      data: {
        name: body.name.trim().toUpperCase(),
        description: body.description,
        permissions: body.permissions?.length
          ? { create: body.permissions.map(p => ({ permission: p })) }
          : undefined,
      },
      include: { permissions: { select: { permission: true } } },
    });
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.ROLE_UPDATE)
  @ApiOperation({ summary: 'Update role name/description' })
  async update(
    @Param('id') id: string,
    @Body() body: { name?: string; description?: string },
  ) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
    if (body.name && this.systemRoles.includes(role.name)) {
      throw new BadRequestException('Cannot rename system roles ADMIN or USER');
    }
    return this.prisma.role.update({
      where: { id },
      data: {
        name: body.name?.trim().toUpperCase() ?? role.name,
        description: body.description ?? role.description,
      },
      include: { permissions: { select: { permission: true } } },
    });
  }

  @Delete(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.ROLE_DELETE)
  @ApiOperation({ summary: 'Delete a role (cannot delete ADMIN or USER)' })
  async remove(@Param('id') id: string) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
    if (this.systemRoles.includes(role.name)) {
      throw new BadRequestException('Cannot delete system roles ADMIN or USER');
    }
    const [userCount, departmentCount] = await Promise.all([
      this.prisma.user.count({ where: { roleId: id } }),
      this.prisma.department.count({ where: { defaultRoleId: id } }),
    ]);
    if (userCount > 0 || departmentCount > 0) {
      throw new ConflictException(
        'Cannot delete a role assigned to users or department defaults',
      );
    }
    await this.prisma.role.delete({ where: { id } });
    return { success: true };
  }

  // ── Permission management for a role ──────────────────────────────────

  @Post(':id/permissions/:permission')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.ROLE_UPDATE)
  @ApiOperation({ summary: 'Grant a permission to a role' })
  async grantPermission(
    @Param('id') id: string,
    @Param('permission', new ParseEnumPipe(Permission)) permission: Permission,
  ) {
    await this.ensureMutableRolePermissions(id);
    await this.prisma.rolePermission.upsert({
      where: { roleId_permission: { roleId: id, permission } },
      update: {},
      create: { roleId: id, permission },
    });
    return { success: true };
  }

  @Delete(':id/permissions/:permission')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.ROLE_UPDATE)
  @ApiOperation({ summary: 'Revoke a permission from a role' })
  async revokePermission(
    @Param('id') id: string,
    @Param('permission', new ParseEnumPipe(Permission)) permission: Permission,
  ) {
    await this.ensureMutableRolePermissions(id);
    await this.prisma.rolePermission.deleteMany({
      where: { roleId: id, permission },
    });
    return { success: true };
  }

  @Patch(':id/permissions')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.ROLE_UPDATE)
  @ApiOperation({ summary: 'Replace all permissions for a role at once' })
  async setPermissions(
    @Param('id') id: string,
    @Body() body: { permissions: Permission[] },
  ) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
    if (role.name === 'ADMIN') {
      throw new BadRequestException('Cannot change ADMIN role permissions');
    }
    this.assertValidPermissions(body.permissions);
    const permissions = body.permissions ?? [];

    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { roleId: id } }),
      ...(permissions.length
        ? [
            this.prisma.rolePermission.createMany({
              data: permissions.map(p => ({ roleId: id, permission: p })),
              skipDuplicates: true,
            }),
          ]
        : []),
    ]);

    return this.prisma.role.findUnique({
      where: { id },
      include: { permissions: { select: { permission: true } } },
    });
  }

  private async ensureMutableRolePermissions(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
    if (role.name === 'ADMIN') {
      throw new BadRequestException('Cannot change ADMIN role permissions');
    }
  }

  private assertValidPermissions(permissions?: Permission[]) {
    if (!permissions) return;
    if (!Array.isArray(permissions)) {
      throw new BadRequestException('permissions must be an array');
    }
    const invalidPermission = permissions.find(
      (permission) => !this.validPermissions.has(permission),
    );
    if (invalidPermission) {
      throw new BadRequestException(`Invalid permission: ${invalidPermission}`);
    }
  }
}
