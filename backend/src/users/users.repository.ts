import type { UserStatus } from '@prisma/client';
import { User } from './user.interface';

export const USERS_REPOSITORY = 'USERS_REPOSITORY';

export interface UsersRepository {
  findAll(): Promise<User[]>;
  findByEmail(email: string): Promise<User | undefined>;
  findById(id: string): Promise<User | undefined>;
  create(email: string, passwordHash: string, name?: string): Promise<User>;
  update(
    id: string,
    data: {
      email?: string;
      name?: string | null;
      avatar?: string | null;
      roleId?: string;
      status?: UserStatus;
      twoFactorEnabled?: boolean;
      twoFactorSecret?: string | null;
      lastLogin?: Date;
      passwordHash?: string;
      refreshTokenHash?: string | null;
    },
  ): Promise<User>;
}
