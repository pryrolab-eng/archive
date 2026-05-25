import { Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { AuditEventsService } from '../audit/audit-events.service';
import { AUDIT_ACTION } from '../audit/audit.constants';

export type SafeSession = {
  id: string;
  userId: string;
  deviceLabel: string;
  ipAddress: string | null;
  lastIpAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  isCurrent: boolean;
};

type RequestLike = {
  ip?: string;
  connection?: { remoteAddress?: string };
  headers?: Record<string, string | string[] | undefined>;
};

@Injectable()
export class SessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditEvents: AuditEventsService,
  ) {}

  async createSession(input: {
    sessionId: string;
    userId: string;
    refreshToken: string;
    expiresAt: Date;
    req?: RequestLike;
  }) {
    const requestMeta = this.getRequestMeta(input.req);
    const session = await this.prisma.userSession.create({
      data: {
        id: input.sessionId,
        userId: input.userId,
        refreshTokenHash: await bcrypt.hash(input.refreshToken, 10),
        expiresAt: input.expiresAt,
        ipAddress: requestMeta.ipAddress,
        lastIpAddress: requestMeta.ipAddress,
        userAgent: requestMeta.userAgent,
        deviceLabel: this.describeDevice(requestMeta.userAgent),
      },
    });

    await this.auditEvents.record({
      userId: input.userId,
      action: AUDIT_ACTION.SESSION_CREATED,
      details: {
        sessionId: session.id,
        targetUserId: input.userId,
        deviceLabel: session.deviceLabel,
        ipAddress: requestMeta.ipAddress,
        status: 'success',
        message: 'Session created',
      },
      req: input.req,
    });

    return session;
  }

  async rotateSession(input: {
    sessionId: string;
    userId: string;
    oldRefreshToken: string;
    newRefreshToken: string;
    expiresAt: Date;
    req?: RequestLike;
  }): Promise<'rotated' | 'expired' | 'reused'> {
    const session = await this.prisma.userSession.findFirst({
      where: { id: input.sessionId, userId: input.userId },
    });

    if (!session || session.revokedAt) return 'expired';

    if (session.expiresAt <= new Date()) {
      await this.revokeById(session.id, {
        actorUserId: input.userId,
        reason: 'expired',
        action: AUDIT_ACTION.SESSION_EXPIRED,
        req: input.req,
      });
      return 'expired';
    }

    const matches = await bcrypt.compare(
      input.oldRefreshToken,
      session.refreshTokenHash,
    );
    if (!matches) {
      await this.revokeById(session.id, {
        actorUserId: input.userId,
        reason: 'refresh_token_reused',
        action: AUDIT_ACTION.REFRESH_TOKEN_REUSED,
        req: input.req,
      });
      return 'reused';
    }

    const requestMeta = this.getRequestMeta(input.req);
    await this.prisma.userSession.update({
      where: { id: session.id },
      data: {
        refreshTokenHash: await bcrypt.hash(input.newRefreshToken, 10),
        expiresAt: input.expiresAt,
        lastUsedAt: new Date(),
        lastIpAddress: requestMeta.ipAddress,
      },
    });

    await this.auditEvents.record({
      userId: input.userId,
      action: AUDIT_ACTION.SESSION_REFRESHED,
      details: {
        sessionId: session.id,
        targetUserId: input.userId,
        deviceLabel: session.deviceLabel,
        ipAddress: requestMeta.ipAddress,
        status: 'success',
        message: 'Session refreshed',
      },
      req: input.req,
    });

    return 'rotated';
  }

  async revokeCurrent(
    sessionId: string | undefined,
    userId: string,
    req?: RequestLike,
  ) {
    if (!sessionId) return;
    await this.revokeById(sessionId, {
      actorUserId: userId,
      reason: 'logout',
      req,
    });
  }

  async revokeOwnSession(
    userId: string,
    sessionId: string,
    currentSessionId?: string,
  ) {
    await this.ensureOwnedSession(userId, sessionId);
    await this.revokeById(sessionId, {
      actorUserId: userId,
      reason: 'user_revoked',
    });
    return { success: true, revokedCurrent: sessionId === currentSessionId };
  }

  async revokeUserSession(
    actorUserId: string,
    targetUserId: string,
    sessionId: string,
  ) {
    await this.ensureOwnedSession(targetUserId, sessionId);
    await this.revokeById(sessionId, {
      actorUserId,
      targetUserId,
      reason: 'admin_revoked',
    });
    return { success: true };
  }

  async revokeAllForUser(userId: string, reason = 'all_sessions_revoked') {
    await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.auditEvents.record({
      userId,
      action: AUDIT_ACTION.SESSION_REVOKED,
      details: {
        targetUserId: userId,
        status: 'success',
        reason,
        message: 'All sessions revoked',
      },
    });
  }

  async listForUser(
    userId: string,
    currentSessionId?: string,
  ): Promise<SafeSession[]> {
    const sessions = await this.prisma.userSession.findMany({
      where: {
        userId,
        OR: [{ revokedAt: null }, { id: currentSessionId }],
      },
      orderBy: { lastUsedAt: 'desc' },
      take: 50,
    });
    return sessions.map((session) => ({
      id: session.id,
      userId: session.userId,
      deviceLabel: session.deviceLabel ?? 'Unknown device',
      ipAddress: session.ipAddress,
      lastIpAddress: session.lastIpAddress,
      userAgent: session.userAgent,
      createdAt: session.createdAt,
      lastUsedAt: session.lastUsedAt,
      expiresAt: session.expiresAt,
      revokedAt: session.revokedAt,
      isCurrent: session.id === currentSessionId,
    }));
  }

  private async ensureOwnedSession(userId: string, sessionId: string) {
    const session = await this.prisma.userSession.findFirst({
      where: { id: sessionId, userId },
      select: { id: true },
    });
    if (!session) throw new NotFoundException('Session not found');
  }

  private async revokeById(
    sessionId: string,
    input: {
      actorUserId: string;
      targetUserId?: string;
      reason: string;
      action?: string;
      req?: RequestLike;
    },
  ) {
    const session = await this.prisma.userSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
    await this.auditEvents.record({
      userId: input.actorUserId,
      action: (input.action ?? AUDIT_ACTION.SESSION_REVOKED) as any,
      details: {
        sessionId,
        targetUserId: input.targetUserId ?? session.userId,
        deviceLabel: session.deviceLabel,
        ipAddress: session.lastIpAddress ?? session.ipAddress,
        status: 'success',
        reason: input.reason,
        message:
          input.action === AUDIT_ACTION.REFRESH_TOKEN_REUSED
            ? 'Refresh token reuse detected'
            : 'Session revoked',
      },
      req: input.req,
    });
  }

  private getRequestMeta(req?: RequestLike) {
    const userAgentHeader =
      req?.headers?.['user-agent'] ?? req?.headers?.['User-Agent'];
    const userAgent = Array.isArray(userAgentHeader)
      ? userAgentHeader.join(', ')
      : userAgentHeader;
    return {
      ipAddress: req?.ip ?? req?.connection?.remoteAddress ?? null,
      userAgent: userAgent ?? null,
    };
  }

  private describeDevice(userAgent?: string | null): string {
    if (!userAgent) return 'Unknown device';
    const browser = userAgent.includes('Edg/')
      ? 'Edge'
      : userAgent.includes('Chrome/')
        ? 'Chrome'
        : userAgent.includes('Firefox/')
          ? 'Firefox'
          : userAgent.includes('Safari/')
            ? 'Safari'
            : 'Browser';
    const os = userAgent.includes('Windows')
      ? 'Windows'
      : userAgent.includes('Mac OS')
        ? 'macOS'
        : userAgent.includes('Android')
          ? 'Android'
          : userAgent.includes('iPhone') || userAgent.includes('iPad')
            ? 'iOS'
            : 'Device';
    return `${browser} on ${os}`;
  }
}
