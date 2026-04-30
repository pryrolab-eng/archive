import { Injectable } from '@nestjs/common';
import type {
  DocumentClassification,
  DocumentStatus,
  StorageProvider,
} from '@prisma/client';
import { DocumentPermission, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import type { CreateDocumentDto } from './dto/create-document.dto';
import type { Document } from './document.interface';
import type { DocumentsRepository } from './documents.repository';
import type { FileInfo } from './documents.service';

function toDoc(row: any): Document {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? undefined,
    status: row.status as DocumentStatus,
    classification: row.classification as DocumentClassification,
    rejectionReason: row.rejectionReason ?? undefined,
    storageProvider: row.storageProvider as StorageProvider,
    storageKey: row.storageKey,
    originalFilename: row.originalFilename,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes.toString(),
    checksumSha256: row.checksumSha256 ?? undefined,
    isFavorite: row.isFavorite,
    isShared: row.isShared,
    shareToken: row.shareToken ?? undefined,
    isDeleted: row.isDeleted,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : undefined,
    uploadedById: row.uploadedById,
    uploadedBy: row.uploadedBy
      ? { name: row.uploadedBy.name ?? null, email: row.uploadedBy.email }
      : undefined,
    reviewedById: row.reviewedById ?? undefined,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : undefined,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    categoryIds: row.categories?.map((c: any) => c.categoryId),
    departmentId: row.departmentId ?? null,
    department: row.department
      ? { id: row.department.id, name: row.department.name }
      : undefined,
    allowedActions: row.allowedActions,
  };
}

function attachAllowedActions(
  row: any,
  userId: string,
  userRole: string,
  userPermissions?: Set<string>,
  userDepartmentId?: string | null,
): Document {
  const doc = toDoc(row);
  const actions = new Set<DocumentPermission>();
  const canViewAll = userPermissions?.has('DOCUMENT_VIEW_ALL');

  // Layer 1: Implicit Permissions (Owner/Admin)
  if (userRole === 'ADMIN' || row.uploadedById === userId) {
    doc.allowedActions = [
      DocumentPermission.VIEW,
      DocumentPermission.DOWNLOAD,
      DocumentPermission.EDIT,
      DocumentPermission.DELETE,
      DocumentPermission.SHARE,
      DocumentPermission.MANAGE,
    ];
    return doc;
  }

  const deptOkForCatalog =
    canViewAll ||
    !row.departmentId ||
    (!!userDepartmentId && row.departmentId === userDepartmentId);

  // Layer 2: Classification defaults (department-scoped catalog)
  if (row.classification === 'INTERNAL' && row.status === 'APPROVED' && deptOkForCatalog) {
    actions.add(DocumentPermission.VIEW);
    actions.add(DocumentPermission.DOWNLOAD);
  }

  // Layer 3: Explicit Grants
  const validGrants = row.accessGrants?.filter(
    (g: any) =>
      g.userId === userId && (!g.expiresAt || g.expiresAt > new Date()),
  );

  const grant = validGrants?.[0];

  if (grant) {
    if (grant.permissions.includes(DocumentPermission.MANAGE)) {
      return {
        ...doc,
        allowedActions: [
          DocumentPermission.VIEW,
          DocumentPermission.DOWNLOAD,
          DocumentPermission.EDIT,
          DocumentPermission.DELETE,
          DocumentPermission.SHARE,
          DocumentPermission.MANAGE,
        ],
      };
    }
    grant.permissions.forEach((p: DocumentPermission) => actions.add(p));
  }

  const canApprove = userPermissions?.has('DOCUMENT_APPROVE');
  const pendingDeptOk =
    canViewAll ||
    !row.departmentId ||
    !userDepartmentId ||
    row.departmentId === userDepartmentId;

  if (canApprove && row.status !== 'APPROVED' && pendingDeptOk) {
    actions.add(DocumentPermission.VIEW);
    actions.add(DocumentPermission.DOWNLOAD);
  }

  doc.allowedActions = Array.from(actions);
  return doc;
}

