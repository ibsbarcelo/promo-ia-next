ALTER TABLE "WhatsAppConnection"
  ADD COLUMN IF NOT EXISTS "groupSyncRequestedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "groupSyncCompletedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "groupSyncError" TEXT;
