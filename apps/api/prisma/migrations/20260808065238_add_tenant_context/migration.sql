-- AlterTable
ALTER TABLE "refresh_tokens" ADD COLUMN     "tenantId" TEXT;

-- CreateIndex
CREATE INDEX "refresh_tokens_tenantId_idx" ON "refresh_tokens"("tenantId");
