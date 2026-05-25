import { BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';

jest.mock('otplib', () => ({
  generateSecret: jest.fn(() => 'secret'),
  generateURI: jest.fn(() => 'otpauth://test'),
  verifySync: jest.fn(() => ({ valid: true })),
}));

jest.mock('qrcode', () => ({
  toDataURL: jest.fn(async () => 'data:image/png;base64,test'),
}));

describe('AuthService password reset email flow', () => {
  const jwtService = new JwtService({ secret: 'test-secret' });
  const configService = {
    get: jest.fn((key: string, fallback?: string) => {
      if (key === 'FRONTEND_URL') return 'http://localhost:3001';
      if (key === 'APP_NAME') return fallback ?? 'Ubumwe Archive';
      return fallback;
    }),
  };
  const emailService = {
    sendPasswordResetEmail: jest.fn(),
  };
  const auditEvents = {
    record: jest.fn(),
  };
  const sessionsService = {
    createSession: jest.fn(),
    rotateSession: jest.fn(),
    revokeAllForUser: jest.fn(),
    revokeCurrent: jest.fn(),
    listForUser: jest.fn(),
    revokeOwnSession: jest.fn(),
  };

  let user: any;
  let usersService: any;
  let service: AuthService;

  beforeEach(async () => {
    jest.clearAllMocks();
    user = {
      id: 'user-1',
      email: 'alice@example.test',
      name: 'Alice',
      passwordHash: await bcrypt.hash('old-password', 4),
      role: { name: 'USER' },
    };
    usersService = {
      findByEmail: jest.fn(async (email: string) =>
        email === user.email ? user : undefined,
      ),
      findById: jest.fn(async (id: string) =>
        id === user.id ? user : undefined,
      ),
      update: jest.fn(async (id: string, data: Record<string, unknown>) => {
        if (id === user.id) user = { ...user, ...data };
        return user;
      }),
    };
    service = new AuthService(
      usersService,
      jwtService,
      configService as any,
      emailService as any,
      auditEvents as any,
      sessionsService as any,
    );
    sessionsService.createSession.mockResolvedValue({ id: 'session-1' });
  });

  it('sends password-reset email for existing users', async () => {
    const result = await service.forgotPassword(user.email);

    expect(result.message).toContain('If an account exists');
    expect(emailService.sendPasswordResetEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: user.email,
        userName: user.name,
        resetUrl: expect.stringContaining('/reset-password?token='),
      }),
    );
    expect(auditEvents.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: user.id,
        action: 'PASSWORD_RESET_REQUESTED',
        details: expect.objectContaining({
          email: user.email,
          accountFound: true,
        }),
      }),
    );
  });

  it('returns the generic response for unknown users', async () => {
    const result = await service.forgotPassword('missing@example.test');

    expect(result.message).toContain('If an account exists');
    expect(emailService.sendPasswordResetEmail).not.toHaveBeenCalled();
    expect(auditEvents.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: null,
        action: 'PASSWORD_RESET_REQUESTED',
        details: expect.objectContaining({
          email: 'missing@example.test',
          accountFound: false,
        }),
      }),
    );
  });

  it('invalidates reset tokens after the password changes', async () => {
    const result = await service.forgotPassword(user.email);
    const token = new URL(result.resetUrl ?? '').searchParams.get('token');
    expect(token).toBeTruthy();

    user.passwordHash = await bcrypt.hash('new-password', 4);

    await expect(
      service.resetPassword(token ?? '', 'another-password'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(auditEvents.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: user.id,
        action: 'PASSWORD_RESET_FAILED',
        details: expect.objectContaining({
          reason: 'invalid_or_expired',
        }),
      }),
    );
  });

  it('logs failed login attempts without storing the attempted password', async () => {
    await expect(service.login(user.email, 'wrong-password')).rejects.toThrow();

    expect(auditEvents.record).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: user.id,
        action: 'USER_LOGIN_FAILED',
        details: expect.objectContaining({
          email: user.email,
          reason: 'invalid_credentials',
        }),
      }),
    );
    expect(JSON.stringify(auditEvents.record.mock.calls)).not.toContain(
      'wrong-password',
    );
  });

  it('login creates a tracked refresh session and returns tokens', async () => {
    const result = await service.login(user.email, 'old-password');

    expect(result.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
    expect(sessionsService.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: user.id,
        refreshToken: result.refreshToken,
        expiresAt: expect.any(Date),
      }),
    );
    const accessPayload = jwtService.verify(result.accessToken ?? '') as any;
    const refreshPayload = jwtService.verify(result.refreshToken ?? '') as any;
    expect(accessPayload.sessionId).toBe(refreshPayload.sessionId);
    expect(refreshPayload.purpose).toBe('refresh');
  });

  it('refresh rotates the refresh token for the existing session', async () => {
    const login = await service.login(user.email, 'old-password');
    const refreshPayload = jwtService.verify(login.refreshToken ?? '') as any;
    sessionsService.rotateSession.mockResolvedValue('rotated');

    const refreshed = await service.refreshToken(login.refreshToken ?? '');

    expect(refreshed.accessToken).toBeTruthy();
    expect(refreshed.refreshToken).toBeTruthy();
    expect(sessionsService.rotateSession).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionId: refreshPayload.sessionId,
        userId: user.id,
        oldRefreshToken: login.refreshToken,
        newRefreshToken: refreshed.refreshToken,
      }),
    );
  });

  it('rejects refresh token reuse after the session service flags it', async () => {
    const login = await service.login(user.email, 'old-password');
    sessionsService.rotateSession.mockResolvedValue('reused');

    await expect(
      service.refreshToken(login.refreshToken ?? ''),
    ).rejects.toThrow('Access Denied');
  });
});
