-- Adds a read/unread flag to Message so the collector portal's chat icons
-- can show a real, persisted "new message" indicator instead of a
-- session-only one.
ALTER TABLE "Message" ADD COLUMN     "isRead" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Message_receiverId_isRead_idx" ON "Message"("receiverId", "isRead");
