import { SetMetadata } from '@nestjs/common';
import { DocumentPermission } from '@prisma/client';

export const DOCUMENT_PERMISSION_KEY = 'document_permission';
export const RequireDocumentPermission = (permission: DocumentPermission) =>
  SetMetadata(DOCUMENT_PERMISSION_KEY, permission);
