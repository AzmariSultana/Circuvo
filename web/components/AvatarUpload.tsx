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
  layout?: "stacked" | "horizontal";
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  className?: string;
  comfortable?: boolean;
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
  layout = "stacked",
  title,
  subtitle,
  className,
  comfortable = false,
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

  const avatarNode = (
    <div className="relative shrink-0">
      <Avatar src={displayImage} name={name} size={size} accent={accent} />
      {isUploading && (
        <div
          className="absolute inset-0 flex items-center justify-center rounded-full bg-neutral-900/60"
          aria-hidden="true"
        >
          <span className={cn(comfortable ? "text-[16px]" : "text-[14px]", "text-neutral-0")}>{t("uploading")}</span>
        </div>
      )}
    </div>
  );

  const inputNode = (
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
  );

  const actionButton = comfortable ? (
    <button
      type="button"
      disabled={isUploading}
      onClick={() => fileInputRef.current?.click()}
      className="min-h-[48px] shrink-0 rounded-xl border border-neutral-300 bg-white px-4 text-[15px] font-semibold text-neutral-900 hover:bg-neutral-50 disabled:opacity-50 transition-colors"
    >
      {isUploading ? t("uploading") : (triggerLabel ?? (hasImage ? t("changePhoto") : t("uploadPhoto")))}
    </button>
  ) : (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      className="min-h-[48px] px-4 text-[14px] shrink-0"
      disabled={isUploading}
      onClick={() => fileInputRef.current?.click()}
    >
      {isUploading ? t("uploading") : (triggerLabel ?? (hasImage ? t("changePhoto") : t("uploadPhoto")))}
    </Button>
  );

  if (layout === "horizontal") {
    return (
      <div className={cn("flex flex-col gap-3", className)}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {avatarNode}
          {inputNode}
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {title}
            {subtitle}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {actionButton}
              <span className="text-[13px] text-neutral-500">{t("fileHint")}</span>
            </div>
          </div>
        </div>
        {displayError && <ErrorBanner>{displayError}</ErrorBanner>}
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col items-start gap-3", className)}>
      {avatarNode}
      {inputNode}
      {actionButton}

      <p className={cn(comfortable ? "text-[16px] text-neutral-600" : "text-[14px] text-neutral-600")}>{t("fileHint")}</p>

      {displayError && <ErrorBanner>{displayError}</ErrorBanner>}
    </div>
  );
}
