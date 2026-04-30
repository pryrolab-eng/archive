import {
  ConflictException,
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { generateSecret, generateURI, verifySync } from 'otplib';
import * as qrcode from 'qrcode';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';

export interface LoginResponse {
  accessToken?: string;
  refreshToken?: string;
  requires2fa?: boolean;
  mfaToken?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<{ accessToken: string; refreshToken: string }> {
    const { email, password, name } = dto;
    const existingUser = await this.usersService.findByEmail(email);
    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await this.usersService.create(email, passwordHash, name);

    return this.signTokens(user.id, user.email, user.role?.name ?? '');
  }

  async login(
    email: string,
    password: string,
  ): Promise<LoginResponse> {
    const user = await this.usersService.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatch = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatch) {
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
    return this.signTokens(user.id, user.email, user.role?.name ?? '');
  }

  async generate2FASecret(userId: string): Promise<{ secret: string; qrCodeUrl: string }> {
    const user = await this.usersService.findById(userId);
    if (!user) throw new UnauthorizedException();

    const secret = generateSecret();
    const appName = this.configService.get<string>('APP_NAME', 'Ubumwe Archive');
    const otpauthUrl = generateURI({ secret, label: user.email, issuer: appName });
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

  async verify2FALogin(mfaToken: string, code: string): Promise<{ accessToken: string; refreshToken: string }> {
    let payload: any;
    try {
      payload = this.jwtService.verify(mfaToken);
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
    return this.signTokens(user.id, user.email, user.role?.name ?? '');
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<{ success: boolean }> {
    const user = await this.usersService.findById(userId);
    if (!user) throw new UnauthorizedException('User not found');

    const passwordMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!passwordMatch) {
      throw new BadRequestException('Current password is incorrect');
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await this.usersService.update(userId, { passwordHash: newHash });
    return { success: true };
  }

  async refreshToken(token: string): Promise<{ accessToken: string; refreshToken: string }> {
    try {
      const payload = this.jwtService.verify(token);
      const user = await this.usersService.findById(payload.sub);
      
      if (!user || !user.refreshTokenHash) {
        throw new UnauthorizedException('Access Denied');
      }

      const refreshTokenMatches = await bcrypt.compare(token, user.refreshTokenHash);
      if (!refreshTokenMatches) {
        throw new UnauthorizedException('Access Denied');
      }

      return this.signTokens(user.id, user.email, user.role?.name ?? '');
    } catch (e) {
      throw new UnauthorizedException('Access Denied');
    }
  }

  async logout(userId: string) {
    await this.usersService.update(userId, { refreshTokenHash: null });
  }

  private async signTokens(userId: string, email: string, role: string): Promise<{ accessToken: string; refreshToken: string }> {
    const accessToken = this.jwtService.sign({ sub: userId, email, role });
    const refreshToken = this.jwtService.sign(
      { sub: userId, email, role },
      { expiresIn: '7d' }
    );

    const refreshTokenHash = await bcrypt.hash(refreshToken, 10);
    await this.usersService.update(userId, { refreshTokenHash });

    return { accessToken, refreshToken };
  }
}
