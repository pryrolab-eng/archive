import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { DocumentStatus, Prisma } from '@prisma/client';
import { statfs } from 'fs/promises';
import { getDocumentsPath } from '../config/storage-path';
import { AuditService } from '../audit/audit.service';
import { Dropbox } from 'dropbox';
import type { users } from 'dropbox/types';

type StorageProviderName = 'LOCAL' | 'S3' | 'GCS' | 'DROPBOX' | 'AZURE_BLOB';

type StorageUsageSource =
  | 'app-db'
  | 'provider-api'
  | 'configured-quota'
  | 'unknown';

export type DashboardRecentScope = {
  role: string;
  departmentId: string | null;
  hasDocumentViewAll: boolean;
};

export interface StorageProviderSummary {
  provider: StorageProviderName;
  configured: boolean;
  active: boolean;
  usedBytes: number;
  limitBytes: number | null;
  freeBytes: number | null;
  source: StorageUsageSource;
  message?: string;
  color: string;
}

@Injectable()
export class StatsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
    private readonly auditService: AuditService,
  ) {}

  async getDashboardSummary(scope: DashboardRecentScope) {
    const [
      { categoriesCount, totalFilesCount, pendingFilesCount },
      recentDocuments,
      activeUsers,
      storageStats,
      storageProviders,
      fileActivity,
      recentAuditLogs,
    ] = await Promise.all([
      this.getCounts(),
      this.getRecentDocuments(scope),
      this.getActiveUserStats(),
      this.getStorageStats(),
      this.getStorageProvidersSummary(),
      this.getFileActivity(),
      this.auditService.getGlobalLogs(15),
    ]);

    return {
      counts: {
        categories: categoriesCount,
        files: totalFilesCount,
        pending: pendingFilesCount,
      },
      recentDocuments,
      storageStats,
      storageProviders,
      fileActivity,
      activeUsers,
      recentAuditLogs,
    };
  }

  async getCounts() {
    const [categoriesCount, totalFilesCount, pendingFilesCount] =
      await Promise.all([
        this.prisma.category.count(),
        this.prisma.document.count({
          where: { status: DocumentStatus.APPROVED, isDeleted: false },
        }),
        this.prisma.document.count({
          where: { status: DocumentStatus.PENDING, isDeleted: false },
        }),
      ]);
    return { categoriesCount, totalFilesCount, pendingFilesCount };
  }

  async getRecentDocuments(scope: DashboardRecentScope, limit = 3) {
    const deptWhere: Prisma.DocumentWhereInput =
      scope.role === 'ADMIN' || scope.hasDocumentViewAll
        ? {}
        : scope.departmentId
          ? {
              OR: [{ departmentId: scope.departmentId }, { departmentId: null }],
            }
          : { departmentId: null };

    const docs = await this.prisma.document.findMany({
      where: {
        status: DocumentStatus.APPROVED,
        isDeleted: false,
        ...deptWhere,
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        uploadedBy: {
          select: { name: true, email: true },
        },
        department: { select: { id: true, name: true } },
      },
    });
    return docs.map((d) => ({ ...d, sizeBytes: Number(d.sizeBytes) }));
  }

  async getActiveUserStats() {
    const [total, recentActiveUsers] = await Promise.all([
      this.prisma.user.count({ where: { status: 'ACTIVE' } }),
      this.prisma.user.findMany({
        where: { status: 'ACTIVE' },
        orderBy: { lastLogin: 'desc' },
        take: 5,
        select: {
          id: true,
          name: true,
          email: true,
          roleId: true,
          role: { select: { name: true } },
          status: true,
          lastLogin: true,
          avatar: true,
        },
      }),
    ]);

    const fifteenMinsAgo = new Date();
    fifteenMinsAgo.setMinutes(fifteenMinsAgo.getMinutes() - 15);

    const online = await this.prisma.user.count({
      where: {
        status: 'ACTIVE',
        lastLogin: { gte: fifteenMinsAgo },
      },
    });

    return {
      total,
      online,
      recent: recentActiveUsers.map((u) => ({
        ...u,
        role: u.role?.name ?? null,
      })),
    };
  }

  async getStorageStats() {
    const storageGroups = await this.prisma.document.groupBy({
      by: ['storageProvider'],
      where: { isDeleted: false },
      _sum: {
        sizeBytes: true,
      },
    });

    const activeProvider = await this.settingsService.getStorageProvider();

    const localStorageLimitGBSetting = await this.settingsService.get(
      'LOCAL_STORAGE_LIMIT_GB',
    );
    const localStorageLimitGB = localStorageLimitGBSetting
      ? parseInt(localStorageLimitGBSetting, 10)
      : 10;
    const localStorageLimitBytes = localStorageLimitGB * 1024 * 1024 * 1024;

    // Optional provider quotas (only when APIs support it)
    const dropboxConfigured = await this.isDropboxConfigured();
    const shouldFetchDropboxQuota =
      activeProvider === 'DROPBOX' ||
      storageGroups.some((g) => g.storageProvider === 'DROPBOX') ||
      dropboxConfigured;

    const dropboxLimitBytes = await this.getDropboxAllocatedBytesSafely(
      shouldFetchDropboxQuota,
    );

    const usedByProvider = new Map<string, number>();
    for (const g of storageGroups) {
      usedByProvider.set(g.storageProvider, Number(g._sum.sizeBytes || 0));
    }

    // Ensure the currently selected provider appears in dashboard charts even at 0 bytes used
    // (otherwise `/stats/summary` returns an empty `storageStats` array for brand-new installs).
    if (!usedByProvider.has(activeProvider)) {
      usedByProvider.set(activeProvider, 0);
    }

    return Array.from(usedByProvider.entries()).map(([providerName, used]) => {
      let limit: number | null = null;

      if (providerName === 'LOCAL') limit = localStorageLimitBytes;
      if (providerName === 'DROPBOX') limit = dropboxLimitBytes;

      return {
        name: providerName,
        used,
        limit,
        color: this.getProviderColor(providerName),
      };
    });
  }

  /**
   * Normalized storage summary for UI:
   * - usedBytes: bytes stored by this app (from DB aggregates)
   * - limitBytes/freeBytes: only when we can reliably infer them (LOCAL quota, Dropbox account allocation)
   * - S3/GCS: generally no single "account quota" without cloud billing APIs, so limitBytes stays null
   */
  async getStorageProvidersSummary(): Promise<StorageProviderSummary[]> {
    const activeProvider = await this.settingsService.getStorageProvider();

    const storageGroups = await this.prisma.document.groupBy({
      by: ['storageProvider'],
      where: { isDeleted: false },
      _sum: { sizeBytes: true },
    });

    const usedByProvider = new Map<string, number>();
    for (const g of storageGroups) {
      usedByProvider.set(g.storageProvider, Number(g._sum.sizeBytes || 0));
    }

    const localLimitBytes =
      await this.settingsService.getLocalStorageLimitBytes();

    const s3Configured = await this.isS3Configured();
    const gcsConfigured = await this.isGcsConfigured();
    const dropboxConfigured = await this.isDropboxConfigured();

    const dropboxSpace =
      await this.getDropboxSpaceUsageSafely(dropboxConfigured);

    const providers: StorageProviderName[] = [
      'LOCAL',
      'S3',
      'GCS',
      'DROPBOX',
      'AZURE_BLOB',
    ];

    return providers.map((provider) => {
      const configured = this.isProviderConfigured(provider, {
        s3Configured,
        gcsConfigured,
        dropboxConfigured,
      });

      const usedBytes = usedByProvider.get(provider) ?? 0;

      let limitBytes: number | null = null;
      let freeBytes: number | null = null;
      let source: StorageUsageSource = 'app-db';
      let message: string | undefined;

      if (provider === 'LOCAL') {
        limitBytes = localLimitBytes;
        freeBytes = Math.max(0, localLimitBytes - usedBytes);
        source = 'configured-quota';
      }

      if (provider === 'DROPBOX') {
        if (dropboxSpace?.allocatedBytes != null) {
          limitBytes = dropboxSpace.allocatedBytes;
          freeBytes =
            dropboxSpace.usedBytes != null
              ? Math.max(
                  0,
                  dropboxSpace.allocatedBytes - dropboxSpace.usedBytes,
                )
              : null;
          source = 'provider-api';
          message =
            'Dropbox quota reflects your Dropbox account allocation. App usage is based on documents stored by this system.';
        } else if (configured) {
          message =
            'Dropbox is configured, but quota could not be fetched. App usage is still available from stored documents.';
        } else {
          message = 'Dropbox is not configured.';
        }
      }

      if (provider === 'S3') {
        message =
          'S3-compatible storage does not expose a single reliable quota in this app. Showing bytes used by documents stored in S3.';
      }

      if (provider === 'GCS') {
        message =
          'GCS does not expose a single reliable quota in this app without billing/project APIs. Showing bytes used by documents stored in GCS.';
      }

      if (provider === 'AZURE_BLOB') {
        message = 'Azure Blob storage is not implemented in this deployment.';
      }

      return {
        provider,
        configured,
        active: provider === activeProvider,
        usedBytes,
        limitBytes,
        freeBytes,
        source,
        message,
        color: this.getProviderColor(provider),
      };
    });
  }

  async getFileActivity(days = 7) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const activityDataRaw = await this.prisma.document.findMany({
      where: {
        status: DocumentStatus.APPROVED,
        createdAt: { gte: startDate },
        isDeleted: false,
      },
      select: {
        createdAt: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    const activityMap = new Map<string, number>();
    activityDataRaw.forEach((doc) => {
      const day = doc.createdAt.toISOString().split('T')[0];
      activityMap.set(day, (activityMap.get(day) || 0) + 1);
    });

    return Array.from(activityMap.entries()).map(([date, count]) => ({
      date,
      count,
    }));
  }

  private getProviderColor(provider: string) {
    switch (provider) {
      case 'LOCAL':
        return '#8B5CF6';
      case 'S3':
        return '#F59E0B';
      case 'GCS':
        return '#3B82F6';
      case 'AZURE_BLOB':
        return '#0EA5E9';
      case 'DROPBOX':
        return '#2563EB';
      default:
        return '#94A3B8';
    }
  }

  private async isS3Configured(): Promise<boolean> {
    const { bucketName, accessKeyId, secretAccessKey } =
      await this.settingsService.getS3Config();
    return Boolean(bucketName && accessKeyId && secretAccessKey);
  }

  private async isGcsConfigured(): Promise<boolean> {
    const keyJson = await this.settingsService.getGcsServiceAccountKey();
    const bucketName = await this.settingsService.getGcsBucketName();
    return Boolean(keyJson && bucketName);
  }

  private async isDropboxConfigured(): Promise<boolean> {
    const cfg = await this.settingsService.getDropboxConfig();
    return SettingsService.isDropboxAuthConfigured(cfg);
  }

  private isProviderConfigured(
    provider: StorageProviderName,
    flags: {
      s3Configured: boolean;
      gcsConfigured: boolean;
      dropboxConfigured: boolean;
    },
  ): boolean {
    if (provider === 'LOCAL') return true;
    if (provider === 'S3') return flags.s3Configured;
    if (provider === 'GCS') return flags.gcsConfigured;
    if (provider === 'DROPBOX') return flags.dropboxConfigured;
    return false;
  }

  private async getDropboxSpaceUsageSafely(configured: boolean): Promise<{
    allocatedBytes: number | null;
    usedBytes: number | null;
  } | null> {
    if (!configured) return null;

    try {
      const cfg = await this.settingsService.getDropboxConfig();
      if (!SettingsService.isDropboxAuthConfigured(cfg)) return null;

      const client =
        cfg.clientId && cfg.clientSecret && cfg.refreshToken
          ? new Dropbox({
              clientId: cfg.clientId,
              clientSecret: cfg.clientSecret,
              refreshToken: cfg.refreshToken,
            })
          : new Dropbox({ accessToken: cfg.accessToken });
      const res = await client.usersGetSpaceUsage();
      const spaceUsage: users.SpaceUsage = res.result;

      const allocation = spaceUsage.allocation;
      const used = spaceUsage.used;

      let allocatedBytes: number | null = null;
      if (
        allocation['.tag'] === 'individual' ||
        allocation['.tag'] === 'team'
      ) {
        allocatedBytes = allocation.allocated;
      } else {
        allocatedBytes = null;
      }

      const usedBytes = typeof used === 'number' ? used : null;

      return { allocatedBytes, usedBytes };
    } catch {
      return null;
    }
  }

  private async getDropboxAllocatedBytesSafely(
    shouldFetch: boolean,
  ): Promise<number | null> {
    if (!shouldFetch) return null;
    const space = await this.getDropboxSpaceUsageSafely(shouldFetch);
    return space?.allocatedBytes ?? null;
  }

  /**
   * Returns real-time local storage health:
   * - limitBytes: the admin-configured quota
   * - usedBytes: actual bytes of files in uploads/documents (from DB aggregate)
   * - diskFreeBytes: actual free bytes on the physical disk partition
   * - diskTotalBytes: total physical disk size
   * - percentUsed: usedBytes / limitBytes * 100
   * - status: 'ok' | 'warning' (>70%) | 'critical' (>90%)
   */
  async getStorageHealth() {
    const provider = await this.settingsService.getStorageProvider();
    const limitBytes = await this.settingsService.getLocalStorageLimitBytes();

    // Actual bytes stored (from DB — matches what's on disk for LOCAL)
    const agg = await this.prisma.document.aggregate({
      where: { isDeleted: false, storageProvider: 'LOCAL' },
      _sum: { sizeBytes: true },
    });
    const usedBytes = Number(agg._sum.sizeBytes ?? 0);

    // Physical disk stats for the configured storage path (local disk, NAS, or mounted volume)
    const uploadsDir = getDocumentsPath();
    let diskFreeBytes = 0;
    let diskTotalBytes = 0;
    try {
      const stats = await statfs(uploadsDir);
      diskFreeBytes = stats.bfree * stats.bsize;
      diskTotalBytes = stats.blocks * stats.bsize;
    } catch {
      // statfs not available on all platforms (Windows fallback)
      diskFreeBytes = Math.max(0, limitBytes - usedBytes);
      diskTotalBytes = limitBytes;
    }

    const percentUsed = limitBytes > 0 ? (usedBytes / limitBytes) * 100 : 0;
    const freeInQuota = Math.max(0, limitBytes - usedBytes);

    let status: 'ok' | 'warning' | 'critical' = 'ok';
    if (percentUsed >= 90) status = 'critical';
    else if (percentUsed >= 70) status = 'warning';

    return {
      provider,
      limitBytes,
      usedBytes,
      freeInQuota,
      diskFreeBytes,
      diskTotalBytes,
      percentUsed: Math.min(percentUsed, 100),
      status,
    };
  }
}
