import { SystemPermission } from "./types";

export const PERMISSIONS_CONFIG: { key: SystemPermission; label: string; desc: string }[] = [
  // Documents
  { key: 'DOCUMENT_VIEW',          label: 'View Documents',          desc: 'View document list and metadata.' },
  { key: 'DOCUMENT_CREATE',        label: 'Upload Documents',        desc: 'Upload new documents for review.' },
  { key: 'DOCUMENT_UPDATE',        label: 'Edit Documents',          desc: 'Edit document metadata.' },
  { key: 'DOCUMENT_DELETE',        label: 'Delete Documents',        desc: 'Permanently delete documents.' },
  { key: 'DOCUMENT_APPROVE',       label: 'Approve Documents',       desc: 'Approve or reject pending documents.' },
  { key: 'DOCUMENT_SHARE',         label: 'Share Documents',         desc: 'Generate public share links.' },
  { key: 'DOCUMENT_DOWNLOAD',      label: 'Download Documents',      desc: 'Download document files.' },
  { key: 'DOCUMENT_VIEW_ALL',      label: 'View All Documents',      desc: 'Access restricted and confidential documents.' },
  // Users
  { key: 'USER_VIEW',              label: 'View Users',              desc: 'List and view user profiles.' },
  { key: 'USER_CREATE',            label: 'Create Users',            desc: 'Invite or create new accounts.' },
  { key: 'USER_UPDATE',            label: 'Update Users',            desc: 'Edit profiles, roles, and status.' },
  { key: 'USER_DELETE',            label: 'Delete Users',            desc: 'Deactivate or remove accounts.' },
  // Roles
  { key: 'ROLE_VIEW',              label: 'View Roles',              desc: 'View roles and their permissions.' },
  { key: 'ROLE_CREATE',            label: 'Create Roles',            desc: 'Create new roles.' },
  { key: 'ROLE_UPDATE',            label: 'Update Roles',            desc: 'Edit role names and permissions.' },
  { key: 'ROLE_DELETE',            label: 'Delete Roles',            desc: 'Delete roles.' },
  // Permissions
  { key: 'PERMISSION_VIEW',        label: 'View Permissions',        desc: 'View what permissions a user has.' },
  { key: 'PERMISSION_GRANT',       label: 'Grant Permissions',       desc: 'Assign permissions to users.' },
  { key: 'PERMISSION_REVOKE',      label: 'Revoke Permissions',      desc: 'Remove permissions from users.' },
  // Access Requests
  { key: 'ACCESS_REQUEST_VIEW',    label: 'View Access Requests',    desc: 'View pending access requests.' },
  { key: 'ACCESS_REQUEST_CREATE',  label: 'Submit Access Requests',  desc: 'Submit access requests for documents.' },
  { key: 'ACCESS_REQUEST_REVIEW',  label: 'Review Access Requests',  desc: 'Approve or deny access requests.' },
  // Categories
  { key: 'CATEGORY_VIEW',          label: 'View Categories',         desc: 'View document categories.' },
  { key: 'CATEGORY_CREATE',        label: 'Create Categories',       desc: 'Create new categories.' },
  { key: 'CATEGORY_UPDATE',        label: 'Update Categories',       desc: 'Edit existing categories.' },
  { key: 'CATEGORY_DELETE',        label: 'Delete Categories',       desc: 'Delete categories.' },
  // Settings
  { key: 'SETTINGS_VIEW',          label: 'View Settings',           desc: 'View system configuration (read-only).' },
  { key: 'SETTINGS_UPDATE',        label: 'Update Settings',         desc: 'Change system configuration.' },
  // Audit & Reports
  { key: 'AUDIT_LOG_VIEW',         label: 'View Audit Logs',         desc: 'Access system audit logs.' },
  { key: 'REPORT_VIEW',            label: 'View Reports',            desc: 'View analytics and reports.' },
  { key: 'REPORT_EXPORT',          label: 'Export Reports',          desc: 'Export reports to CSV/PDF.' },
];
