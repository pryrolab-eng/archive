import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { SettingsService } from '../settings/settings.service';
import { existsSync, mkdirSync } from 'fs';
import { promises as fs, createReadStream } from 'fs';
import { Readable } from 'stream';
import { join } from 'path';
import { getDocumentsPath } from '../config/storage-path';
import type { StorageProvider as PrismaStorageProvider } from '@prisma/client';
import { Storage as GcsStorage } from '@google-cloud/storage';
import {
  S3Client,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { Dropbox, DropboxResponseError } from 'dropbox';
import type { files } from 'dropbox/types';

type SupportedStorageProvider = Exclude<PrismaStorageProvider, 'AZURE_BLOB'>;

export interface FileStorageProvider {
  uploadFile(sourcePath: string, destinationKey: string): Promise<string>;
  getFileStream(storageKey: string): Promise<Readable>;
  deleteFile(storageKey: string): Promise<void>;
}

class LocalStorageProvider implements FileStorageProvider {
  private readonly destDir: string;

  constructor() {
    this.destDir = getDocumentsPath();
    if (!existsSync(this.destDir)) {
      mkdirSync(this.destDir, { recursive: true });
    }
  }

  async uploadFile(
    sourcePath: string,
    destinationKey: string,
  ): Promise<string> {
    const destPath = join(this.destDir, destinationKey);
    await fs.copyFile(sourcePath, destPath);
    await fs.unlink(sourcePath);
    return destinationKey;
  }

  getFileStream(storageKey: string): Promise<Readable> {
    const filePath = join(this.destDir, storageKey);
    if (!existsSync(filePath)) {
      throw new NotFoundException('File not found in local storage');
    }
    return Promise.resolve(createReadStream(filePath));
  }

  async deleteFile(storageKey: string): Promise<void> {
    const filePath = join(this.destDir, storageKey);
    if (existsSync(filePath)) {
      await fs.unlink(filePath);
    }
  }
}

class S3StorageProvider implements FileStorageProvider {
  private readonly logger = new Logger(S3StorageProvider.name);
  private client: S3Client;
  private bucketName: string;

  constructor(
    accessKeyId: string,
    secretAccessKey: string,
    bucketName: string,
    region: string,
    endpoint?: string,
  ) {
    this.bucketName = bucketName;
    this.client = new S3Client({
      region,
      credentials: { accessKeyId, secretAccessKey },
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
    });
  }

  async uploadFile(
    sourcePath: string,
    destinationKey: string,
  ): Promise<string> {
    const fileStream = createReadStream(sourcePath);
    const upload = new Upload({
      client: this.client,
      params: {
        Bucket: this.bucketName,
        Key: destinationKey,
        Body: fileStream,
      },
    });
    await upload.done();
    await fs.unlink(sourcePath);
    this.logger.log(
      `Uploaded ${destinationKey} to S3 bucket ${this.bucketName}`,
    );
    return destinationKey;
  }

  async getFileStream(storageKey: string): Promise<Readable> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: storageKey,
    });
    const response = await this.client.send(command);
    if (!response.Body) throw new NotFoundException('File not found in S3');
    return response.Body as Readable;
  }

  async deleteFile(storageKey: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucketName,
      Key: storageKey,
    });
    await this.client.send(command);
    this.logger.log(`Deleted ${storageKey} from S3 bucket ${this.bucketName}`);
  }
}

class GcsStorageProvider implements FileStorageProvider {
  private readonly logger = new Logger(GcsStorageProvider.name);
  private client: GcsStorage;
  private bucketName: string;

  constructor(serviceAccountKeyJson: string, bucketName: string) {
    this.bucketName = bucketName;
    try {
      const credentials = JSON.parse(serviceAccountKeyJson) as Record<
        string,
        unknown
      >;
      this.client = new GcsStorage({ credentials });
    } catch {
      throw new Error('Invalid GCS service account key JSON');
    }
  }

  async uploadFile(
    sourcePath: string,
    destinationKey: string,
  ): Promise<string> {
    const bucket = this.client.bucket(this.bucketName);
    await bucket.upload(sourcePath, { destination: destinationKey });
    await fs.unlink(sourcePath);
    this.logger.log(
      `Uploaded ${destinationKey} to GCS bucket ${this.bucketName}`,
    );
    return destinationKey;
  }

  async getFileStream(storageKey: string): Promise<Readable> {
    const file = this.client.bucket(this.bucketName).file(storageKey);
    const [exists] = await file.exists();
    if (!exists) throw new NotFoundException('File not found in GCS');
    return file.createReadStream();
  }

  async deleteFile(storageKey: string): Promise<void> {
    const file = this.client.bucket(this.bucketName).file(storageKey);
    const [exists] = await file.exists();
    if (exists) {
      await file.delete();
      this.logger.log(
        `Deleted ${storageKey} from GCS bucket ${this.bucketName}`,
      );
    }
  }
}

class DropboxStorageProvider implements FileStorageProvider {
  private readonly logger = new Logger(DropboxStorageProvider.name);
  private client: Dropbox;
  private folderPath: string;

