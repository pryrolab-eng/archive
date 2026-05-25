import 'reflect-metadata';
import { Permission } from '@prisma/client';
import { PERMISSIONS_KEY } from '../permissions/decorators/permission.decorator';
import { UsersController } from './users.controller';

describe('UsersController permission metadata', () => {
  it('requires USER_VIEW to list and view users', () => {
    expect(
      Reflect.getMetadata(PERMISSIONS_KEY, UsersController.prototype.listAll),
    ).toEqual([Permission.USER_VIEW]);
    expect(
      Reflect.getMetadata(PERMISSIONS_KEY, UsersController.prototype.getUser),
    ).toEqual([Permission.USER_VIEW]);
  });

  it('requires PERMISSION_REVOKE to revoke a direct user permission', () => {
    expect(
      Reflect.getMetadata(
        PERMISSIONS_KEY,
        UsersController.prototype.revokePermission,
      ),
    ).toEqual([Permission.PERMISSION_REVOKE]);
  });
});
