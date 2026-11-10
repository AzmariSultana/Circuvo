"use client";

import * as React from "react";
import { X, QrCode } from "lucide-react";
import { uploadWastePhotos } from "@/lib/api/wastePhotos";
import { resolveApiError } from "@/lib/apiError";
import { publicEnv } from "@/lib/env";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { MobileUploadModal } from "./MobileUploadModal";
import { useTranslations } from "next-intl";

const MAX_PHOTOS = 4;
const UPLOAD_BASE_URL = publicEnv.NEXT_PUBLIC_API_URL.replace("/api/v1", "");

interface WastePhotoUploadProps {
  value: string[];
  onChange: (urls: string[]) => void;
  onDescriptionChange?: (desc: string) => void;
  disabled?: boolean;
  className?: string;
}

export function WastePhotoUpload({ value, onChange, onDescriptionChange, disabled, className }: WastePhotoUploadProps) {
  const t = useTranslations("wastePhotoUpload");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [isUploading, setIsUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isMobileModalOpen, setIsMobileModalOpen] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  async function handleFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    const remaining = MAX_PHOTOS - value.length;
    if (remaining <= 0) {
      setError(t("uploadLimit", { max: MAX_PHOTOS }));
      return;
    }

    setError(null);
    setIsUploading(true);
    try {
      const { urls } = await uploadWastePhotos(Array.from(files).slice(0, remaining));
      onChange([...value, ...urls]);
    } catch (err) {
      setError(resolveApiError(err, tErrors, tFields, t("uploadError")));
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function handleRemove(url: string) {
    onChange(value.filter((u) => u !== url));
  }

  function handleMobileUploadComplete(urls: string[], description: string | null) {
    const remaining = MAX_PHOTOS - value.length;
    const urlsToAdd = urls.slice(0, remaining);
    onChange([...value, ...urlsToAdd]);
    if (description && onDescriptionChange) {
      onDescriptionChange(description);
    }
  }

  return (
    <div className={className}>

      {value.length > 0 && (
        <div className="mb-4 flex flex-wrap gap-3">
          {value.map((url) => (
            <div key={url} className="relative h-24 w-24 shrink-0">
              <img
                src={url.startsWith('http') ? url : `${UPLOAD_BASE_URL}${url}`}
                alt={t("uploadedPhotoAlt")}
                className="h-24 w-24 rounded-lg object-cover border border-neutral-200"
              />
              <button
                type="button"
                onClick={() => handleRemove(url)}
                disabled={disabled}
                aria-label={t("removePhoto")}
                className="absolute -right-2 -top-2 flex h-12 w-12 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-900 text-white shadow-sm hover:bg-neutral-700">
                  <Icon icon={X} size="sm" />
                </span>
              </button>
            </div>
          ))}
        </div>
      )}

      {value.length < MAX_PHOTOS && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">

          <div>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
              multiple
              className="sr-only"
              disabled={disabled || isUploading || value.length >= MAX_PHOTOS}
              onChange={(e) => void handleFilesSelected(e.target.files)}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={disabled || isUploading || value.length >= MAX_PHOTOS}
              className={cn(
                "flex w-full min-h-[104px] h-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-300 bg-neutral-50 p-4 sm:p-6 text-center transition-colors",
                "hover:bg-neutral-100 hover:border-primary-500 disabled:cursor-not-allowed disabled:opacity-60",
              )}
            >
              <svg className="w-6 h-6 sm:w-8 sm:h-8 text-neutral-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="text-body-sm sm:text-body font-medium text-neutral-700">
                {t("browse")}
              </p>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileModalOpen(true)}
            disabled={disabled || isUploading}
            className={cn(
              "hidden sm:flex w-full min-h-[104px] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-300 bg-neutral-50 p-4 sm:p-6 text-center transition-colors",
              "hover:bg-neutral-100 hover:border-primary-500 disabled:cursor-not-allowed disabled:opacity-60",
            )}
          >
            <Icon icon={QrCode} className="text-neutral-600" size="lg" />
            <p className="text-body-sm sm:text-body font-medium text-neutral-700">
              {t("uploadViaPhone")}
            </p>
          </button>
        </div>
      )}

      {error && <p className="mt-2 text-body-sm font-medium text-error-700">{error}</p>}
      
      <MobileUploadModal 
        isOpen={isMobileModalOpen} 
        onClose={() => setIsMobileModalOpen(false)} 
        onComplete={handleMobileUploadComplete} 
      />
    </div>
  );
}
