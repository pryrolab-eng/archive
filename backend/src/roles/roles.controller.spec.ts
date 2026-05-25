import { BadRequestException, ConflictException } from '@nestjs/common';
import { Permission } from '@prisma/client';
import { RolesController } from './roles.controller';

describe('RolesController', () => {
  it('does not allow system roles to be renamed', async () => {
    const prisma = {
      role: {
        findUnique: jest.fn().mockResolvedValue({ id: 'role-1', name: 'ADMIN' }),
        update: jest.fn(),
      },
    } as any;

    const controller = new RolesController(prisma);

    await expect(
      controller.update('role-1', { name: 'SUPERADMIN' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.role.update).not.toHaveBeenCalled();
  });

  it('blocks deleting roles still referenced by users or departments', async () => {
    const prisma = {
      role: {
        findUnique: jest.fn().mockResolvedValue({ id: 'role-1', name: 'EDITOR' }),
        delete: jest.fn(),
      },
      user: { count: jest.fn().mockResolvedValue(1) },
      department: { count: jest.fn().mockResolvedValue(0) },
    } as any;

    const controller = new RolesController(prisma);

    await expect(controller.remove('role-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.role.delete).not.toHaveBeenCalled();
  });

  it('does not allow ADMIN role permissions to be replaced', async () => {
    const prisma = {
      role: {
        findUnique: jest.fn().mockResolvedValue({ id: 'role-1', name: 'ADMIN' }),
      },
    } as any;

    const controller = new RolesController(prisma);

    await expect(
      controller.setPermissions('role-1', {
        permissions: [Permission.USER_VIEW],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