@Injectable()
export class PrismaDocumentsRepository implements DocumentsRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settingsService: SettingsService,
  ) {}

  async findVisibleForUser(
    userId: string,
    userRole: string,
    userPermissions?: Set<string>,
    userDepartmentId?: string | null,
  ) {
    if (userRole === 'ADMIN') {
      const rows = await this.prisma.document.findMany({
        where: { isDeleted: false },
        orderBy: { createdAt: 'desc' },
        include: {
          uploadedBy: { select: { name: true, email: true } },
          categories: true,
          department: { select: { id: true, name: true } },
        },
      });
      return rows.map((r) =>
        attachAllowedActions(r, userId, userRole, userPermissions, userDepartmentId),
      );
    }

    const canApprove = userPermissions?.has('DOCUMENT_APPROVE');
    const canViewAll = userPermissions?.has('DOCUMENT_VIEW_ALL');

    const approvedScope: Prisma.DocumentWhereInput = canViewAll
      ? { status: 'APPROVED' }
      : userDepartmentId
        ? {
            status: 'APPROVED',
            OR: [{ departmentId: userDepartmentId }, { departmentId: null }],
          }
        : { status: 'APPROVED', departmentId: null };

    const pendingScope: Prisma.DocumentWhereInput = canViewAll
      ? { status: { in: ['PENDING', 'REJECTED'] } }
      : userDepartmentId
        ? {
            status: { in: ['PENDING', 'REJECTED'] },
            OR: [{ departmentId: userDepartmentId }, { departmentId: null }],
          }
        : { status: { in: ['PENDING', 'REJECTED'] }, departmentId: null };

    const orClauses: Prisma.DocumentWhereInput[] = [
      approvedScope,
      { uploadedById: userId },
      {
        accessGrants: {
          some: {
            userId,
            permissions: { hasSome: ['VIEW', 'MANAGE'] },
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
        },
      },
    ];

    if (canApprove) {
      orClauses.push(pendingScope);
    }

    const rows = await this.prisma.document.findMany({
      where: {
        isDeleted: false,
        OR: orClauses,
      },
      include: {
        uploadedBy: { select: { name: true, email: true } },
        accessGrants: { where: { userId } },
        categories: true,
        department: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((r) =>
      attachAllowedActions(r, userId, userRole, userPermissions, userDepartmentId),
    );
  }

  async findOneVisibleForUser(
    userId: string,
    id: string,
    userRole: string,
    userPermissions?: Set<string>,
    userDepartmentId?: string | null,
  ) {
    const row = await this.prisma.document.findUnique({
      where: { id },
      include: {
        uploadedBy: { select: { name: true, email: true } },
        accessGrants: { where: { userId } },
        categories: true,
        department: { select: { id: true, name: true } },
      },
    });

    if (!row || row.isDeleted) return undefined;

    if (userRole === 'ADMIN')
      return attachAllowedActions(row, userId, userRole, userPermissions, userDepartmentId);

    const isOwner = row.uploadedById === userId;
    const canViewAll = userPermissions?.has('DOCUMENT_VIEW_ALL');
    const canApprove = userPermissions?.has('DOCUMENT_APPROVE');
    const pendingDeptOk =
      canViewAll ||
      !row.departmentId ||
      !userDepartmentId ||
      row.departmentId === userDepartmentId;
    const canReview = canApprove && row.status !== 'APPROVED' && pendingDeptOk;

    const grant = row.accessGrants?.[0];
    const hasValidGrant =
      grant &&
      (grant.permissions.includes('VIEW') ||
        grant.permissions.includes('MANAGE')) &&
      (!grant.expiresAt || grant.expiresAt > new Date());

    const isApproved = row.status === 'APPROVED';
    const approvedDeptOk =
      canViewAll ||
      !row.departmentId ||
      (!!userDepartmentId && row.departmentId === userDepartmentId);

    if (!isOwner && !canReview && !hasValidGrant && !(isApproved && approvedDeptOk))
      return undefined;

    return attachAllowedActions(row, userId, userRole, userPermissions, userDepartmentId);
  }

  async findById(id: string): Promise<Document | undefined> {
    const row = await this.prisma.document.findUnique({
      where: { id },
      include: {
        categories: true,
        department: { select: { id: true, name: true } },
      },
    });
    if (!row || row.isDeleted) return undefined;
    return toDoc(row);
  }

  async createWithFile(
    userId: string,
    dto: CreateDocumentDto,
    fileInfo: FileInfo,
  ) {
    const storageProvider = await this.settingsService.getStorageProvider();

    const created = await this.prisma.document.create({
      data: {
        title: dto.title,
        description: dto.description,
        classification: dto.classification ?? 'INTERNAL',
        uploadedById: userId,
        departmentId: dto.departmentId,
        storageProvider,
        storageKey: fileInfo.storageKey,
        originalFilename: fileInfo.originalFilename,
        mimeType: fileInfo.mimeType,
        sizeBytes: BigInt(fileInfo.sizeBytes),
        categories: dto.categoryIds?.length
          ? {
              create: dto.categoryIds.map((id) => ({
                categoryId: id,
              })),
            }
          : undefined,
      },
      include: {
        department: { select: { id: true, name: true } },
      },
    });
    return toDoc(created);
  }

  async approve(id: string, reviewedById: string) {
    const existing = await this.prisma.document.findUnique({ where: { id } });
    if (!existing || existing.isDeleted) return undefined;

    const updated = await this.prisma.document.update({
      where: { id },
      data: {
        status: 'APPROVED',
        rejectionReason: null,
        reviewedById,
        reviewedAt: new Date(),
      },
    });
    return toDoc(updated);
  }

  async reject(id: string, reviewedById: string, rejectionReason?: string) {
    const existing = await this.prisma.document.findUnique({ where: { id } });
    if (!existing || existing.isDeleted) return undefined;

    const updated = await this.prisma.document.update({
      where: { id },
      data: {
        status: 'REJECTED',
        rejectionReason: rejectionReason ?? null,
        reviewedById,
        reviewedAt: new Date(),
      },
    });
    return toDoc(updated);
  }

  async findPendingApprovals(
    _userId: string,
    userRole: string,
    userPermissions?: Set<string>,
    userDepartmentId?: string | null,
  ) {
    const canViewAll = userPermissions?.has('DOCUMENT_VIEW_ALL');
    const where: Prisma.DocumentWhereInput =
      userRole === 'ADMIN' || canViewAll
        ? { status: 'PENDING', isDeleted: false }
        : userDepartmentId
          ? {
              status: 'PENDING',
              isDeleted: false,
              OR: [{ departmentId: userDepartmentId }, { departmentId: null }],
            }
          : { status: 'PENDING', isDeleted: false, departmentId: null };

    const rows = await this.prisma.document.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        uploadedBy: { select: { name: true, email: true } },
        categories: true,
        department: { select: { id: true, name: true } },
      },
    });
    return rows.map(toDoc);
  }
}
