-- Prevent duplicate pending access requests per (document, user).
-- Note: Prisma can't model partial unique indexes, so this lives in SQL.
CREATE UNIQUE INDEX "access_requests_document_id_user_id_pending_unique"
ON "AccessRequest" ("documentId", "userId")
WHERE "status" = 'PENDING';