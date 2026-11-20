-- Keep the template each notification was built from, so the app can show it in the viewer's
-- current language (Bangla or English) instead of the language it happened to be sent in.
ALTER TABLE "Notification" ADD COLUMN "template" JSONB;
