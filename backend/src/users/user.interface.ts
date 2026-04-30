import type { UserStatus, Role } from '@prisma/client';

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name?: string;
  avatar?: string;
  roleId?: string;
  role?: Role;
  status: UserStatus;
  twoFactorEnabled: boolean;
  twoFactorSecret?: string;
  createdAt: string;
  lastLogin?: string;
  refreshTokenHash?: string;
  departmentId?: string | null;
  department?: { id: string; name: string };
}
