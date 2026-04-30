import type { Document } from './document.interface';
import type { CreateDocumentDto } from './dto/create-document.dto';
import type { FileInfo } from './documents.service';

export const DOCUMENTS_REPOSITORY = Symbol('DOCUMENTS_REPOSITORY');

export type DocumentVisibilityScope =
  | 'catalog' // what a normal user can browse
  | 'owner' // uploader can always see their own
  | 'review'; // reviewers can see pending/rejected

export interface DocumentsRepository {
  findVisibleForUser(
    userId: string,
    userRole: string,
    userPermissions?: Set<string>,
    userDepartmentId?: string | null,
  ): Promise<Document[]>;

  findOneVisibleForUser(
    userId: string,
    id: string,
    userRole: string,
    userPermissions?: Set<string>,
    userDepartmentId?: string | null,
  ): Promise<Document | undefined>;

  findById(id: string): Promise<Document | undefined>;

  createWithFile(
    userId: string,
    dto: CreateDocumentDto,
    fileInfo: FileInfo,
  ): Promise<Document>;

  approve(id: string, reviewedById: string): Promise<Document | undefined>;

  reject(
    id: string,
    reviewedById: string,
    rejectionReason?: string,
  ): Promise<Document | undefined>;

  findPendingApprovals(
    userId: string,
    userRole: string,
    userPermissions?: Set<string>,
    userDepartmentId?: string | null,
  ): Promise<Document[]>;
}
