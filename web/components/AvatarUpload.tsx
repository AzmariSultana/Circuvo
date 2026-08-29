"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Avatar, type AvatarSize } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import type { RoleAccent } from "@/components/NavBar";
import { useTranslations } from "next-intl";

const ACCEPTED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"] as const;
const ACCEPTED_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "heic", "heif"];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

export interface AvatarUploadProps {
  name: string;
  currentSrc?: string | null;
  accent?: RoleAccent;
  size?: AvatarSize;
  isUploading?: boolean;
  error?: string | null;
  onFileSelected: (file: File) => void;
  triggerLabel?: string;
  className?: string;
}

function validateFile(file: File, t: ReturnType<typeof useTranslations>): string | null {
  // Many browsers/OSes report an empty or generic mimetype for HEIC photos
  // (iPhone's default format), so fall back to the file extension.
  const isAcceptedMimeType = ACCEPTED_MIME_TYPES.includes(file.type as (typeof ACCEPTED_MIME_TYPES)[number]);
  const extension = file.name.split(".").pop()?.toLowerCase();
  const isAcceptedExtension = !file.type && Boolean(extension && ACCEPTED_EXTENSIONS.includes(extension));
  if (!isAcceptedMimeType && !isAcceptedExtension) {
    return t("errors.invalidType");
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return t("errors.tooLarge");
  }
  return null;
}

export function AvatarUpload({
  name,
  currentSrc,
  accent = "user",
  size = "lg",
  isUploading = false,
  error = null,
  onFileSelected,
  triggerLabel,
  className,
}: AvatarUploadProps) {
  const t = useTranslations("avatarUpload");
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [validationError, setValidationError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const inputId = React.useId();

  React.useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const validationMessage = validateFile(file, t);
    if (validationMessage) {
      setValidationError(validationMessage);
      return;
    }

    setValidationError(null);
    setPreviewUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return URL.createObjectURL(file);
    });
    onFileSelected(file);
  }

  const displayImage = previewUrl ?? currentSrc ?? null;
  const displayError = validationError ?? error;
  const hasImage = Boolean(displayImage);

  return (
    <div className={cn("flex flex-col items-start gap-3", className)}>
      <div className="relative">
        <Avatar src={displayImage} name={name} size={size} accent={accent} />
        {isUploading && (
          <div
            className="absolute inset-0 flex items-center justify-center rounded-full bg-neutral-900/60"
            aria-hidden="true"
          >
            <span className="text-caption text-neutral-0">{t("uploading")}</span>
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept={ACCEPTED_MIME_TYPES.join(",")}
        onChange={handleFileChange}
        disabled={isUploading}
        aria-label={triggerLabel ?? (hasImage ? t("changeProfilePhoto") : t("uploadProfilePhoto"))}
        className="sr-only"
      />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={isUploading}
        onClick={() => fileInputRef.current?.click()}
      >
        {isUploading ? t("uploading") : (triggerLabel ?? (hasImage ? t("changePhoto") : t("uploadPhoto")))}
      </Button>

      <p className="text-caption text-neutral-500">{t("fileHint")}</p>

      {displayError && <ErrorBanner>{displayError}</ErrorBanner>}
    </div>
  );
}
