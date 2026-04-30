-- Remove any existing USER_MANAGE assignments before dropping the value
DELETE FROM "UserPermission" WHERE "permission" = 'USER_MANAGE';
DELETE FROM "RolePermission" WHERE "permission" = 'USER_MANAGE';

-- AlterEnum: replace old enum with new granular set
BEGIN;
CREATE TYPE "Permission_new" AS ENUM (
  'DOCUMENT_UPLOAD',
  'DOCUMENT_APPROVE',
  'DOCUMENT_DELETE',
  'DOCUMENT_SHARE',
  'DOCUMENT_VIEW_ALL',
  'USER_VIEW',
  'USER_CREATE',
  'USER_UPDATE',
  'USER_DELETE',
  'ROLE_MANAGE',
  'PERMISSION_GRANT',
  'ACCESS_REQUEST_REVIEW',
  'CATEGORY_MANAGE',
  'SETTINGS_MANAGE',
  'AUDIT_LOG_VIEW',
  'REPORT_VIEW'
);
ALTER TABLE "UserPermission" ALTER COLUMN "permission" TYPE "Permission_new" USING ("permission"::text::"Permission_new");
ALTER TABLE "RolePermission" ALTER COLUMN "permission" TYPE "Permission_new" USING ("permission"::text::"Permission_new");
ALTER TYPE "Permission" RENAME TO "Permission_old";
ALTER TYPE "Permission_new" RENAME TO "Permission";
DROP TYPE "public"."Permission_old";
COMMIT;
