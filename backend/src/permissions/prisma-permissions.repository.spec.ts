import { Permission } from '@prisma/client';
import { PrismaPermissionsRepository } from './prisma-permissions.repository';

describe('PrismaPermissionsRepository', () => {
  it('returns role, direct, and effective permission sets separately', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          role: {
            permissions: [
              { permission: Permission.USER_VIEW },
              { permission: Permission.DOCUMENT_VIEW },
            ],
          },
          permissions: [
            { permission: Permission.USER_VIEW },
            { permission: Permission.PERMISSION_GRANT },
          ],
        }),
      },
    } as any;

    const repo = new PrismaPermissionsRepository(prisma);

    await expect(repo.getUserPermissionBreakdown('user-1')).resolves.toEqual({
      rolePermissions: [Permission.USER_VIEW, Permission.DOCUMENT_VIEW],
      directPermissions: [Permission.USER_VIEW, Permission.PERMISSION_GRANT],
      effectivePermissions: [
        Permission.USER_VIEW,
        Permission.DOCUMENT_VIEW,
        Permission.PERMISSION_GRANT,
      ],
    });
  });

  it('uses effective permissions for legacy permission checks', async () => {
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          role: { permissions: [{ permission: Permission.USER_VIEW }] },
          permissions: [{ permission: Permission.PERMISSION_GRANT }],
        }),
      },
    } as any;

    const repo = new PrismaPermissionsRepository(prisma);
    const permissions = await repo.getUserPermissions('user-1');

    expect(permissions.has(Permission.USER_VIEW)).toBe(true);
    expect(permissions.has(Permission.PERMISSION_GRANT)).toBe(true);
  });
});
