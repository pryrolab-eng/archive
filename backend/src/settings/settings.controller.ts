import {
  Body,
  BadRequestException,
  Controller,
  Get,
  Patch,
  Post,
  UseGuards,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { DropboxAuth, DropboxResponse, DropboxResponseError } from 'dropbox';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionGuard } from '../permissions/guards/permission.guard';
import { RequirePermission } from '../permissions/decorators/permission.decorator';
import { Permission } from '@prisma/client';
import { SettingsService } from './settings.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/types/auth-user.type';
import { StorageService } from '../storage/storage.service';
import { EmailService } from '../email/email.service';
import { EmailConfig, EmailProviderPreset } from '../email/email.types';
import { MASKED_SECRET_VALUE } from './settings.service';
import { AuditEventsService } from '../audit/audit-events.service';
import { AUDIT_ACTION } from '../audit/audit.constants';

@ApiTags('Settings')
@UseGuards(JwtAuthGuard)
@Controller('settings')
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly configService: ConfigService,
    @Inject(forwardRef(() => StorageService))
    private readonly storageService: StorageService,
    @Inject(forwardRef(() => EmailService))
    private readonly emailService: EmailService,
    private readonly auditEvents: AuditEventsService,
  ) {}

  /**
   * The Dropbox JS SDK appends `redirect_uri` to the query string without
   * encoding. A URI like `http://localhost:3001/settings?tab=system` must be
   * passed already encoded or the token request is malformed (invalid_grant).
   */
  private static encodeDropboxRedirectForSdk(redirectUri: string): string {
    return encodeURIComponent(redirectUri.trim());
  }

  private static describeDropboxTokenError(err: unknown): string {
    if (err instanceof DropboxResponseError) {
      const e = err.error;
      if (e && typeof e === 'object') {
        const desc = (e as { error_description?: unknown }).error_description;
        const code = (e as { error?: unknown }).error;
        if (typeof desc === 'string' && desc.trim()) return desc.trim();
        if (typeof code === 'string' && code.trim()) return code.trim();
      }
      return `Dropbox token request failed (HTTP ${err.status}).`;
    }
    if (err instanceof Error) return err.message;
    return String(err);
  }

  private signDropboxOauthState(payload: {
    redirectUri: string;
    exp: number;
    nonce: string;
  }): string {
    const secret = this.configService.get<string>('JWT_SECRET') ?? '';
    if (!secret) {
      throw new BadRequestException('Server OAuth secret is not configured.');
    }
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = createHmac('sha256', secret)
      .update(encoded)
      .digest('base64url');
    return `${encoded}.${signature}`;
  }

  private verifyDropboxOauthState(state: string): {
    redirectUri: string;
    exp: number;
    nonce: string;
  } {
    const secret = this.configService.get<string>('JWT_SECRET') ?? '';
    if (!secret) {
      throw new BadRequestException('Server OAuth secret is not configured.');
    }

    const [encoded, providedSignature] = String(state ?? '').split('.');
    if (!encoded || !providedSignature) {
      throw new BadRequestException('Invalid Dropbox OAuth state.');
    }

    const expectedSignature = createHmac('sha256', secret)
      .update(encoded)
      .digest('base64url');

    const provided = Buffer.from(providedSignature);
    const expected = Buffer.from(expectedSignature);
    if (
      provided.length !== expected.length ||
      !timingSafeEqual(provided, expected)
    ) {
      throw new BadRequestException('Dropbox OAuth state verification failed.');
    }

    let payload: { redirectUri: string; exp: number; nonce: string };
    try {
      payload = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8'),
      ) as { redirectUri: string; exp: number; nonce: string };
    } catch {
      throw new BadRequestException('Invalid Dropbox OAuth state payload.');
    }

    if (
      !payload.redirectUri ||
      typeof payload.redirectUri !== 'string' ||
      typeof payload.exp !== 'number' ||
      !payload.nonce
    ) {
      throw new BadRequestException('Incomplete Dropbox OAuth state payload.');
    }

    if (Date.now() > payload.exp) {
      throw new BadRequestException('Dropbox OAuth state has expired.');
    }

    return payload;
  }

  @Get('storage-status')
  @ApiOperation({ summary: 'Check if storage is properly configured' })
  async getStorageStatus() {
    return this.storageService.isConfigured();
  }

  @Get()
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.SETTINGS_VIEW)
  @ApiOperation({ summary: 'Get all system settings (requires SETTINGS_VIEW)' })
  async getAll() {
    return this.settingsService.getAll();
  }

  @Post('dropbox/oauth/start')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.SETTINGS_UPDATE)
  @ApiOperation({ summary: 'Create Dropbox OAuth authorization URL' })
  async startDropboxOauth(@Body() body: { redirectUri?: string }) {
    const redirectUri = String(body?.redirectUri ?? '').trim();
    if (!redirectUri) {
      throw new BadRequestException('redirectUri is required');
    }

    let parsedRedirectUri: URL;
    try {
      parsedRedirectUri = new URL(redirectUri);
    } catch {
      throw new BadRequestException('redirectUri must be a valid URL');
    }

    const corsOrigins = (this.configService.get<string>('CORS_ORIGIN') ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    const allowedOrigins = new Set<string>([
      'http://localhost:3000',
      'http://localhost:3001',
      ...corsOrigins,
    ]);
    if (!allowedOrigins.has(parsedRedirectUri.origin)) {
      throw new BadRequestException('redirectUri origin is not allowed');
    }

    const cfg = await this.settingsService.getDropboxConfig();
    if (!cfg.clientId || !cfg.clientSecret) {
      throw new BadRequestException(
        'Save Dropbox App key and App secret before connecting.',
      );
    }

    const auth = new DropboxAuth({
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
    });
    const state = this.signDropboxOauthState({
      redirectUri,
      exp: Date.now() + 10 * 60 * 1000,
      nonce: randomUUID(),
    });
    const redirectForSdk =
      SettingsController.encodeDropboxRedirectForSdk(redirectUri);
    const authUrl = await auth.getAuthenticationUrl(
      redirectForSdk,
      state,
      'code',
      'offline',
      ['files.content.read', 'files.content.write', 'account_info.read'],
    );

    return { authUrl, state };
  }

  @Post('dropbox/oauth/exchange')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.SETTINGS_UPDATE)
  @ApiOperation({ summary: 'Exchange Dropbox OAuth code for refresh token' })
  async exchangeDropboxOauthCode(
    @CurrentUser() user: AuthUser,
    @Body() body: { code?: string; state?: string; redirectUri?: string },
  ) {
    const code = String(body?.code ?? '').trim();
    const state = String(body?.state ?? '').trim();
    const redirectUri = String(body?.redirectUri ?? '').trim();

    if (!code || !state || !redirectUri) {
      throw new BadRequestException(
        'code, state, and redirectUri are required',
      );
    }

    const verifiedState = this.verifyDropboxOauthState(state);
    if (verifiedState.redirectUri !== redirectUri) {
      throw new BadRequestException('Dropbox OAuth redirectUri mismatch.');
    }

    const cfg = await this.settingsService.getDropboxConfig();
    if (!cfg.clientId || !cfg.clientSecret) {
      throw new BadRequestException(
        'Dropbox App key and App secret must be saved before token exchange.',
      );
    }

    const auth = new DropboxAuth({
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
    });
    const redirectForSdk =
      SettingsController.encodeDropboxRedirectForSdk(redirectUri);
    let tokenResponse: DropboxResponse<object>;
    try {
      tokenResponse = await auth.getAccessTokenFromCode(redirectForSdk, code);
    } catch (err) {
      throw new BadRequestException(
        `Dropbox token exchange failed: ${SettingsController.describeDropboxTokenError(err)}`,
      );
    }
    const result = tokenResponse.result as {
      refresh_token?: string;
      access_token?: string;
    };

    if (!result.refresh_token) {
      throw new BadRequestException(
        'Dropbox did not return a refresh token. Ensure offline access is enabled for the app.',
      );
    }

    await this.settingsService.set(
      'DROPBOX_REFRESH_TOKEN',
      result.refresh_token,
      user.userId,
    );
    if (result.access_token) {
      await this.settingsService.set('DROPBOX_ACCESS_TOKEN', '', user.userId);
    }

    return {
      success: true,
      message: 'Dropbox connected successfully.',
    };
  }

  @Post('email/test')
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.SETTINGS_UPDATE)
  @ApiOperation({ summary: 'Send a test email using current email settings' })
  async sendTestEmail(
    @CurrentUser() user: AuthUser,
    @Body()
    body: Partial<EmailConfig> & {
      to?: string;
      smtpPassword?: string;
    },
  ) {
    const to = String(body?.to ?? '').trim();
    if (!to) {
      throw new BadRequestException('Test recipient email is required');
    }

    const override = await this.buildEmailConfigOverride(body);
    try {
      await this.emailService.sendTestEmail(to, override);
      await this.auditEvents.record({
        userId: user.userId,
        action: AUDIT_ACTION.EMAIL_TEST_SENT,
        details: {
          recipient: to,
          providerPreset: override.providerPreset,
          status: 'success',
          message: 'Test email sent',
        },
      });
    } catch (err) {
      await this.auditEvents.record({
        userId: user.userId,
        action: AUDIT_ACTION.EMAIL_TEST_FAILED,
        details: {
          recipient: to,
          providerPreset: override.providerPreset,
          status: 'failed',
          message:
            err instanceof Error ? err.message : 'Test email failed to send',
        },
      });
      throw err;
    }
    return { success: true, message: 'Test email sent successfully' };
  }

  @Patch()
  @UseGuards(PermissionGuard)
  @RequirePermission(Permission.SETTINGS_UPDATE)
  @ApiOperation({
    summary: 'Update system settings (requires SETTINGS_UPDATE)',
  })
  async updateSettings(
    @CurrentUser() user: AuthUser,
    @Body() body: Record<string, any>,
  ) {
    if (!body || typeof body !== 'object') {
      throw new BadRequestException('Invalid payload');
    }

    const updates: Promise<any>[] = [];
    const changedEmailKeys = new Set<string>();
    const changedSettingsKeys = new Set<string>();

    if (body.STORAGE_PROVIDER) {
      if (!['LOCAL', 'S3', 'GCS', 'DROPBOX'].includes(body.STORAGE_PROVIDER)) {
        throw new BadRequestException(
          'STORAGE_PROVIDER must be LOCAL, S3, GCS, or DROPBOX',
        );
      }
      updates.push(
        this.settingsService.set(
          'STORAGE_PROVIDER',
          body.STORAGE_PROVIDER,
          user.userId,
        ),
      );
      changedSettingsKeys.add('STORAGE_PROVIDER');
    }

    // S3-compatible settings
    const s3Keys = [
      'S3_BUCKET_NAME',
      'S3_REGION',
      'S3_ACCESS_KEY_ID',
      'S3_SECRET_ACCESS_KEY',
      'S3_ENDPOINT',
    ];
    for (const key of s3Keys) {
      if (body[key] !== undefined) {
        updates.push(
          this.settingsService.set(key, String(body[key]), user.userId),
        );
        changedSettingsKeys.add(key);
      }
    }

    // GCS settings
    const gcsKeys = ['GCS_BUCKET_NAME', 'GCS_SERVICE_ACCOUNT_KEY'];
    for (const key of gcsKeys) {
      if (body[key] !== undefined) {
        updates.push(
          this.settingsService.set(key, String(body[key]), user.userId),
        );
        changedSettingsKeys.add(key);
      }
    }

    // Dropbox settings
    const dropboxKeys = [
      'DROPBOX_CLIENT_ID',
      'DROPBOX_CLIENT_SECRET',
      'DROPBOX_REFRESH_TOKEN',
      'DROPBOX_ACCESS_TOKEN',
      'DROPBOX_FOLDER_PATH',
    ];
    for (const key of dropboxKeys) {
      if (body[key] !== undefined) {
        updates.push(
          this.settingsService.set(key, String(body[key]), user.userId),
        );
        changedSettingsKeys.add(key);
      }
    }

    const emailKeys = [
      'EMAIL_ENABLED',
      'EMAIL_PROVIDER_PRESET',
      'EMAIL_FROM_NAME',
      'EMAIL_FROM_ADDRESS',
      'EMAIL_REPLY_TO',
      'SMTP_HOST',
      'SMTP_PORT',
      'SMTP_SECURE',
      'SMTP_USERNAME',
      'SMTP_PASSWORD',
    ];
    for (const key of emailKeys) {
      if (body[key] !== undefined) {
        const value = String(body[key]);
        if (key === 'SMTP_PASSWORD' && value === MASKED_SECRET_VALUE) {
          continue;
        }
        if (
          key === 'EMAIL_PROVIDER_PRESET' &&
          ![
            'CUSTOM_SMTP',
            'GMAIL',
            'DOMAIN_SMTP',
            'MAILJET_SMTP',
            'SENDGRID_SMTP',
            'AWS_SES_SMTP',
          ].includes(value)
        ) {
          throw new BadRequestException('EMAIL_PROVIDER_PRESET is invalid');
        }
        if (key === 'SMTP_PORT') {
          const port = Number(value);
          if (!Number.isInteger(port) || port < 1 || port > 65535) {
            throw new BadRequestException('SMTP_PORT must be a valid port');
          }
        }
        updates.push(this.settingsService.set(key, value, user.userId));
        changedEmailKeys.add(key);
      }
    }

    if (body.ALLOWED_MIME_TYPES) {
      if (!Array.isArray(body.ALLOWED_MIME_TYPES)) {
        throw new BadRequestException(
          'ALLOWED_MIME_TYPES must be an array of strings',
        );
      }
      updates.push(
        this.settingsService.set(
          'ALLOWED_MIME_TYPES',
          JSON.stringify(body.ALLOWED_MIME_TYPES),
          user.userId,
        ),
      );
      changedSettingsKeys.add('ALLOWED_MIME_TYPES');
    }

    if (body.MAX_UPLOAD_SIZE_MB !== undefined) {
      const size = parseInt(body.MAX_UPLOAD_SIZE_MB, 10);
      if (isNaN(size) || size < 1) {
        throw new BadRequestException(
          'MAX_UPLOAD_SIZE_MB must be a positive integer',
        );
      }
      updates.push(
        this.settingsService.set(
          'MAX_UPLOAD_SIZE_MB',
          size.toString(),
          user.userId,
        ),
      );
      changedSettingsKeys.add('MAX_UPLOAD_SIZE_MB');
    }

    if (body.LOCAL_STORAGE_LIMIT_GB !== undefined) {
      const gb = parseInt(body.LOCAL_STORAGE_LIMIT_GB, 10);
      if (isNaN(gb) || gb < 1) {
        throw new BadRequestException(
          'LOCAL_STORAGE_LIMIT_GB must be a positive integer',
        );
      }
      updates.push(
        this.settingsService.set(
          'LOCAL_STORAGE_LIMIT_GB',
          gb.toString(),
          user.userId,
        ),
      );
      changedSettingsKeys.add('LOCAL_STORAGE_LIMIT_GB');
    }

    if (body.LOCAL_STORAGE_PATH !== undefined) {
      const path = String(body.LOCAL_STORAGE_PATH).trim();
      // Allow empty string (resets to default <cwd>/uploads)
      updates.push(
        this.settingsService.set('LOCAL_STORAGE_PATH', path, user.userId),
      );
      changedSettingsKeys.add('LOCAL_STORAGE_PATH');
    }

    if (body.DEFAULT_RESET_PASSWORD !== undefined) {
      if (String(body.DEFAULT_RESET_PASSWORD).length < 8) {
        throw new BadRequestException(
          'DEFAULT_RESET_PASSWORD must be at least 8 characters',
        );
      }
      updates.push(
        this.settingsService.set(
          'DEFAULT_RESET_PASSWORD',
          body.DEFAULT_RESET_PASSWORD,
          user.userId,
        ),
      );
      changedSettingsKeys.add('DEFAULT_RESET_PASSWORD');
    }

    await Promise.all(updates);

    if (changedEmailKeys.size > 0) {
      await this.auditEvents.record({
        userId: user.userId,
        action: AUDIT_ACTION.EMAIL_SETTINGS_UPDATED,
        details: {
          changedKeys: [...changedEmailKeys].sort(),
          providerPreset: body.EMAIL_PROVIDER_PRESET,
          status: 'success',
          message: 'Email settings updated',
        },
      });
    }

    if (changedSettingsKeys.size > 0) {
      await this.auditEvents.record({
        userId: user.userId,
        action: AUDIT_ACTION.SETTINGS_UPDATED,
        details: {
          changedKeys: [...changedSettingsKeys].sort(),
          status: 'success',
          message: 'System settings updated',
        },
      });
    }

    return { success: true, message: 'Settings updated successfully' };
  }

  private async buildEmailConfigOverride(
    body: Partial<EmailConfig> & { smtpPassword?: string },
  ): Promise<Partial<EmailConfig>> {
    const saved = await this.settingsService.getEmailConfig();
    return {
      enabled: true,
      providerPreset:
        (body.providerPreset as EmailProviderPreset | undefined) ??
        saved.providerPreset,
      fromName: body.fromName ?? saved.fromName,
      fromAddress: body.fromAddress ?? saved.fromAddress,
      replyTo: body.replyTo ?? saved.replyTo,
      smtpHost: body.smtpHost ?? saved.smtpHost,
      smtpPort: Number(body.smtpPort ?? saved.smtpPort) || saved.smtpPort,
      smtpSecure:
        typeof body.smtpSecure === 'boolean'
          ? body.smtpSecure
          : saved.smtpSecure,
      smtpUsername: body.smtpUsername ?? saved.smtpUsername,
      smtpPassword:
        body.smtpPassword && body.smtpPassword !== MASKED_SECRET_VALUE
          ? body.smtpPassword
          : saved.smtpPassword,
    };
  }
}
