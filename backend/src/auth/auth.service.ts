import {
  ConflictException,
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { createHash, randomUUID } from 'crypto';
import { generateSecret, generateURI, verifySync } from 'otplib';
import * as qrcode from 'qrcode';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { EmailService } from '../email/email.service';
import { AuditEventsService } from '../audit/audit-events.service';
import { AUDIT_ACTION } from '../audit/audit.constants';
import { SessionsService } from '../sessions/sessions.service';

export interface LoginResponse {
  accessToken?: string;
  refreshToken?: string;
  refreshTokenExpiresAt?: Date;
  requires2fa?: boolean;
  mfaToken?: string;
}

type PasswordResetPayload = {
  sub: string;
  email: string;
  passwordVersion: string;
  purpose: 'password-reset';
};

type MfaPayload = {
  sub: string;
  isMfaPending?: boolean;
};

type RefreshPayload = {
  sub: string;
  sessionId: string;
  purpose: 'refresh';
};

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
    private readonly auditEvents: AuditEventsService,
    private readonly sessionsService: SessionsService,
  ) {}

  async register(dto: RegisterDto, req?: any): Promise<AuthTokens> {
    const { email, password, name } = dto;
    const existingUser = await this.usersService.findByEmail(email);
    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.usersService.create(email, passwordHash, name);

    return this.createSessionTokens(
      user.id,
      user.email,
      user.role?.name ?? '',
      req,
    );
  }

  async login(
    email: string,
    password: string,
    req?: any,
  ): Promise<LoginResponse> {
    const normalizedEmail = email.toLowerCase();
    const user = await this.usersService.findByEmail(normalizedEmail);
    if (!user) {
      await this.auditEvents.record({
        userId: null,
        action: AUDIT_ACTION.USER_LOGIN_FAILED,
        details: {
          email: normalizedEmail,
          status: 'failed',
          message: 'Login failed',
          reason: 'invalid_credentials',
        },
        req,
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
      await this.auditEvents.record({
        userId: user.id,
        action: AUDIT_ACTION.USER_LOGIN_FAILED,
        details: {
          email: user.email,
          status: 'failed',
          message: 'Login failed',
          reason: 'invalid_credentials',
        },
        req,
      });
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.twoFactorEnabled) {
      // Return a temporary token for 2FA verification
      const mfaToken = this.jwtService.sign(
        { sub: user.id, isMfaPending: true },
        { expiresIn: '5m' },
      );
      return { requires2fa: true, mfaToken };
    }

    await this.usersService.update(user.id, { lastLogin: new Date() });
    await this.auditEvents.record({
      userId: user.id,
      action: AUDIT_ACTION.USER_LOGIN,
      details: {
        email: user.email,
        status: 'success',
        message: 'User logged in',
      },
      req,
    });
    return this.createSessionTokens(
      user.id,
      user.email,
      user.role?.name ?? '',
      req,
    );
  }

  async forgotPassword(
    email: string,
    req?: any,
  ): Promise<{ message: string; resetUrl?: string }> {
    const normalizedEmail = email.toLowerCase();
    const user = await this.usersService.findByEmail(normalizedEmail);
    const message =
      'If an account exists for that email, a password reset link has been prepared.';

    if (!user) {
      await this.auditEvents.record({
        userId: null,
        action: AUDIT_ACTION.PASSWORD_RESET_REQUESTED,
        details: {
          email: normalizedEmail,
          status: 'accepted',
          message: 'Password reset requested',
          accountFound: false,
        },
        req,
      });
      return { message };
    }

    await this.auditEvents.record({
      userId: user.id,
      action: AUDIT_ACTION.PASSWORD_RESET_REQUESTED,
      details: {
        email: user.email,
        status: 'accepted',
        message: 'Password reset requested',
        accountFound: true,
      },
      req,
    });

    const token = this.jwtService.sign(
      {
        sub: user.id,
        email: user.email,
        passwordVersion: this.hashPasswordVersion(user.passwordHash),
        purpose: 'password-reset',
      },
      { expiresIn: '30m' },
    );

    const resetUrl = this.buildResetUrl(token);

    await this.emailService.sendPasswordResetEmail({
      to: user.email,
      userName: user.name || user.email,
      resetUrl,
    });

    if (process.env.NODE_ENV !== 'production') {
      return { message, resetUrl };
    }

    return { message };
  }

  async resetPassword(
    token: string,
    password: string,
    req?: any,
  ): Promise<{ success: boolean }> {
    let payload: PasswordResetPayload;
    try {
      payload = this.jwtService.verify<PasswordResetPayload>(token);
    } catch {
      await this.auditEvents.record({
        userId: null,
        action: AUDIT_ACTION.PASSWORD_RESET_FAILED,
        details: {
          status: 'failed',
          message: 'Password reset failed',
          reason: 'invalid_or_expired',
        },
        req,
      });
      throw new BadRequestException(
        'Password reset link is invalid or expired',
      );
    }

    if (payload.purpose !== 'password-reset') {
      await this.auditEvents.record({
        userId: payload.sub ?? null,
        action: AUDIT_ACTION.PASSWORD_RESET_FAILED,
        details: {
          status: 'failed',
          message: 'Password reset failed',
          reason: 'invalid_purpose',
        },
        req,
      });
      throw new BadRequestException(
        'Password reset link is invalid or expired',
      );
    }

    const user = await this.usersService.findById(payload.sub);
    if (
      !user ||
      user.email !== payload.email ||
      this.hashPasswordVersion(user.passwordHash) !== payload.passwordVersion
    ) {
      await this.auditEvents.record({
        userId: payload.sub ?? null,
        action: AUDIT_ACTION.PASSWORD_RESET_FAILED,
        details: {
          email: payload.email,
          status: 'failed',
          message: 'Password reset failed',
          reason: 'invalid_or_expired',
        },
        req,
      });
      throw new BadRequestException(
        'Password reset link is invalid or expired',
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await this.usersService.update(user.id, {
      passwordHash,
      refreshTokenHash: null,
    });
    await this.sessionsService.revokeAllForUser(user.id, 'password_reset');

    await this.auditEvents.record({
      userId: user.id,
      action: AUDIT_ACTION.PASSWORD_RESET_COMPLETED,
      details: {
        email: user.email,
        status: 'success',
        message: 'Password reset completed',
      },
      req,
    });

    return { success: true };
  }

  async generate2FASecret(
    userId: string,
  ): Promise<{ secret: string; qrCodeUrl: string }> {
    const user = await this.usersService.findById(userId);
    if (!user) throw new UnauthorizedException();

    const secret = generateSecret();
    const appName = this.configService.get<string>(
      'APP_NAME',
      'Ubumwe Archive',
    );
    const otpauthUrl = generateURI({
      secret,
      label: user.email,
      issuer: appName,
    });
    const qrCodeUrl = await qrcode.toDataURL(otpauthUrl);

    // Store secret temporarily (user must verify to enable)
    await this.usersService.update(userId, { twoFactorSecret: secret });

    return { secret, qrCodeUrl };
  }

  async enable2FA(userId: string, code: string): Promise<{ success: boolean }> {
    const user = await this.usersService.findById(userId);
    if (!user || !user.twoFactorSecret) {
      throw new BadRequestException('2FA not initialized');
    }

    const result = verifySync({
      token: code,
      secret: user.twoFactorSecret,
    });

    if (!result.valid) {
      throw new BadRequestException('Invalid verification code');
    }

    await this.usersService.update(userId, { twoFactorEnabled: true });
    return { success: true };
  }

  async disable2FA(userId: string): Promise<{ success: boolean }> {
    await this.usersService.update(userId, {
      twoFactorEnabled: false,
      twoFactorSecret: null,
    });
    return { success: true };
  }

  async verify2FALogin(
    mfaToken: string,
    code: string,
    req?: any,
  ): Promise<AuthTokens> {
    let payload: MfaPayload;
    try {
      payload = this.jwtService.verify<MfaPayload>(mfaToken);
    } catch {
      throw new UnauthorizedException('MFA token expired or invalid');
    }

    if (!payload.isMfaPending) {
      throw new UnauthorizedException('Invalid MFA token');
    }

    const user = await this.usersService.findById(payload.sub);
    if (!user || !user.twoFactorSecret) {
      throw new UnauthorizedException('MFA not enabled for this account');
    }

    const result = verifySync({
      token: code,
      secret: user.twoFactorSecret,
    });

    if (!result.valid) {
      throw new UnauthorizedException('Invalid verification code');
    }

    await this.usersService.update(user.id, { lastLogin: new Date() });
    await this.auditEvents.record({
      userId: user.id,
      action: AUDIT_ACTION.USER_LOGIN,
      details: {
        email: user.email,
        status: 'success',
        message: 'User logged in with two-factor authentication',
      },
      req,
    });
    return this.createSessionTokens(
      user.id,
      user.email,
      user.role?.name ?? '',
      req,
    );
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ success: boolean }> {
    const user = await this.usersService.findById(userId);
    if (!user) throw new UnauthorizedException('User not found');

    const passwordMatch = await bcrypt.compare(
      currentPassword,
      user.passwordHash,
    );
    if (!passwordMatch) {
      throw new BadRequestException('Current password is incorrect');
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await this.usersService.update(userId, { passwordHash: newHash });
    await this.sessionsService.revokeAllForUser(userId, 'password_changed');
    return { success: true };
  }

  async refreshToken(token: string, req?: any): Promise<AuthTokens> {
    try {
      const payload = this.jwtService.verify<RefreshPayload>(token);
      if (payload.purpose !== 'refresh' || !payload.sessionId) {
        throw new UnauthorizedException('Access Denied');
      }
      const user = await this.usersService.findById(payload.sub);

      if (!user) {
        throw new UnauthorizedException('Access Denied');
      }

      const expiresAt = this.getRefreshExpiry();
      const newRefreshToken = this.jwtService.sign(
        {
          sub: user.id,
          sessionId: payload.sessionId,
          purpose: 'refresh',
        },
        { expiresIn: '7d' },
      );

      const result = await this.sessionsService.rotateSession({
        sessionId: payload.sessionId,
        userId: user.id,
        oldRefreshToken: token,
        newRefreshToken,
        expiresAt,
        req,
      });
      if (result !== 'rotated') {
        throw new UnauthorizedException('Access Denied');
      }

      return {
        accessToken: this.signAccessToken(
          user.id,
          user.email,
          user.role?.name ?? '',
          payload.sessionId,
        ),
        refreshToken: newRefreshToken,
        refreshTokenExpiresAt: expiresAt,
      };
    } catch {
      throw new UnauthorizedException('Access Denied');
    }
  }

  async logout(userId: string, sessionId?: string, req?: any) {
    await this.usersService.update(userId, { refreshTokenHash: null });
    await this.sessionsService.revokeCurrent(sessionId, userId, req);
  }

  async getSessions(userId: string, currentSessionId?: string) {
    return this.sessionsService.listForUser(userId, currentSessionId);
  }

  async revokeOwnSession(
    userId: string,
    sessionId: string,
    currentSessionId?: string,
  ) {
    return this.sessionsService.revokeOwnSession(
      userId,
      sessionId,
      currentSessionId,
    );
  }

  private async createSessionTokens(
    userId: string,
    email: string,
    role: string,
    req?: any,
  ): Promise<AuthTokens> {
    const sessionId = randomUUID();
    const expiresAt = this.getRefreshExpiry();
    const refreshToken = this.jwtService.sign(
      { sub: userId, sessionId, purpose: 'refresh' },
      { expiresIn: '7d' },
    );
    await this.sessionsService.createSession({
      sessionId,
      userId,
      refreshToken,
      expiresAt,
      req,
    });
    return {
      accessToken: this.signAccessToken(userId, email, role, sessionId),
      refreshToken,
      refreshTokenExpiresAt: expiresAt,
    };
  }

  private signAccessToken(
    userId: string,
    email: string,
    role: string,
    sessionId: string,
  ): string {
    return this.jwtService.sign(
      { sub: userId, email, role, sessionId },
      { expiresIn: '15m' },
    );
  }

  private getRefreshExpiry(): Date {
    return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  }

  private hashPasswordVersion(passwordHash: string): string {
    return createHash('sha256').update(passwordHash).digest('hex');
  }

  private buildResetUrl(token: string): string {
    const configuredUrl = this.configService.get<string>('FRONTEND_URL');
    const corsOrigin = this.configService.get<string>('CORS_ORIGIN');
    const frontendUrl =
      configuredUrl ||
      corsOrigin?.split(',')[0]?.trim() ||
      'http://localhost:3001';
    return `${frontendUrl.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
  }
}
