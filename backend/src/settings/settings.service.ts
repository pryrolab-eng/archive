import { Injectable, OnModuleInit } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { EmailConfig, EmailProviderPreset } from '../email/email.types';

export const MASKED_SECRET_VALUE = '********';

const SECRET_SETTING_KEYS = new Set([
  'SMTP_PASSWORD',
  'S3_SECRET_ACCESS_KEY',
  'GCS_SERVICE_ACCOUNT_KEY',
  'DROPBOX_CLIENT_SECRET',
  'DROPBOX_REFRESH_TOKEN',
  'DROPBOX_ACCESS_TOKEN',
]);

// Default system configurations
const DEFAULT_SETTINGS = {
  STORAGE_PROVIDER: 'LOCAL',
  ALLOWED_MIME_TYPES: JSON.stringify(['application/pdf']),
  MAX_UPLOAD_SIZE_MB: '50',
  LOCAL_STORAGE_LIMIT_GB: '10',
  // Empty = use <app_root>/uploads (default). Set to absolute path for external storage.
  LOCAL_STORAGE_PATH: '',
  DEFAULT_RESET_PASSWORD: 'Reset1234',
  // GCS settings (empty by default)
  GCS_BUCKET_NAME: '',
  GCS_SERVICE_ACCOUNT_KEY: '',
  // S3-compatible settings (works with AWS S3, Cloudflare R2, MinIO, Backblaze B2)
  S3_BUCKET_NAME: '',
  S3_REGION: 'auto',
  S3_ACCESS_KEY_ID: '',
  S3_SECRET_ACCESS_KEY: '',
  S3_ENDPOINT: '', // Leave empty for AWS S3, set for R2/MinIO/etc
  // Dropbox settings (OAuth refresh — recommended; never expires while app stays authorized)
  DROPBOX_CLIENT_ID: '',
  DROPBOX_CLIENT_SECRET: '',
  DROPBOX_REFRESH_TOKEN: '',
  // Legacy: short-lived token from App Console (optional fallback)
  DROPBOX_ACCESS_TOKEN: '',
  DROPBOX_FOLDER_PATH: '/ubumwe-archive',
  EMAIL_ENABLED: 'false',
  EMAIL_PROVIDER_PRESET: 'CUSTOM_SMTP',
  EMAIL_FROM_NAME: 'Ubumwe Archive',
  EMAIL_FROM_ADDRESS: '',
  EMAIL_REPLY_TO: '',
  SMTP_HOST: '',
  SMTP_PORT: '587',
  SMTP_SECURE: 'false',
  SMTP_USERNAME: '',
  SMTP_PASSWORD: '',
};

