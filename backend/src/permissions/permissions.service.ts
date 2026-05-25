import { Inject, Injectable } from '@nestjs/common';
import type { Permission } from '@prisma/client';
import { PERMISSIONS_REPOSITORY } from './permissions.constants';
import type {
  PermissionsRepository,
  UserPermissionBreakdown,
} from './permissions.repository';

@Injectable()
export class PermissionsService {
  constructor(
    @Inject(PERMISSIONS_REPOSITORY)
    private readonly permissionsRepository: PermissionsRepository,
  ) {}

  /**
   * Returns the merged effective permission set for a user:
   * (permissions from their assigned Role) UNION (explicit UserPermission overrides)
   */
  async getUserPermissions(userId: string): Promise<Set<Permission>> {
    return this.permissionsRepository.getUserPermissions(userId);
  }

  async getUserPermissionBreakdown(
    userId: string,
  ): Promise<UserPermissionBreakdown> {
    return this.permissionsRepository.getUserPermissionBreakdown(userId);
  }

  async hasAll(userId: string, permissions: Permission[]): Promise<boolean> {
    if (permissions.length === 0) return true;
    const set = await this.getUserPermissions(userId);
    return permissions.every((p) => set.has(p));
  }

  async getUsersWithPermission(permission: Permission): Promise<string[]> {
    return this.permissionsRepository.getUsersWithPermission(permission);
  }

  async grant(userId: string, permission: Permission): Promise<void> {
    return this.permissionsRepository.grant(userId, permission);
  }

  async revoke(userId: string, permission: Permission): Promise<void> {
    return this.permissionsRepository.revoke(userId, permission);
  }
}
