import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
      const existing = await this.prisma.systemSetting.findUnique({ where: { key } });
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
    
    return records.reduce((acc, obj) => {
      // Try to parse JSON arrays (like ALLOWED_MIME_TYPES)
      let parsedValue = obj.value;
      try {
        parsedValue = JSON.parse(obj.value);
      } catch (e) {
        // keep as string if not JSON
      }
      
      acc[obj.key] = {
        value: parsedValue,
        updatedAt: obj.updatedAt,
        updatedBy: obj.updatedBy,
      };
      return acc;
    }, {} as Record<string, any>);
  }

  async get(key: string): Promise<string | undefined> {
    if (this.cache.has(key)) return this.cache.get(key);
    
    const setting = await this.prisma.systemSetting.findUnique({ where: { key } });
    if (setting) {
      this.cache.set(key, setting.value);
      return setting.value;
    }
    return undefined;
  }

  async set(key: string, value: string, userId: string): Promise<void> {
    await this.prisma.systemSetting.upsert({
      where: { key },
      update: { value, updatedBy: userId },
      create: { key, value, updatedBy: userId },
    });
    this.cache.set(key, value);

    // Sync storage path to process.env so storage-path.ts picks it up immediately
    if (key === 'LOCAL_STORAGE_PATH') {
      process.env.STORAGE_PATH = value || undefined as any;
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
    const val = await this.get('MAX_UPLOAD_SIZE_MB') || DEFAULT_SETTINGS.MAX_UPLOAD_SIZE_MB;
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

  async getS3Config(): Promise<{ bucketName: string; region: string; accessKeyId: string; secretAccessKey: string; endpoint: string }> {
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
    const rawFolderPath = (await this.get('DROPBOX_FOLDER_PATH')) ?? '/ubumwe-archive';
    const normalizedFolderPath = SettingsService.normalizeDropboxFolderPath(rawFolderPath);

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
    const ensuredLeading = noTrailingSlash.startsWith('/') ? noTrailingSlash : `/${noTrailingSlash}`;
    return ensuredLeading === '' ? '/ubumwe-archive' : ensuredLeading;
  }

  async getLocalStorageLimitBytes(): Promise<number> {
    const val = await this.get('LOCAL_STORAGE_LIMIT_GB') || DEFAULT_SETTINGS.LOCAL_STORAGE_LIMIT_GB;
    const gb = parseInt(val, 10);
    return isNaN(gb) ? 10 * 1024 ** 3 : gb * 1024 ** 3;
  }

  async getLocalStoragePath(): Promise<string> {
    return (await this.get('LOCAL_STORAGE_PATH')) ?? '';
  }
}
