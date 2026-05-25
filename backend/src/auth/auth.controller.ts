import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthService, AuthTokens, LoginResponse } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import { UsersService } from '../users/users.service';
import type { AuthUser } from './types/auth-user.type';

const REFRESH_COOKIE_NAME = 'refresh_token';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @Post('register')
  register(
    @Body() dto: RegisterDto,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ accessToken: string }> {
    return this.withRefreshCookie(this.authService.register(dto, req), res);
  }

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ): Promise<LoginResponse> {
    const result = await this.authService.login(dto.email, dto.password, req);
    if (result.accessToken && 'refreshToken' in result) {
      this.setRefreshCookie(res, (result as AuthTokens).refreshToken);
      return { accessToken: result.accessToken };
    }
    return result;
  }

  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: any) {
    return this.authService.forgotPassword(dto.email, req);
  }

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto, @Req() req: any) {
    return this.authService.resetPassword(dto.token, dto.password, req);
  }

  @UseGuards(JwtAuthGuard)
  @Post('2fa/generate')
  generate2FA(@CurrentUser() user: AuthUser) {
    return this.authService.generate2FASecret(user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('2fa/enable')
  enable2FA(@CurrentUser() user: AuthUser, @Body('code') code: string) {
    return this.authService.enable2FA(user.userId, code);
  }

  @UseGuards(JwtAuthGuard)
  @Post('2fa/disable')
  disable2FA(@CurrentUser() user: AuthUser) {
    return this.authService.disable2FA(user.userId);
  }

  @Post('2fa/verify-login')
  async verify2FA(
    @Body('mfaToken') mfaToken: string,
    @Body('code') code: string,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ accessToken: string }> {
    return this.withRefreshCookie(
      this.authService.verify2FALogin(mfaToken, code, req),
      res,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  changePassword(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(
      user.userId,
      dto.currentPassword,
      dto.newPassword,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  async logout(
    @CurrentUser() user: AuthUser,
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ message: string }> {
    await this.authService.logout(user.userId, user.sessionId, req);
    this.clearRefreshCookie(res);
    return { message: 'Logged out successfully' };
  }

  @Post('refresh')
  async refresh(
    @Req() req: any,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ accessToken: string }> {
    const refreshToken = this.readCookie(req, REFRESH_COOKIE_NAME);
    if (!refreshToken) {
      this.clearRefreshCookie(res);
      throw new UnauthorizedException('Session expired');
    }
    try {
      return await this.withRefreshCookie(
        this.authService.refreshToken(refreshToken, req),
        res,
      );
    } catch (err) {
      this.clearRefreshCookie(res);
      throw err;
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  async sessions(@CurrentUser() user: AuthUser) {
    return this.authService.getSessions(user.userId, user.sessionId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('sessions/:sessionId')
  async revokeSession(
    @CurrentUser() user: AuthUser,
    @Param('sessionId') sessionId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.revokeOwnSession(
      user.userId,
      sessionId,
      user.sessionId,
    );
    if (result.revokedCurrent) this.clearRefreshCookie(res);
    return result;
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    const profile = await this.usersService.findById(user.userId);
    if (!profile) {
      throw new Error('User not found');
    }
    const {
      passwordHash,
      twoFactorSecret,
      refreshTokenHash,
      role,
      roleId,
      ...safe
    } = profile;
    void passwordHash;
    void twoFactorSecret;
    void refreshTokenHash;
    return {
      ...safe,
      roleId: roleId ?? null,
      role: role?.name ?? null,
    };
  }

  private async withRefreshCookie(
    tokenPromise: Promise<AuthTokens>,
    res: Response,
  ): Promise<{ accessToken: string }> {
    const tokens = await tokenPromise;
    this.setRefreshCookie(res, tokens.refreshToken);
    return { accessToken: tokens.accessToken };
  }

  private setRefreshCookie(res: Response, token: string) {
    res.cookie(REFRESH_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  private clearRefreshCookie(res: Response) {
    res.clearCookie(REFRESH_COOKIE_NAME, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });
  }

  private readCookie(req: any, name: string): string | undefined {
    const header = req?.headers?.cookie;
    if (!header || typeof header !== 'string') return undefined;
    const cookies = header.split(';').map((part) => part.trim());
    const prefix = `${name}=`;
    const cookie = cookies.find((part) => part.startsWith(prefix));
    return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : undefined;
  }
}
