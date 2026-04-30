import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { CreateAuditLogDto } from './dto/audit-log.dto';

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
          userId: dto.userId,
          action: dto.action,
          details: dto.details ?? {},
          ipAddress: dto.ipAddress,
          userAgent: dto.userAgent,
        },
        include: {
          user: {
            select: { id: true, name: true, email: true, avatar: true },
          },
        },
      });

      // Broadcast to specific user to see their own timeline in real-time
      if (logEntry.userId) {
        this.socketGateway.server.to(`user:${logEntry.userId}`).emit('audit:new', logEntry);
      }
      
      // Broadcast to admins
      this.socketGateway.server.to('role:ADMIN').emit('audit:new', logEntry);

      return logEntry;
    } catch (err) {
      this.logger.error(`Failed to create audit log for action: ${dto.action}`, err);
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
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        user: { select: { id: true, name: true, avatar: true, email: true } },
      },
    });
  }
}
