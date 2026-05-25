import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  BadRequestException,
  NotFoundException,
  ParseEnumPipe,
} from '@nestjs/common';
import * as express from 'express';
import * as bcrypt from 'bcrypt';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { getAvatarsPath } from '../config/storage-path';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Permission } from '@prisma/client';
import type { AuthUser } from '../auth/types/auth-user.type';
import { PermissionsService } from '../permissions/permissions.service';
import { PermissionGuard } from '../permissions/guards/permission.guard';
import { RequirePermission } from '../permissions/decorators/permission.decorator';
import { SettingsService } from '../settings/settings.service';
import type { User } from './user.interface';
import { SessionsService } from '../sessions/sessions.service';

/** Strip sensitive fields and flatten role to its name string before sending to the client. */
function sanitizeUser(user: User | undefined) {
  if (!user) return user;
  const {
    passwordHash,
    twoFactorSecret,
    refreshTokenHash,
    role,
    roleId,
    ...safe
  } = user;
  return {
    ...safe,
    roleId: roleId ?? null,
    role: role?.name ?? null,
  };
}

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly permissionsService: PermissionsService,
    private readonly settingsService: SettingsService,
    private readonly sessionsService: SessionsService,
  ) {}

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.USER_VIEW)
  async listAll() {
    const users = await this.usersService.findAll();
    return users.map(sanitizeUser);
  }

  @Get('me')
  async getMe(@CurrentUser() user: AuthUser) {
    return sanitizeUser(await this.usersService.findById(user.userId));
  }

  @Get('me/permissions')
  async getMyPermissions(@CurrentUser() user: AuthUser) {
    const permissions = await this.permissionsService.getUserPermissions(
      user.userId,
    );
    return Array.from(permissions);
  }

  @Patch('me')
  async updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateUserDto) {
    // Prevent self-promotion or self-suspension via normal profile update
    const { roleId, status, ...profileData } = dto;
    return sanitizeUser(
      await this.usersService.update(user.userId, profileData),
    );
  }

  @Post('me/avatar')
  @UseInterceptors(
    FileInterceptor('avatar', {
      storage: diskStorage({
        destination: getAvatarsPath(),
        filename: (_req, file, cb) => {
          const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
          cb(null, `${uniqueSuffix}${extname(file.originalname)}`);
        },
      }),
      fileFilter: (_req, file, cb) => {
        if (!file.mimetype.match(/^image\/(jpeg|png|gif|webp)$/)) {
          return cb(
            new BadRequestException(
              'Only image files (jpeg, png, gif, webp) are allowed',
            ),
            false,
          );
        }
        cb(null, true);
      },
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    }),
  )
  async uploadAvatar(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No file uploaded');
    const avatarUrl = `/uploads/avatars/${file.filename}`;
    await this.usersService.update(user.userId, { avatar: avatarUrl });
    return { avatar: avatarUrl };
  }

  @Patch(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.USER_UPDATE)
  async update(
    @Param('id') id: string,
    @Body() data: any,
    @CurrentUser() requester: AuthUser,
  ) {
    return sanitizeUser(
      await this.usersService.update(id, data, requester.userId),
    );
  }

  @Get(':id/permissions')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.USER_VIEW)
  async getUserPermissions(@Param('id') id: string) {
    return this.permissionsService.getUserPermissionBreakdown(id);
  }

  @Post(':id/permissions/:permission')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.PERMISSION_GRANT)
  async grantPermission(
    @Param('id') id: string,
    @Param('permission', new ParseEnumPipe(Permission)) permission: Permission,
  ) {
    return this.permissionsService.grant(id, permission);
  }

  @Delete(':id/permissions/:permission')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.PERMISSION_REVOKE)
  async revokePermission(
    @Param('id') id: string,
    @Param('permission', new ParseEnumPipe(Permission)) permission: Permission,
  ) {
    return this.permissionsService.revoke(id, permission);
  }

  @Post(':id/reset-password')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.USER_UPDATE)
  async resetPassword(@Param('id') id: string) {
    const defaultPassword = await this.settingsService.get(
      'DEFAULT_RESET_PASSWORD',
    );
    if (!defaultPassword)
      throw new BadRequestException('Default reset password is not configured');

    const user = await this.usersService.findById(id);
    if (!user) throw new NotFoundException('User not found');

    const hash = await bcrypt.hash(defaultPassword, 10);
    await this.usersService.update(id, {
      passwordHash: hash,
      refreshTokenHash: null,
    });
    await this.sessionsService.revokeAllForUser(id, 'admin_password_reset');
    return { success: true };
  }

  @Get(':id/sessions')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.USER_VIEW)
  async getUserSessions(@Param('id') id: string) {
    return this.sessionsService.listForUser(id);
  }

  @Delete(':id/sessions/:sessionId')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.USER_UPDATE)
  async revokeUserSession(
    @CurrentUser() requester: AuthUser,
    @Param('id') id: string,
    @Param('sessionId') sessionId: string,
  ) {
    return this.sessionsService.revokeUserSession(
      requester.userId,
      id,
      sessionId,
    );
  }

  @Get(':id')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.USER_VIEW)
  async getUser(@Param('id') id: string) {
    return sanitizeUser(await this.usersService.findById(id));
  }

  @Get(':id/export-activity')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.USER_VIEW)
  async exportActivity(@Param('id') id: string, @Res() res: express.Response) {
    const user = await this.usersService.findById(id);
    if (!user) throw new NotFoundException('User not found');

    const csv = await this.usersService.exportActivityCsv(id);
    const filename = `activity-${user.email.split('@')[0]}-${new Date().toISOString().split('T')[0]}.csv`;

    res.header('Content-Type', 'text/csv');
    res.header('Content-Disposition', `attachment; filename="${filename}"`);

    return res.end(csv);
  }
}
