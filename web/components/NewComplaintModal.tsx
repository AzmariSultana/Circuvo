"use client";

import * as React from "react";
import { ImagePlus, X } from "lucide-react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { ErrorBanner } from "./ErrorBanner";
import { createComplaint } from "@/lib/api/complaints";
import { listAssignedPickups, listCollectorHistory, listPickups, type PickupRequestSummary } from "@/lib/api/pickups";
import { resolveApiError } from "@/lib/apiError";
import { useItemLabel } from "@/lib/materials";
import { orderNumber } from "@/lib/orderNumber";
import { useLocale, useTranslations } from "next-intl";

interface NewComplaintModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  limitedOptions?: boolean;
  /** Whose pickups to offer: a household's own requests, or a collector's assigned and past jobs. */
  role?: "user" | "collector";
}

const MAX_PHOTOS = 2;
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

const fieldClass =
  "w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-body-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#147D64] focus:outline-none focus:ring-2 focus:ring-[#147D64]/15 disabled:bg-neutral-50";

export function NewComplaintModal({ isOpen, onClose, onSuccess, limitedOptions, role = "user" }: NewComplaintModalProps) {
  const t = useTranslations("complaints.newModal");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const tSell = useTranslations("sell");
  const itemLabel = useItemLabel((c) => tSell(`items.${c}`));
  const locale = useLocale();
  const dateFmt = React.useMemo(
    () => new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" }),
    [locale],
  );

  const [requestId, setRequestId] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [againstUserId, setAgainstUserId] = React.useState("");
  const [photos, setPhotos] = React.useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [pickups, setPickups] = React.useState<PickupRequestSummary[] | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // The person's own recent pickups, newest first, to choose from (instead of typing an ID).
  React.useEffect(() => {
    if (!isOpen || pickups !== null) return;
    let active = true;
    const load =
      role === "collector"
        ? Promise.allSettled([listAssignedPickups({ limit: 20 }), listCollectorHistory({ limit: 20 })]).then((rs) =>
            rs.flatMap((r) => (r.status === "fulfilled" ? r.value.items : [])),
          )
        : listPickups({ limit: 30 }).then((r) => r.items);
    load
      .then((items) => {
        if (!active) return;
        const seen = new Set<string>();
        const unique = items.filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true)));
        unique.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        setPickups(unique);
      })
      .catch(() => active && setPickups([]));
    return () => {
      active = false;
    };
  }, [isOpen, pickups, role]);

  const pickupLabel = (p: PickupRequestSummary) =>
    `${orderNumber(p.id)} · ${dateFmt.format(new Date(p.pickupDate ?? p.updatedAt))} · ${p.items.map((i) => itemLabel(i)).join(", ")}`;

  const reset = () => {
    setRequestId("");
    setDescription("");
    setAgainstUserId("");
    setPhotos([]);
    setError(null);
  };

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
      photos.forEach((photo) => formData.append("photos", photo));

      await createComplaint(formData);
      onSuccess();
      onClose();
      reset();
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, t("errors.submitFailed")));
    } finally {
      setIsSubmitting(false);
    }
  };

  const addPhotos = (files: File[]) => {
    const next = [...photos, ...files];
    if (next.length > MAX_PHOTOS) {
      setError(t("errors.tooManyPhotos"));
      return;
    }
    if (files.some((f) => f.size > MAX_PHOTO_BYTES)) {
      setError(t("errors.photoTooLarge"));
      return;
    }
    setError(null);
    setPhotos(next);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t("title")}>
      {/* noValidate: our own messages (in the page's language) instead of the browser's English bubbles */}
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
        {error && <ErrorBanner title={t("errorTitle")}>{error}</ErrorBanner>}

        <div>
          <label htmlFor="complaint-pickup" className="mb-1.5 block text-body-sm font-semibold text-neutral-800">
            {t("fields.requestId")}
          </label>
          {pickups === null ? (
            <div className="h-11 w-full animate-pulse rounded-xl bg-neutral-100" />
          ) : pickups.length === 0 ? (
            <p className="rounded-xl bg-neutral-50 px-3.5 py-3 text-body-sm text-neutral-600">{t("fields.noPickups")}</p>
          ) : (
            <select
              id="complaint-pickup"
              value={requestId}
              onChange={(e) => setRequestId(e.target.value)}
              disabled={isSubmitting}
              className={`${fieldClass} min-h-[44px]`}
            >
              <option value="">{t("fields.requestIdPlaceholder")}</option>
              {pickups.map((p) => (
                <option key={p.id} value={p.id}>
                  {pickupLabel(p)}
                </option>
              ))}
            </select>
          )}
          <p className="mt-1 text-caption text-neutral-500">{t("fields.requestIdHelper")}</p>
        </div>

        {!limitedOptions && (
          <div>
            <label htmlFor="againstUserId" className="mb-1.5 block text-body-sm font-semibold text-neutral-800">
              {t("fields.againstUserId")} <span className="font-normal text-neutral-500">{t("fields.optional")}</span>
            </label>
            <input
              id="againstUserId"
              type="text"
              className={`${fieldClass} min-h-[44px]`}
              value={againstUserId}
              onChange={(e) => setAgainstUserId(e.target.value)}
              placeholder={t("fields.againstUserIdPlaceholder")}
              disabled={isSubmitting}
            />
          </div>
        )}

        <div>
          <label htmlFor="complaint-description" className="mb-1.5 block text-body-sm font-semibold text-neutral-800">
            {t("fields.description")}
          </label>
          <textarea
            id="complaint-description"
            rows={4}
            className={`${fieldClass} resize-y py-3`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("fields.descriptionPlaceholder")}
            disabled={isSubmitting}
            maxLength={1000}
          />
        </div>

        <div>
          <p className="mb-1.5 text-body-sm font-semibold text-neutral-800">{t("fields.attachments")}</p>
          <input
            ref={fileInputRef}
            id="complaint-photos"
            type="file"
            accept="image/jpeg, image/png, image/webp, image/heic, image/heif"
            multiple
            className="sr-only"
            disabled={isSubmitting}
            onChange={(e) => {
              addPhotos(Array.from(e.target.files || []));
              e.target.value = "";
            }}
          />
          <div className="flex flex-wrap items-center gap-2">
            {photos.map((f, i) => (
              <span key={`${f.name}-${i}`} className="inline-flex max-w-[220px] items-center gap-1.5 rounded-full bg-[#F4FBF7] py-1 pl-3 pr-1 text-caption text-neutral-700">
                <span className="truncate">{f.name}</span>
                <button
                  type="button"
                  aria-label={t("fields.removePhoto")}
                  onClick={() => setPhotos((prev) => prev.filter((_, j) => j !== i))}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-500 hover:bg-white hover:text-neutral-800"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </span>
            ))}
            {photos.length < MAX_PHOTOS && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSubmitting}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-dashed border-neutral-300 bg-white px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:border-[#147D64] disabled:opacity-60"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                <span>{t("fields.addPhotos")}</span>
              </button>
            )}
          </div>
          <p className="mt-1 text-caption text-neutral-500">{t("fields.attachmentsHelper")}</p>
        </div>

        <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4">
          <Button variant="secondary" type="button" onClick={onClose} disabled={isSubmitting} className="rounded-full">
            {t("cancel")}
          </Button>
          <Button
            variant="primary"
            type="submit"
            disabled={isSubmitting || !requestId.trim() || description.trim().length < 10}
            className="rounded-full"
          >
            {isSubmitting ? t("submitting") : t("submit")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
