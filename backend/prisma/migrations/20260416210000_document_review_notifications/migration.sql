-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'DOCUMENT_APPROVED';
ALTER TYPE "NotificationType" ADD VALUE 'DOCUMENT_REJECTED';

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN "relatedDocumentId" TEXT;

CREATE INDEX "Notification_relatedDocumentId_idx" ON "Notification"("relatedDocumentId");
