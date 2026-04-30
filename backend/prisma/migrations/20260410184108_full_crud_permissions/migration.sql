-- Clean up any old permission values that no longer exist in the new enum
DELETE FROM "UserPermission" WHERE "permission" IN ('DOCUMENT_UPLOAD','ROLE_MANAGE','CATEGORY_MANAGE','SETTINGS_MANAGE');
DELETE FROM "RolePermission" WHERE "permission" IN ('DOCUMENT_UPLOAD','ROLE_MANAGE','CATEGORY_MANAGE','SETTINGS_MANAGE');

-- AlterEnum: replace with full CRUD permission set
BEGIN;
CREATE TYPE "Permission_new" AS ENUM (
  'DOCUMENT_VIEW', 'DOCUMENT_CREATE', 'DOCUMENT_UPDATE', 'DOCUMENT_DELETE',
  'DOCUMENT_APPROVE', 'DOCUMENT_SHARE', 'DOCUMENT_DOWNLOAD', 'DOCUMENT_VIEW_ALL',
  'USER_VIEW', 'USER_CREATE', 'USER_UPDATE', 'USER_DELETE',
  'ROLE_VIEW', 'ROLE_CREATE', 'ROLE_UPDATE', 'ROLE_DELETE',
  'PERMISSION_VIEW', 'PERMISSION_GRANT', 'PERMISSION_REVOKE',
  'ACCESS_REQUEST_VIEW', 'ACCESS_REQUEST_CREATE', 'ACCESS_REQUEST_REVIEW',
  'CATEGORY_VIEW', 'CATEGORY_CREATE', 'CATEGORY_UPDATE', 'CATEGORY_DELETE',
  'SETTINGS_VIEW', 'SETTINGS_UPDATE',
  'AUDIT_LOG_VIEW', 'REPORT_VIEW', 'REPORT_EXPORT'
);
ALTER TABLE "UserPermission" ALTER COLUMN "permission" TYPE "Permission_new" USING ("permission"::text::"Permission_new");
ALTER TABLE "RolePermission" ALTER COLUMN "permission" TYPE "Permission_new" USING ("permission"::text::"Permission_new");
ALTER TYPE "Permission" RENAME TO "Permission_old";
ALTER TYPE "Permission_new" RENAME TO "Permission";
DROP TYPE "public"."Permission_old";
COMMIT;
