import type { Permission } from '@prisma/client';

export interface UserPermissionBreakdown {
  rolePermissions: Permission[];
  directPermissions: Permission[];
  effectivePermissions: Permission[];
}

export interface PermissionsRepository {
  getUserPermissions(userId: string): Promise<Set<Permission>>;
  getUserPermissionBreakdown(userId: string): Promise<UserPermissionBreakdown>;
  getUsersWithPermission(permission: Permission): Promise<string[]>;
  grant(userId: string, permission: Permission): Promise<void>;
  revoke(userId: string, permission: Permission): Promise<void>;
}

