import type {
  DocumentClassification,
  DocumentStatus,
  StorageProvider,
  DocumentPermission,
} from '@prisma/client';

export interface Document {
  id: string;
  title: string;
  description?: string;

  status: DocumentStatus;
  classification: DocumentClassification;
  rejectionReason?: string;

  storageProvider: StorageProvider;
  storageKey: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: string;
  checksumSha256?: string;

  isFavorite: boolean;
  isShared: boolean;
  shareToken?: string;
  isDeleted: boolean;
  deletedAt?: string;

  uploadedById: string;
  uploadedBy?: { name: string | null; email: string };
  reviewedById?: string;
  reviewedAt?: string;

  departmentId?: string | null;
  department?: { id: string; name: string } | null;

  createdAt: string;
  updatedAt: string;
  categoryIds?: string[];
  allowedActions?: DocumentPermission[];
}
