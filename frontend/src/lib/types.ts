export type Classification = "INTERNAL" | "RESTRICTED" | "CONFIDENTIAL";
export type DocumentStatus = "PENDING" | "APPROVED" | "REJECTED";

export type NotificationType =
  | "ACCESS_REQUEST_SUBMITTED"
  | "DOCUMENT_PENDING_APPROVAL"
  | "ACCESS_REQUEST_RESOLVED"
  | "DOCUMENT_APPROVED"
  | "DOCUMENT_REJECTED";

export interface NotificationDto {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  actionUrl: string;
  relatedDocumentId?: string | null;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string | null;
  action: string;
  details: any;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
  user?: {
    id: string;
    name: string | null;
    email: string;
    avatar?: string | null;
  };
}

export enum StorageProvider {
  LOCAL = "LOCAL",
  S3 = "S3",
  GCS = "GCS",
  AZURE_BLOB = "AZURE_BLOB",
  DROPBOX = "DROPBOX",
}

export type StorageUsageSource =
  | "app-db"
  | "provider-api"
  | "configured-quota"
  | "unknown";

export interface StorageProviderSummary {
  provider: StorageProvider;
  configured: boolean;
  active: boolean;
  usedBytes: number;
  limitBytes: number | null;
  freeBytes: number | null;
  source: StorageUsageSource;
  message?: string;
  color: string;
}

export interface Department {
  id: string;
  name: string;
  description?: string;
  defaultRoleId?: string | null;
  createdAt: string;
  _count?: { users: number; categories: number };
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  color?: string;
  createdAt: string; // ISO string
  departmentId?: string | null;
  department?: { id: string; name: string } | null;
}

export interface Document {
  id: string;
  title: string;
  description?: string;
  classification: Classification;
  status: DocumentStatus;
  storageProvider: StorageProvider;
  sizeBytes: string;
  originalFilename: string;
  mimeType: string;
  uploadedById: string;
  uploadedBy?: { name: string | null; email: string };
  departmentId?: string | null;
  department?: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
  categoryIds?: string[];
  rejectionReason?: string;
  isFavorite?: boolean;
  isShared?: boolean;
  shareToken?: string;
  isDeleted?: boolean;
  allowedActions?: string[];
}

export type UserRole = string; // Dynamic role name (e.g. "ADMIN", "USER", or any custom role)

export type UserStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";

export type SystemPermission =
  | "DOCUMENT_VIEW"
  | "DOCUMENT_CREATE"
  | "DOCUMENT_UPDATE"
  | "DOCUMENT_DELETE"
  | "DOCUMENT_APPROVE"
  | "DOCUMENT_SHARE"
  | "DOCUMENT_DOWNLOAD"
  | "DOCUMENT_VIEW_ALL"
  | "USER_VIEW"
  | "USER_CREATE"
  | "USER_UPDATE"
  | "USER_DELETE"
  | "ROLE_VIEW"
  | "ROLE_CREATE"
  | "ROLE_UPDATE"
  | "ROLE_DELETE"
  | "PERMISSION_VIEW"
  | "PERMISSION_GRANT"
  | "PERMISSION_REVOKE"
  | "ACCESS_REQUEST_VIEW"
  | "ACCESS_REQUEST_CREATE"
  | "ACCESS_REQUEST_REVIEW"
  | "CATEGORY_VIEW"
  | "CATEGORY_CREATE"
  | "CATEGORY_UPDATE"
  | "CATEGORY_DELETE"
  | "SETTINGS_VIEW"
  | "SETTINGS_UPDATE"
  | "AUDIT_LOG_VIEW"
  | "REPORT_VIEW"
  | "REPORT_EXPORT"
  | "DEPARTMENT_VIEW"
  | "DEPARTMENT_CREATE"
  | "DEPARTMENT_UPDATE"
  | "DEPARTMENT_DELETE"
  | "DEPARTMENT_MANAGE_MEMBERS";

export interface UserPermissionBreakdown {
  rolePermissions: SystemPermission[];
  directPermissions: SystemPermission[];
  effectivePermissions: SystemPermission[];
}

export interface User {
  id: string;
  name?: string;
  email: string;
  role: string | null; // Role name string e.g. "ADMIN", "USER", or custom
  roleId: string | null; // Role UUID for assignment
  status: UserStatus;
  createdAt: string;
  twoFactorEnabled: boolean;
  avatar?: string;
  lastLogin?: string;
  departmentId?: string | null;
  department?: { id: string; name: string } | null;
}

export interface UserSession {
  id: string;
  userId: string;
  deviceLabel: string;
  ipAddress: string | null;
  lastIpAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string;
  expiresAt: string;
  revokedAt: string | null;
  isCurrent: boolean;
}

export type AccessRequestStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface AccessRequest {
  id: string;
  documentId: string;
  userId: string;
  reason: string;
  status: AccessRequestStatus;
  requestedPermissions: string[];
  reviewedById?: string;
  reviewedAt?: string;
  createdAt: string;
  document?: {
    title: string;
  };
  user?: {
    name: string;
    email: string;
  };
}

export interface DashboardSummary {
  counts: {
    categories: number;
    files: number;
    pending: number;
  };
  recentDocuments: (Document & {
    uploadedBy: { name: string | null; email: string };
  })[];
  storageStats: {
    name: string;
    used: number;
    limit: number | null;
    color: string;
  }[];
  storageProviders: StorageProviderSummary[];
  fileActivity: {
    date: string;
    count: number;
  }[];
  activeUsers: {
    total: number;
    online: number;
    recent: User[];
  };
  recentAuditLogs: AuditLog[];
}
