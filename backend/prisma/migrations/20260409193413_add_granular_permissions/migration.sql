-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'APPROVER', 'UPLOADER', 'USER');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "DocumentPermission" AS ENUM ('VIEW', 'DOWNLOAD', 'EDIT', 'DELETE', 'SHARE', 'MANAGE');

-- AlterTable
ALTER TABLE "AccessGrant" ADD COLUMN     "expiresAt" TIMESTAMP(3),
ADD COLUMN     "permissions" "DocumentPermission"[];

-- AlterTable
ALTER TABLE "AccessRequest" ADD COLUMN     "requestedPermissions" "DocumentPermission"[];

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatar" TEXT,
ADD COLUMN     "name" TEXT,
ADD COLUMN     "role" "UserRole" NOT NULL DEFAULT 'USER',
ADD COLUMN     "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE';
