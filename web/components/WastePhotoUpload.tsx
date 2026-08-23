"use client";

import * as React from "react";
import { Camera, Loader2, X, QrCode } from "lucide-react";
import { uploadWastePhotos } from "@/lib/api/wastePhotos";
import { publicEnv } from "@/lib/env";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { MobileUploadModal } from "./MobileUploadModal";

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
  const [isUploading, setIsUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isMobileModalOpen, setIsMobileModalOpen] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const cameraInputRef = React.useRef<HTMLInputElement>(null);

  async function handleFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    const remaining = MAX_PHOTOS - value.length;
    if (remaining <= 0) {
      setError(`You can attach at most ${MAX_PHOTOS} photos.`);
      return;
    }

    setError(null);
    setIsUploading(true);
    try {
      const { urls } = await uploadWastePhotos(Array.from(files).slice(0, remaining));
      onChange([...value, ...urls]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't upload that photo. Try again.");
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = "";
      if (cameraInputRef.current) cameraInputRef.current.value = "";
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
            <div key={url} className="relative h-20 w-20 shrink-0">
              <img
                src={url.startsWith('http') ? url : `${UPLOAD_BASE_URL}${url}`}
                alt="Uploaded waste photo"
                className="h-20 w-20 rounded-lg object-cover border border-neutral-200"
              />
              <button
                type="button"
                onClick={() => handleRemove(url)}
                disabled={disabled}
                aria-label="Remove photo"
                className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-neutral-900 text-white shadow-sm hover:bg-neutral-700"
              >
                <Icon icon={X} size="sm" />
              </button>
            </div>
          ))}
        </div>
      )}

      {value.length < MAX_PHOTOS && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="relative">
            <button
              type="button"
              disabled={disabled || isUploading}
              className={cn(
                "flex w-full h-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-200 bg-neutral-50/50 p-4 sm:p-6 text-center transition-colors pointer-events-none",
                "hover:bg-neutral-50 hover:border-primary-300 disabled:opacity-60",
              )}
            >
              {isUploading ? (
                <Icon icon={Loader2} className="animate-spin text-neutral-400" size="lg" />
              ) : (
                <Icon icon={Camera} className="text-neutral-400" size="lg" />
              )}
              <p className="text-body-sm sm:text-body font-medium text-neutral-700">
                {isUploading ? "Uploading…" : "Take Photo"}
              </p>
            </button>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              disabled={disabled || isUploading || value.length >= MAX_PHOTOS}
              onChange={(e) => void handleFilesSelected(e.target.files)}
            />
          </div>

          <div className="relative">
            <button
              type="button"
              disabled={disabled || isUploading}
              className={cn(
                "flex w-full h-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-200 bg-neutral-50/50 p-4 sm:p-6 text-center transition-colors pointer-events-none",
                "hover:bg-neutral-50 hover:border-primary-300 disabled:opacity-60",
              )}
            >
              <svg className="w-6 h-6 sm:w-8 sm:h-8 text-neutral-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="text-body-sm sm:text-body font-medium text-neutral-700">
                Browse
              </p>
            </button>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              disabled={disabled || isUploading || value.length >= MAX_PHOTOS}
              onChange={(e) => void handleFilesSelected(e.target.files)}
            />
          </div>

          <button
            type="button"
            onClick={() => setIsMobileModalOpen(true)}
            disabled={disabled || isUploading}
            className={cn(
              "hidden sm:flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-neutral-200 bg-neutral-50/50 p-4 sm:p-6 text-center transition-colors",
              "hover:bg-neutral-50 hover:border-primary-300 disabled:cursor-not-allowed disabled:opacity-60",
            )}
          >
            <Icon icon={QrCode} className="text-neutral-400" size="lg" />
            <p className="text-body-sm sm:text-body font-medium text-neutral-700">
              Upload via Phone
            </p>
          </button>
        </div>
      )}

      {error && <p className="mt-2 text-body-sm text-red-600">{error}</p>}
      
      <MobileUploadModal 
        isOpen={isMobileModalOpen} 
        onClose={() => setIsMobileModalOpen(false)} 
        onComplete={handleMobileUploadComplete} 
      />
    </div>
  );
}
