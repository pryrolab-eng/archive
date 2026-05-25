import { Injectable } from '@nestjs/common';
import type { Permission } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type {
  PermissionsRepository,
  UserPermissionBreakdown,
} from './permissions.repository';

@Injectable()
export class PrismaPermissionsRepository implements PermissionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Merges permissions from two sources:
   * 1. The user's assigned Role (via RolePermission)
   * 2. Explicit per-user overrides (via UserPermission)
   */
  async getUserPermissions(userId: string): Promise<Set<Permission>> {
    const breakdown = await this.getUserPermissionBreakdown(userId);
    return new Set(breakdown.effectivePermissions);
  }

  async getUserPermissionBreakdown(
    userId: string,
  ): Promise<UserPermissionBreakdown> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        permissions: { select: { permission: true } },
        role: {
          select: {
            permissions: { select: { permission: true } },
          },
        },
      },
    });

    const rolePermissions =
      user?.role?.permissions?.map((rp) => rp.permission) ?? [];
    const directPermissions = user?.permissions?.map((up) => up.permission) ?? [];
    const effectivePermissions = Array.from(
      new Set<Permission>([...rolePermissions, ...directPermissions]),
    );

    return {
      rolePermissions,
      directPermissions,
      effectivePermissions,
    };
  }

  async getUsersWithPermission(permission: Permission): Promise<string[]> {
    // Users with direct UserPermission
    const directUsers = await this.prisma.userPermission.findMany({
      where: { permission },
      select: { userId: true },
    });

    // Roles with this permission
    const rolePerms = await this.prisma.rolePermission.findMany({
      where: { permission },
      select: { roleId: true },
    });
    const roleIds = rolePerms.map((rp) => rp.roleId);

    // Users whose role has this permission
    const roleUsers = roleIds.length > 0
      ? await this.prisma.user.findMany({
          where: { roleId: { in: roleIds } },
          select: { id: true },
        })
      : [];

    const userIdSet = new Set<string>([
      ...directUsers.map((u) => u.userId),
      ...roleUsers.map((u) => u.id),
    ]);

    return Array.from(userIdSet);
  }

  async grant(userId: string, permission: Permission): Promise<void> {
    await this.prisma.userPermission.upsert({
      where: { userId_permission: { userId, permission } },
      update: {},
      create: { userId, permission },
    });
  }

  async revoke(userId: string, permission: Permission): Promise<void> {
    await this.prisma.userPermission.deleteMany({
      where: { userId, permission },
    });
  }
}
