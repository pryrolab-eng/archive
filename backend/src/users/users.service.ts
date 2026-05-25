import { Inject, Injectable, ForbiddenException } from '@nestjs/common';
import type { UserStatus } from '@prisma/client';
import { User } from './user.interface';
import { USERS_REPOSITORY } from './users.repository';
import type { UsersRepository } from './users.repository';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(
    @Inject(USERS_REPOSITORY)
    private readonly usersRepository: UsersRepository,
    private readonly prisma: PrismaService,
  ) {}

  async findAll(): Promise<User[]> {
    return this.usersRepository.findAll();
  }

  async findByEmail(email: string): Promise<User | undefined> {
    return this.usersRepository.findByEmail(email);
  }

  async findById(id: string): Promise<User | undefined> {
    return this.usersRepository.findById(id);
  }

  async create(
    email: string,
    passwordHash: string,
    name?: string,
  ): Promise<User> {
    return this.usersRepository.create(email, passwordHash, name);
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
    requesterId?: string,
  ): Promise<User> {
    // 1. Prevent self-suspension
    if (requesterId && id === requesterId && data.status === 'SUSPENDED') {
      throw new ForbiddenException(
        'Administrators cannot suspend their own accounts.',
      );
    }

    // 2. Prevent the last active Admin from removing their own Admin role or status
    if (requesterId && id === requesterId && (data.roleId || data.status)) {
      const user = await this.findById(id);
      if (user?.role?.name === 'ADMIN') {
        const adminRole = await this.prisma.role.findFirst({
          where: { name: 'ADMIN' },
        });
        if (adminRole) {
          const activeAdminsCount = await this.prisma.user.count({
            where: {
              roleId: adminRole.id,
              status: 'ACTIVE',
            },
          });

          // If they are checking to change role or set to something other than active, and they're the last one
          const isChangingRoleToNonAdmin =
            data.roleId && data.roleId !== adminRole.id;
          const isChangingStatusToInactive =
            data.status && data.status !== 'ACTIVE';

          if (
            activeAdminsCount <= 1 &&
            (isChangingRoleToNonAdmin || isChangingStatusToInactive)
          ) {
            throw new ForbiddenException(
              'You are the last active administrator. You must designate another active administrator before changing your role or status.',
            );
          }
        }
      }
    }

    return this.usersRepository.update(id, data);
  }

  async exportActivityCsv(userId: string): Promise<string> {
    const [uploads, accessRequests, reviews] = await Promise.all([
      this.prisma.document.findMany({
        where: { uploadedById: userId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.accessRequest.findMany({
        where: { userId },
        include: { document: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.document.findMany({
        where: { reviewedById: userId },
        orderBy: { reviewedAt: 'desc' },
      }),
    ]);

    let csv = 'Timestamp,Type,Target,Status/Detail\n';

    uploads.forEach((d) => {
      csv += `${d.createdAt.toISOString()},UPLOAD,Document: ${d.title},${d.status}\n`;
    });

    accessRequests.forEach((r) => {
      csv += `${r.createdAt.toISOString()},ACCESS_REQUEST,Document: ${r.document.title},${r.status}\n`;
    });

    reviews.forEach((d) => {
      csv += `${d.reviewedAt?.toISOString() ?? ''},REVIEW,Document: ${d.title},${d.status}\n`;
    });

    return csv;
  }
}