  constructor(
    folderPath: string,
    auth:
      | { accessToken: string }
      | { clientId: string; clientSecret: string; refreshToken: string },
  ) {
    this.folderPath = folderPath.startsWith('/')
      ? folderPath
      : `/${folderPath}`;
    if ('accessToken' in auth) {
      this.client = new Dropbox({ accessToken: auth.accessToken });
    } else {
      this.client = new Dropbox({
        clientId: auth.clientId,
        clientSecret: auth.clientSecret,
        refreshToken: auth.refreshToken,
      });
    }
  }

  private async ensureDropboxFolderPathExists(
    normalizedFolderPath: string,
  ): Promise<void> {
    // Dropbox does not implicitly create intermediate folders on upload.
    // Normalize to absolute paths like "/a/b/c" and mkdir each prefix.
    const trimmed = normalizedFolderPath.replace(/\/+$/, '');
    if (!trimmed || trimmed === '/') return;

    const segments = trimmed.split('/').filter(Boolean); // removes leading empty segment
    let current = '';

    for (const segment of segments) {
      current += `/${segment}`;
      try {
        await this.client.filesCreateFolderV2({
          path: current,
          autorename: false,
        });
      } catch (err: unknown) {
        if (this.isDropboxFolderConflict(err)) {
          continue;
        }
        throw err;
      }
    }
  }

  private isDropboxFolderConflict(err: unknown): boolean {
    if (!err || typeof err !== 'object') return false;

    const hasConflictText = (value: unknown): boolean =>
      typeof value === 'string' && value.toLowerCase().includes('conflict');

    // DropboxResponseError commonly carries error_summary like:
    // "path/conflict/folder/..."
    const rpcError = (err as { error?: unknown }).error;
    if (rpcError && typeof rpcError === 'object') {
      const summary = (rpcError as { error_summary?: unknown }).error_summary;
      if (hasConflictText(summary)) return true;
    }

    const message =
      'message' in err &&
      typeof (err as { message?: unknown }).message === 'string'
        ? (err as { message: string }).message
        : '';
    if (hasConflictText(message)) return true;

    const errorObj = (err as { error?: unknown }).error;
    if (!errorObj || typeof errorObj !== 'object') return false;

    const topTag = (errorObj as { ['.tag']?: unknown })['.tag'];
    if (topTag === 'path') {
      const nested = (errorObj as { error?: unknown }).error;
      if (nested && typeof nested === 'object') {
        const pathTag = (nested as { path?: unknown }).path;
        if (pathTag && typeof pathTag === 'object') {
          const conflictTag = (pathTag as { ['.tag']?: unknown })['.tag'];
          return conflictTag === 'conflict';
        }
      }
    }

    return false;
  }

  async uploadFile(
    sourcePath: string,
    destinationKey: string,
  ): Promise<string> {
    await this.ensureDropboxFolderPathExists(this.folderPath);

    const fileBuffer = await fs.readFile(sourcePath);
    const dropboxPath = `${this.folderPath}/${destinationKey}`;
    await this.client.filesUpload({
      path: dropboxPath,
      contents: fileBuffer,
      mode: { '.tag': 'overwrite' },
    });
    await fs.unlink(sourcePath);
    this.logger.log(`Uploaded ${destinationKey} to Dropbox at ${dropboxPath}`);
    return destinationKey;
  }

  async getFileStream(storageKey: string): Promise<Readable> {
    const dropboxPath = `${this.folderPath}/${storageKey}`;
    const response = await this.client.filesDownload({
      path: dropboxPath,
    });
    type DownloadedFile = files.FileMetadata & { fileBinary?: Buffer };
    const result = response.result as DownloadedFile;
    const buffer = result.fileBinary;
    if (!buffer) throw new NotFoundException('File not found in Dropbox');
    const readable = new Readable();
    readable.push(buffer);
    readable.push(null);
    return readable;
  }

  async deleteFile(storageKey: string): Promise<void> {
    const dropboxPath = `${this.folderPath}/${storageKey}`;
    try {
      await this.client.filesDeleteV2({ path: dropboxPath });
      this.logger.log(`Deleted ${storageKey} from Dropbox`);
    } catch {
      // File may not exist, ignore
    }
  }
}

@Injectable()
export class StorageService {
  private localProvider = new LocalStorageProvider();
  private readonly logger = new Logger(StorageService.name);

  constructor(private readonly settingsService: SettingsService) {}

