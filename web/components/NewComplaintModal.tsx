"use client";

import * as React from "react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { ErrorBanner } from "./ErrorBanner";
import { createComplaint } from "@/lib/api/complaints";
import { resolveApiError } from "@/lib/apiError";
import { useTranslations } from "next-intl";

interface NewComplaintModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  limitedOptions?: boolean;
}

export function NewComplaintModal({ isOpen, onClose, onSuccess, limitedOptions }: NewComplaintModalProps) {
  const t = useTranslations("complaints.newModal");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [requestId, setRequestId] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [againstUserId, setAgainstUserId] = React.useState("");
  const [photos, setPhotos] = React.useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestId.trim()) {
      setError(t("errors.requestIdRequired"));
      return;
    }
    if (description.trim().length < 10) {
      setError(t("errors.descriptionTooShort"));
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("requestId", requestId.trim());
      formData.append("description", description.trim());
      if (againstUserId.trim() && !limitedOptions) {
        formData.append("againstUserId", againstUserId.trim());
      }
      photos.forEach(photo => {
        formData.append("photos", photo);
      });

      await createComplaint(formData);
      onSuccess();
      onClose();
      // Reset form
      setRequestId("");
      setDescription("");
      setAgainstUserId("");
      setPhotos([]);
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, t("errors.submitFailed")));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t("title")}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-4">
        {error && <ErrorBanner title={t("errorTitle")}>{error}</ErrorBanner>}

        <div>
          <label htmlFor="requestId" className="block text-body-sm font-medium text-neutral-700 mb-1">
            {t("fields.requestId")} <span className="text-error-700">*</span>
          </label>
          <input
            id="requestId"
            type="text"
            className="w-full min-h-[48px] rounded-xl border border-neutral-300 px-3 py-2.5 shadow-sm focus:border-primary-500 focus:ring-primary-500 text-body"
            value={requestId}
            onChange={(e) => setRequestId(e.target.value)}
            placeholder={t("fields.requestIdPlaceholder")}
            disabled={isSubmitting}
            required
          />
          <p className="text-sm text-neutral-600 mt-1">
            {t("fields.requestIdHelper")}
          </p>
        </div>

        {!limitedOptions && (
          <div>
            <label htmlFor="againstUserId" className="block text-body-sm font-medium text-neutral-700 mb-1">
              {t("fields.againstUserId")} <span className="text-neutral-600 font-normal">{t("fields.optional")}</span>
            </label>
            <input
              id="againstUserId"
              type="text"
              className="w-full min-h-[48px] rounded-xl border border-neutral-300 px-3 py-2.5 shadow-sm focus:border-primary-500 focus:ring-primary-500 text-body"
              value={againstUserId}
              onChange={(e) => setAgainstUserId(e.target.value)}
              placeholder={t("fields.againstUserIdPlaceholder")}
              disabled={isSubmitting}
            />
          </div>
        )}

        <div>
          <label htmlFor="description" className="block text-body-sm font-medium text-neutral-700 mb-1">
            {t("fields.description")} <span className="text-error-700">*</span>
          </label>
          <textarea
            id="description"
            rows={4}
            className="w-full rounded-xl border-neutral-300 shadow-sm focus:border-primary-500 focus:ring-primary-500 text-body"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("fields.descriptionPlaceholder")}
            disabled={isSubmitting}
            required
            minLength={10}
            maxLength={1000}
          />
        </div>

        <div>
          <label htmlFor="photos" className="block text-body-sm font-medium text-neutral-700 mb-1">
            {t("fields.attachments")}
          </label>
          <input
            id="photos"
            type="file"
            accept="image/jpeg, image/png, image/webp, image/heic, image/heif"
            multiple
            className="w-full text-body-sm"
            disabled={isSubmitting}
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              if (files.length > 2) {
                setError(t("errors.tooManyPhotos"));
                e.target.value = "";
                return;
              }
              const oversized = files.find(f => f.size > 2 * 1024 * 1024);
              if (oversized) {
                setError(t("errors.photoTooLarge"));
                e.target.value = "";
                return;
              }
              setError(null);
              setPhotos(files);
            }}
          />
          <p className="text-sm text-neutral-600 mt-1">
            {t("fields.attachmentsHelper")}
          </p>
        </div>

        <div className="flex justify-end gap-3 mt-4">
          <Button variant="secondary" type="button" onClick={onClose} disabled={isSubmitting}>
            {t("cancel")}
          </Button>
          <Button variant="primary" type="submit" disabled={isSubmitting || !requestId.trim() || description.trim().length < 10}>
            {isSubmitting ? t("submitting") : t("submit")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
