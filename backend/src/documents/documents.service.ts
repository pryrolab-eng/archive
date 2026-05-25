import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Document } from './document.interface';
import { DOCUMENTS_REPOSITORY } from './documents.repository';
import type { DocumentsRepository } from './documents.repository';
import type { CreateDocumentDto } from './dto/create-document.dto';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType, Permission, StorageProvider } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionsService } from '../permissions/permissions.service';

export interface FileInfo {
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: StorageProvider;
  storageKey: string;
}

@Injectable()
export class DocumentsService {
  private readonly tokenStore = new Map<string, { documentId: string; userId: string; expires: number }>();

  constructor(
    @Inject(DOCUMENTS_REPOSITORY)
    private readonly documentsRepository: DocumentsRepository,
    private readonly notificationsService: NotificationsService,
    private readonly prisma: PrismaService,
    private readonly permissionsService: PermissionsService,
  ) {
    // Basic cleanup of expired tokens every minute
    setInterval(() => {
      const now = Date.now();
      for (const [token, data] of this.tokenStore.entries()) {
        if (data.expires < now) {
          this.tokenStore.delete(token);
        }
      }
    }, 60000);
  }

  async createDownloadToken(documentId: string, userId: string): Promise<string> {
    const token = crypto.randomUUID();
    this.tokenStore.set(token, {
      documentId,
      userId,
      expires: Date.now() + 60000, // 60 seconds
    });
    return token;
  }

  async validateAndUseToken(token: string, documentId: string): Promise<boolean> {
    const data = this.tokenStore.get(token);
    if (!data) return false;

    // Check expiration
    if (data.expires < Date.now()) {
      this.tokenStore.delete(token);
      return false;
    }

    // Check matching document
    if (data.documentId !== documentId) return false;

    // VALIDATED: CONSUME THE TOKEN (it can only be used once)
    this.tokenStore.delete(token);
    return true;
  }

  async listForUser(
    userId: string,
    userRole: string,
    userPermissions?: Set<string>,
    userDepartmentId?: string | null,
  ): Promise<Document[]> {
    return this.documentsRepository.findVisibleForUser(
      userId,
      userRole,
      userPermissions,
      userDepartmentId,
    );
  }

  async getForUser(
    userId: string,
    id: string,
    userRole: string,
    userPermissions?: Set<string>,
    userDepartmentId?: string | null,
  ): Promise<Document> {
    const doc = await this.documentsRepository.findOneVisibleForUser(
      userId,
      id,
      userRole,
      userPermissions,
      userDepartmentId,
    );
    if (!doc) throw new NotFoundException('Document not found');
    return doc;
  }

  async findById(id: string): Promise<Document | undefined> {
    return this.documentsRepository.findById(id);
  }

  async createWithFile(
    userId: string,
    userRole: string,
    userDepartmentId: string | null,
    dto: CreateDocumentDto,
    fileInfo: FileInfo,
  ): Promise<Document> {
    const perms = await this.permissionsService.getUserPermissions(userId);
    const permSet = new Set(perms);

    const isElevated =
      userRole === 'ADMIN' || permSet.has(Permission.DOCUMENT_VIEW_ALL);

    if (!isElevated) {
      if (!userDepartmentId) {
        throw new ForbiddenException(
          'You must be assigned to a department before uploading documents.',
        );
      }
      if (dto.departmentId !== userDepartmentId) {
        throw new ForbiddenException('You can only upload documents for your own department.');
      }
    }

    const dept = await this.prisma.department.findUnique({
      where: { id: dto.departmentId },
    });
    if (!dept) {
      throw new BadRequestException('Invalid department');
    }

    if (dto.categoryIds?.length) {
      const cats = await this.prisma.category.findMany({
        where: { id: { in: dto.categoryIds } },
      });
      if (cats.length !== dto.categoryIds.length) {
        throw new BadRequestException('One or more categories were not found');
      }
      for (const c of cats) {
        if (c.departmentId && c.departmentId !== dto.departmentId) {
          throw new BadRequestException(
            `Category "${c.name}" is assigned to a different department than the document`,
          );
        }
      }
    }

    const result = await this.documentsRepository.createWithFile(userId, dto, fileInfo);

    // Notify users with DOCUMENT_APPROVE permission
    await this.notificationsService.notifyUsersWithPermission(Permission.DOCUMENT_APPROVE, {
      type: NotificationType.DOCUMENT_PENDING_APPROVAL,
      title: 'Document Pending Approval',
      message: `"${result.title}" was uploaded and is awaiting approval`,
      actionUrl: '/workflows',
      relatedDocumentId: result.id,
    });

    return result;
  }

  async approve(id: string, reviewedById: string): Promise<Document> {
    const doc = await this.documentsRepository.approve(id, reviewedById);
    if (!doc) throw new NotFoundException('Document not found');
    await this.notificationsService.onDocumentReviewResolved({
      documentId: doc.id,
      documentTitle: doc.title,
      uploadedById: doc.uploadedById,
      outcome: 'APPROVED',
    });
    return doc;
  }

  async reject(
    id: string,
    reviewedById: string,
    rejectionReason?: string,
  ): Promise<Document> {
    const doc = await this.documentsRepository.reject(id, reviewedById, rejectionReason);
    if (!doc) throw new NotFoundException('Document not found');
    await this.notificationsService.onDocumentReviewResolved({
      documentId: doc.id,
      documentTitle: doc.title,
      uploadedById: doc.uploadedById,
      outcome: 'REJECTED',
      rejectionReason: doc.rejectionReason,
    });
    return doc;
  }

  async listPending(
    userId: string,
    userRole: string,
    userPermissions?: Set<string>,
    userDepartmentId?: string | null,
  ): Promise<Document[]> {
    return this.documentsRepository.findPendingApprovals(
      userId,
      userRole,
      userPermissions,
      userDepartmentId,
    );
  }
}
