import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { CreateAuditLogDto } from './dto/audit-log.dto';
import { sanitizeAuditDetails } from './audit-sanitizer';

export type AuditLogFilters = {
  userId?: string;
  action?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number | string;
};

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly socketGateway: NotificationsGateway,
  ) {}

  async log(dto: CreateAuditLogDto) {
    try {
      // Prisma expects details to be a JsonValue or undefined, not explicitly nullable if we want empty object.
      // We pass the payload inside a JSON field.
      const logEntry = await this.prisma.auditLog.create({
        data: {
          userId: dto.userId ?? null,
          action: dto.action,
          details: sanitizeAuditDetails(dto.details ?? {}),
          ipAddress: dto.ipAddress,
          userAgent: dto.userAgent,
        } as any,
        include: {
          user: {
            select: { id: true, name: true, email: true, avatar: true },
          },
        },
      });

      // Broadcast to specific user to see their own timeline in real-time
      if (logEntry.userId) {
        this.socketGateway.server
          .to(`user:${logEntry.userId}`)
          .emit('audit:new', logEntry);
      }

      // Broadcast to admins
      this.socketGateway.server.to('role:ADMIN').emit('audit:new', logEntry);

      return logEntry;
    } catch (err) {
      this.logger.error(
        `Failed to create audit log for action: ${dto.action}`,
        err,
      );
    }
  }

  async getMyLogs(userId: string) {
    return this.prisma.auditLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        user: { select: { id: true, name: true, avatar: true, email: true } },
      },
    });
  }

  async getUserLogs(targetUserId: string) {
    return this.prisma.auditLog.findMany({
      where: { userId: targetUserId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        user: { select: { id: true, name: true, avatar: true, email: true } },
      },
    });
  }

  async getGlobalLogs(limit = 15) {
    return this.queryLogs({ limit });
  }

  async queryLogs(filters: AuditLogFilters = {}) {
    const take = Math.min(Math.max(Number(filters.limit) || 50, 1), 200);
    const createdAt: Record<string, Date> = {};
    if (filters.dateFrom) createdAt.gte = new Date(filters.dateFrom);
    if (filters.dateTo) createdAt.lte = new Date(filters.dateTo);

    const where: Record<string, any> = {};
    if (filters.userId) where.userId = filters.userId;
    if (filters.action) where.action = filters.action;
    if (Object.keys(createdAt).length > 0) where.createdAt = createdAt;
    if (filters.category) {
      where.details = {
        path: ['category'],
        equals: filters.category,
      };
    }

    return this.prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take,
      include: {
        user: { select: { id: true, name: true, avatar: true, email: true } },
      },
    });
  }
}