@Injectable()
export class SettingsService implements OnModuleInit {
  private cache = new Map<string, string>();

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.seedDefaults();
    await this.loadAllToCache();
    // Sync storage path from DB to process.env on startup
    const storagePath = this.cache.get('LOCAL_STORAGE_PATH');
    if (storagePath) {
      process.env.STORAGE_PATH = storagePath;
    }
  }

  private async seedDefaults() {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      const existing = await this.prisma.systemSetting.findUnique({
        where: { key },
      });
      if (!existing) {
        await this.prisma.systemSetting.create({
          data: { key, value },
        });
      }
    }
  }

  private async loadAllToCache() {
    const settings = await this.prisma.systemSetting.findMany();
    for (const s of settings) {
      this.cache.set(s.key, s.value);
    }
    // Sync storage path to process.env on startup so storage-path.ts uses the DB value
    const storagePath = this.cache.get('LOCAL_STORAGE_PATH');
    if (storagePath) {
      process.env.STORAGE_PATH = storagePath;
    }
  }

  async getAll(): Promise<Record<string, any>> {
    const records = await this.prisma.systemSetting.findMany({
      select: { key: true, value: true, updatedAt: true, updatedBy: true },
    });

    return records.reduce(
      (acc, obj) => {
        // Try to parse JSON arrays (like ALLOWED_MIME_TYPES)
        let parsedValue = SECRET_SETTING_KEYS.has(obj.key)
          ? this.maskSecret(obj.value)
          : obj.value;
        try {
          if (!SECRET_SETTING_KEYS.has(obj.key)) {
            parsedValue = JSON.parse(obj.value);
          }
      } catch {
          // keep as string if not JSON
        }

        acc[obj.key] = {
          value: parsedValue,
          updatedAt: obj.updatedAt,
          updatedBy: obj.updatedBy,
        };
        return acc;
      },
      {} as Record<string, any>,
    );
  }

  async get(key: string): Promise<string | undefined> {
    if (this.cache.has(key)) {
      const cached = this.cache.get(key);
      return cached && SECRET_SETTING_KEYS.has(key)
        ? this.decryptSecret(cached)
        : cached;
    }

    const setting = await this.prisma.systemSetting.findUnique({
      where: { key },
    });
    if (setting) {
      this.cache.set(key, setting.value);
      return SECRET_SETTING_KEYS.has(key)
        ? this.decryptSecret(setting.value)
        : setting.value;
    }
    return undefined;
  }

  async set(key: string, value: string, userId: string): Promise<void> {
    if (SECRET_SETTING_KEYS.has(key) && value === MASKED_SECRET_VALUE) {
      return;
    }

    const storedValue =
      SECRET_SETTING_KEYS.has(key) && value ? this.encryptSecret(value) : value;

    await this.prisma.systemSetting.upsert({
      where: { key },
      update: { value: storedValue, updatedBy: userId },
      create: { key, value: storedValue, updatedBy: userId },
    });
    this.cache.set(key, storedValue);

    // Sync storage path to process.env so storage-path.ts picks it up immediately
    if (key === 'LOCAL_STORAGE_PATH') {
      process.env.STORAGE_PATH = value || (undefined as any);
    }
  }

  // Helper getters
  async getAllowedMimeTypes(): Promise<string[]> {
    const val = await this.get('ALLOWED_MIME_TYPES');
    if (!val) return JSON.parse(DEFAULT_SETTINGS.ALLOWED_MIME_TYPES);
    try {
      return JSON.parse(val);
    } catch {
      return JSON.parse(DEFAULT_SETTINGS.ALLOWED_MIME_TYPES);
    }
  }

  async getMaxUploadSizeBytes(): Promise<number> {
    const val =
      (await this.get('MAX_UPLOAD_SIZE_MB')) ||
      DEFAULT_SETTINGS.MAX_UPLOAD_SIZE_MB;
    const mb = parseInt(val, 10);
    return isNaN(mb) ? 50 * 1024 * 1024 : mb * 1024 * 1024;
  }

  async getStorageProvider(): Promise<'LOCAL' | 'S3' | 'GCS' | 'DROPBOX'> {
    const val = await this.get('STORAGE_PROVIDER');
    return (val as 'LOCAL' | 'S3' | 'GCS' | 'DROPBOX') || 'LOCAL';
  }

  async getGcsBucketName(): Promise<string> {
    return (await this.get('GCS_BUCKET_NAME')) ?? '';
  }

  async getGcsServiceAccountKey(): Promise<string> {
    return (await this.get('GCS_SERVICE_ACCOUNT_KEY')) ?? '';
  }

  async getS3Config(): Promise<{
    bucketName: string;
    region: string;
    accessKeyId: string;
    secretAccessKey: string;
    endpoint: string;
  }> {
    return {
      bucketName: (await this.get('S3_BUCKET_NAME')) ?? '',
      region: (await this.get('S3_REGION')) ?? 'auto',
      accessKeyId: (await this.get('S3_ACCESS_KEY_ID')) ?? '',
      secretAccessKey: (await this.get('S3_SECRET_ACCESS_KEY')) ?? '',
      endpoint: (await this.get('S3_ENDPOINT')) ?? '',
    };
  }

  async getDropboxConfig(): Promise<{
    clientId: string;
    clientSecret: string;
    refreshToken: string;
    accessToken: string;
    folderPath: string;
  }> {
    const rawFolderPath =
      (await this.get('DROPBOX_FOLDER_PATH')) ?? '/ubumwe-archive';
    const normalizedFolderPath =
      SettingsService.normalizeDropboxFolderPath(rawFolderPath);

    return {
      clientId: (await this.get('DROPBOX_CLIENT_ID')) ?? '',
      clientSecret: (await this.get('DROPBOX_CLIENT_SECRET')) ?? '',
      refreshToken: (await this.get('DROPBOX_REFRESH_TOKEN')) ?? '',
      accessToken: (await this.get('DROPBOX_ACCESS_TOKEN')) ?? '',
      folderPath: normalizedFolderPath,
    };
  }

  /** True when OAuth refresh credentials or a legacy access token is present. */
  static isDropboxAuthConfigured(config: {
    clientId: string;
    clientSecret: string;
    refreshToken: string;
    accessToken: string;
  }): boolean {
    const oauth =
      config.clientId.trim() &&
      config.clientSecret.trim() &&
      config.refreshToken.trim();
    return Boolean(oauth || config.accessToken.trim());
  }

  private static normalizeDropboxFolderPath(input: string): string {
    const trimmed = String(input ?? '').trim();
    const withForwardSlashes = trimmed.replace(/\\/g, '/');
    const noTrailingSlash = withForwardSlashes.replace(/\/+$/, '');
    const ensuredLeading = noTrailingSlash.startsWith('/')
      ? noTrailingSlash
      : `/${noTrailingSlash}`;
    return ensuredLeading === '' ? '/ubumwe-archive' : ensuredLeading;
  }

  async getLocalStorageLimitBytes(): Promise<number> {
    const val =
      (await this.get('LOCAL_STORAGE_LIMIT_GB')) ||
      DEFAULT_SETTINGS.LOCAL_STORAGE_LIMIT_GB;
    const gb = parseInt(val, 10);
    return isNaN(gb) ? 10 * 1024 ** 3 : gb * 1024 ** 3;
  }

  async getLocalStoragePath(): Promise<string> {
    return (await this.get('LOCAL_STORAGE_PATH')) ?? '';
  }

  async getEmailConfig(): Promise<EmailConfig> {
    const providerPreset =
      ((await this.get('EMAIL_PROVIDER_PRESET')) as EmailProviderPreset) ||
      'CUSTOM_SMTP';
    return {
      enabled: (await this.get('EMAIL_ENABLED')) === 'true',
      providerPreset,
      fromName: (await this.get('EMAIL_FROM_NAME')) ?? 'Ubumwe Archive',
      fromAddress: (await this.get('EMAIL_FROM_ADDRESS')) ?? '',
      replyTo: (await this.get('EMAIL_REPLY_TO')) ?? '',
      smtpHost: (await this.get('SMTP_HOST')) ?? '',
      smtpPort: Number((await this.get('SMTP_PORT')) ?? '587') || 587,
      smtpSecure: (await this.get('SMTP_SECURE')) === 'true',
      smtpUsername: (await this.get('SMTP_USERNAME')) ?? '',
      smtpPassword: (await this.get('SMTP_PASSWORD')) ?? '',
    };
  }

  private maskSecret(value: string): string {
    return value ? MASKED_SECRET_VALUE : '';
  }

  private encryptSecret(value: string): string {
    const key = this.getEncryptionKey();
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return `enc:v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
  }

  private decryptSecret(value: string): string {
    if (!value || !value.startsWith('enc:v1:')) return value;

    const [, , ivRaw, tagRaw, encryptedRaw] = value.split(':');
    if (!ivRaw || !tagRaw || !encryptedRaw) return '';

    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.getEncryptionKey(),
      Buffer.from(ivRaw, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(tagRaw, 'base64url'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encryptedRaw, 'base64url')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  }

  private getEncryptionKey(): Buffer {
    const configuredKey = process.env.EMAIL_ENCRYPTION_KEY;
    const fallbackKey =
      process.env.NODE_ENV === 'production' ? '' : process.env.JWT_SECRET;
    const source = configuredKey || fallbackKey;
    if (!source) {
      throw new Error(
        'EMAIL_ENCRYPTION_KEY is required for encrypted secret settings',
      );
    }
    return createHash('sha256').update(source).digest();
  }
}
