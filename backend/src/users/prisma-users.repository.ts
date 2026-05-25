import { Injectable } from '@nestjs/common';
import type { UserStatus } from '@prisma/client';
import { User } from './user.interface';
import { UsersRepository } from './users.repository';
import { PrismaService } from '../prisma/prisma.service';

function toUser(row: any): User {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.passwordHash,
    name: row.name ?? undefined,
    avatar: row.avatar ?? undefined,
    roleId: row.roleId ?? undefined,
    role: row.role ?? undefined,
    status: row.status as UserStatus,
    twoFactorEnabled: row.twoFactorEnabled,
    twoFactorSecret: row.twoFactorSecret ?? undefined,
    createdAt: row.createdAt.toISOString(),
    lastLogin: row.lastLogin?.toISOString() ?? undefined,
    departmentId: row.departmentId ?? undefined,
    department: row.department
      ? { id: row.department.id, name: row.department.name }
      : undefined,
  };
}

@Injectable()
export class PrismaUsersRepository implements UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<User[]> {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      include: { role: true },
    });
    return users.map(toUser);
  }

  async findByEmail(email: string): Promise<User | undefined> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      include: { role: true },
    });
    if (!user) return undefined;
    return toUser(user);
  }

  async findById(id: string): Promise<User | undefined> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { role: true, department: { select: { id: true, name: true } } },
    });
    if (!user) return undefined;
    return toUser(user);
  }

  async create(
    email: string,
    passwordHash: string,
    name?: string,
  ): Promise<User> {
    const userRole = await this.prisma.role.findUnique({
      where: { name: 'USER' },
    });
    const user = await this.prisma.user.create({
      data: {
        email: email.toLowerCase(),
        passwordHash,
        name,
        roleId: userRole?.id,
      },
      include: { role: true },
    });
    return toUser(user);
  }

  async update(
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
  ): Promise<User> {
    const user = await this.prisma.user.update({
      where: { id },
      data: {
        ...data,
        email: data.email ? data.email.toLowerCase() : undefined,
      },
      include: { role: true },
    });
    return toUser(user);
  }
}