  private async getProvider(
    providerName?: PrismaStorageProvider,
  ): Promise<FileStorageProvider> {
    const resolvedProvider =
      providerName ?? (await this.settingsService.getStorageProvider());
    if (resolvedProvider === 'AZURE_BLOB') {
      throw new Error('Azure Blob storage is not implemented in this deployment.');
    }
    if (resolvedProvider === 'GCS') {
      const keyJson = await this.settingsService.getGcsServiceAccountKey();
      const bucketName = await this.settingsService.getGcsBucketName();
      if (!keyJson || !bucketName) {
        throw new Error(
          'GCS storage is not configured. Please set GCS_BUCKET_NAME and GCS_SERVICE_ACCOUNT_KEY in Settings → System.',
        );
      }
      return new GcsStorageProvider(keyJson, bucketName);
    }
    if (resolvedProvider === 'S3') {
      const { bucketName, region, accessKeyId, secretAccessKey, endpoint } =
        await this.settingsService.getS3Config();
      if (!bucketName || !accessKeyId || !secretAccessKey) {
        throw new Error(
          'S3 storage is not configured. Please set S3_BUCKET_NAME, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY in Settings → System.',
        );
      }
      return new S3StorageProvider(
        accessKeyId,
        secretAccessKey,
        bucketName,
        region,
        endpoint || undefined,
      );
    }
    if (resolvedProvider === 'DROPBOX') {
      const cfg = await this.settingsService.getDropboxConfig();
      if (!SettingsService.isDropboxAuthConfigured(cfg)) {
        throw new Error(
          'Dropbox storage is not configured. Set App Key, App Secret, and Refresh Token in Settings → System (recommended), or a legacy short-lived access token.',
        );
      }
      const { folderPath, clientId, clientSecret, refreshToken, accessToken } =
        cfg;
      if (clientId && clientSecret && refreshToken) {
        return new DropboxStorageProvider(folderPath, {
          clientId,
          clientSecret,
          refreshToken,
        });
      }
      return new DropboxStorageProvider(folderPath, { accessToken });
    }
    return this.localProvider;
  }

  async isConfigured(): Promise<{
    configured: boolean;
    provider: string;
    message?: string;
  }> {
    try {
      const providerName = await this.settingsService.getStorageProvider();
      if (providerName === 'GCS') {
        const keyJson = await this.settingsService.getGcsServiceAccountKey();
        const bucketName = await this.settingsService.getGcsBucketName();
        if (!keyJson || !bucketName) {
          return {
            configured: false,
            provider: 'GCS',
            message: 'GCS bucket name or service account key is missing.',
          };
        }
      }
      if (providerName === 'S3') {
        const { bucketName, accessKeyId, secretAccessKey } =
          await this.settingsService.getS3Config();
        if (!bucketName || !accessKeyId || !secretAccessKey) {
          return {
            configured: false,
            provider: 'S3',
            message: 'S3 bucket name, access key, or secret key is missing.',
          };
        }
      }
      if (providerName === 'DROPBOX') {
        const cfg = await this.settingsService.getDropboxConfig();
        if (!SettingsService.isDropboxAuthConfigured(cfg)) {
          return {
            configured: false,
            provider: 'DROPBOX',
            message:
              'Dropbox App Key, App Secret, and Refresh Token (or a legacy access token) are missing.',
          };
        }
      }
      return { configured: true, provider: providerName };
    } catch {
      return {
        configured: false,
        provider: 'UNKNOWN',
        message: 'Could not determine storage configuration.',
      };
    }
  }

  /**
   * High level API to upload a file respecting current active settings
   */
  async copyTempFileToStorage(
    tempFilePath: string,
    uniqueKey: string,
    providerName?: SupportedStorageProvider,
  ): Promise<string> {
    const resolvedProvider =
      providerName ?? (await this.settingsService.getStorageProvider());
    this.logger.log(
      `[storage] copy_temp_to_storage provider=${resolvedProvider} key=${uniqueKey} temp=${tempFilePath}`,
    );

    try {
      const provider = await this.getProvider(resolvedProvider);
      const key = await provider.uploadFile(tempFilePath, uniqueKey);
      this.logger.log(
        `[storage] copy_temp_to_storage_ok provider=${resolvedProvider} key=${key}`,
      );
      return key;
    } catch (err) {
      const msg = StorageService.describeStorageFailure(err);
      this.logger.error(
        `[storage] copy_temp_to_storage_failed provider=${resolvedProvider} key=${uniqueKey} temp=${tempFilePath} msg=${msg}`,
        err instanceof Error ? err.stack : undefined,
      );
      throw err;
    }
  }

  private static describeStorageFailure(err: unknown): string {
    if (err instanceof DropboxResponseError) {
      const rpc = err.error as unknown;
      if (rpc && typeof rpc === 'object') {
        const summary = (rpc as { error_summary?: unknown }).error_summary;
        if (typeof summary === 'string' && summary.trim()) {
          return `Dropbox HTTP ${err.status}: ${summary.trim()}`;
        }
      }
      try {
        return `Dropbox HTTP ${err.status}: ${JSON.stringify(rpc)}`;
      } catch {
        return `Dropbox HTTP ${err.status}: (unserializable error payload)`;
      }
    }

    if (err instanceof Error) return err.message;
    return String(err);
  }

  async getFileStream(
    storageKey: string,
    providerName?: PrismaStorageProvider,
  ): Promise<Readable> {
    const provider = await this.getProvider(providerName);
    return provider.getFileStream(storageKey);
  }

  async deleteFile(
    storageKey: string,
    providerName?: PrismaStorageProvider,
  ): Promise<void> {
    const provider = await this.getProvider(providerName);
    return provider.deleteFile(storageKey);
  }
}
