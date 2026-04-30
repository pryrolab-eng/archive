import type { Permission } from '@prisma/client';

export interface PermissionsRepository {
  getUserPermissions(userId: string): Promise<Set<Permission>>;
  getUsersWithPermission(permission: Permission): Promise<string[]>;
  grant(userId: string, permission: Permission): Promise<void>;
  revoke(userId: string, permission: Permission): Promise<void>;
}

