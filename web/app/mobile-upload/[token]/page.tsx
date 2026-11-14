"use client";

import * as React from "react";
import Image from "next/image";
import { useParams } from "next/navigation";
import { Loader2, X, CheckCircle, Image as ImageIcon } from "lucide-react";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { publicEnv } from "@/lib/env";
import { resolveApiError } from "@/lib/apiError";
import { useTranslations } from "next-intl";

const MAX_PHOTOS = 4;

export default function MobileUploadPage() {
  const t = useTranslations("mobileUpload");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const params = useParams();
  const token = params.token as string;
  
  const [isValidating, setIsValidating] = React.useState(true);
  const [sessionError, setSessionError] = React.useState<string | null>(null);
  
  const [photos, setPhotos] = React.useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = React.useState<string[]>([]);
  const [failedPreviews, setFailedPreviews] = React.useState<Set<number>>(new Set());
  const [description, setDescription] = React.useState("");
  
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);
  
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const previewUrlsRef = React.useRef<string[]>([]);

  React.useEffect(() => {
    previewUrlsRef.current = previewUrls;
  }, [previewUrls]);

  // Cleanup object URLs on unmount to avoid memory leaks
  React.useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  React.useEffect(() => {
    if (!token) return;
    let cancelled = false;

    async function validateSession() {
      try {
        const res = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/mobile-uploads/session/${token}`);
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          if (!cancelled) {
            setSessionError(resolveApiError(body, tErrors, tFields, t("invalidSession")));
          }
          return;
        }
        const data = await res.json();
        if (data?.data?.status !== "PENDING" && !cancelled) {
          setSessionError(t("sessionInactive"));
        }
      } catch {
        if (!cancelled) {
          setSessionError(t("invalidSession"));
        }
      } finally {
        if (!cancelled) {
          setIsValidating(false);
        }
      }
    }

    void validateSession();
    return () => {
      cancelled = true;
    };
  }, [token, t, tErrors, tFields]);

  function handleFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      setUploadError(t("maxPhotosError", { max: MAX_PHOTOS }));
      return;
    }

    setUploadError(null);
    const added = Array.from(files).slice(0, remaining);
    setPhotos((prev) => [...prev, ...added]);
    const newUrls = added.map((f) => URL.createObjectURL(f));
    setPreviewUrls((prev) => [...prev, ...newUrls]);
    // Reset input so the same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleRemovePhoto(index: number) {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
    setFailedPreviews((prev) => {
      const next = new Set<number>();
      prev.forEach((i) => {
        if (i < index) next.add(i);
        else if (i > index) next.add(i - 1);
      });
      return next;
    });
  }

  async function handleSubmit() {
    if (photos.length === 0) {
      setUploadError(t("addOnePhoto"));
      return;
    }
    
    setIsSubmitting(true);
    setUploadError(null);
    
    try {
      const formData = new FormData();
      photos.forEach((photo) => formData.append("photos", photo));
      if (description.trim()) {
        formData.append("description", description.trim());
      }

      const res = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/mobile-uploads/session/${token}/submit`, {
        method: "POST",
        body: formData,
      });
      
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setUploadError(resolveApiError(body, tErrors, tFields, t("submitFailed")));
        setIsSubmitting(false);
        return;
      }
      
      setIsSuccess(true);
    } catch {
      setUploadError(t("genericError"));
      setIsSubmitting(false);
    }
  }

  if (isValidating) {
    return (
      <PageContainer className="flex min-h-[60vh] flex-col items-center justify-center p-4">
        <Icon icon={Loader2} className="w-10 h-10 text-primary-700 animate-spin mb-4" />
        <p className="text-neutral-600 font-medium">{t("verifyingLink")}</p>
      </PageContainer>
    );
  }

  if (sessionError) {
    return (
      <PageContainer className="flex min-h-[60vh] flex-col items-center justify-center p-4">
        <div className="bg-error-50 text-error-700 p-6 rounded-2xl w-full max-w-md text-center border border-error-500/30 shadow-sm">
          <p className="text-xl font-bold mb-2">{t("linkExpiredTitle")}</p>
          <p className="text-sm mb-6">{sessionError}</p>
          <p className="text-sm">{t("linkExpiredHint")}</p>
        </div>
      </PageContainer>
    );
  }

  if (isSuccess) {
    return (
      <PageContainer className="flex min-h-[60vh] flex-col items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl w-full max-w-md text-center shadow-sm border border-neutral-100">
          <div className="mx-auto w-20 h-20 bg-success-50 text-success-700 rounded-full flex items-center justify-center mb-6 shadow-sm">
            <CheckCircle className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold font-heading text-neutral-900 mb-2">{t("uploadCompleteTitle")}</h2>
          <p className="text-neutral-600 mb-6">
            {t("uploadCompleteDescription")}
          </p>
          <p className="text-sm font-medium text-neutral-900">
            {t("uploadCompleteHint")}
          </p>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="py-8 px-4 max-w-md mx-auto">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold font-heading text-neutral-900 mb-2">{t("uploadPhotosTitle")}</h1>
        <p className="text-body-sm text-neutral-600">
          {t("uploadPhotosSubtitle")}
        </p>
      </div>

      <Card className="p-5 md:p-6 bg-white rounded-3xl shadow-sm border border-neutral-100">
        {/* Gallery picker: supports multiple files */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => void handleFilesSelected(e.target.files)}
        />

        {photos.length > 0 && (
          <div className="mb-6 grid grid-cols-2 gap-3">
            {photos.map((file, i) => (
              <div key={i} className="relative aspect-square group overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100">
                {failedPreviews.has(i) ? (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-3 text-center">
                    <Icon icon={ImageIcon} className="w-8 h-8 text-neutral-500" />
                    <p className="text-[14px] font-medium text-neutral-600 line-clamp-2">{file.name}</p>
                    <p className="text-[14px] text-neutral-600">{t("previewUnavailable")}</p>
                  </div>
                ) : (
                  <Image
                    src={previewUrls[i]}
                    alt={t("photoAlt", { index: i + 1 })}
                    fill
                    unoptimized
                    sizes="50vw"
                    className="object-cover"
                    onError={() => setFailedPreviews((prev) => new Set(prev).add(i))}
                  />
                )}
                <button
                  type="button"
                  onClick={() => handleRemovePhoto(i)}
                  disabled={isSubmitting}
                  aria-label={t("removePhotoAria")}
                  className="absolute top-2 right-2 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-900/80 text-white shadow hover:bg-neutral-900 transition-colors"
                >
                  <Icon icon={X} className="w-5 h-5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {photos.length < MAX_PHOTOS && (
          <div className="flex flex-col gap-3">
            <div className="relative w-full">
              <button
                type="button"
                disabled={isSubmitting}
                className={`w-full flex flex-col items-center justify-center gap-2 p-6 text-center border-2 border-dashed rounded-2xl transition-all pointer-events-none ${
                  isSubmitting
                    ? "bg-neutral-50 border-neutral-200 opacity-70"
                    : "border-primary-200 bg-primary-50/40 hover:bg-primary-50 active:bg-primary-100"
                }`}
              >
                <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-white text-primary-700 shadow-sm">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-lg text-neutral-900">{t("uploadPhotosTitle")}</p>
                  <p className="mt-1 text-sm text-neutral-600">{t("photosLeft", { count: MAX_PHOTOS - photos.length })}</p>
                </div>
              </button>
              <input
                type="file"
                accept="image/*"
                multiple
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                disabled={isSubmitting || photos.length >= MAX_PHOTOS}
                onChange={(e) => void handleFilesSelected(e.target.files)}
              />
            </div>
          </div>
        )}

        {uploadError && (
          <div className="mt-4 flex flex-col gap-3">
            <ErrorBanner>{uploadError}</ErrorBanner>
            <button
              type="button"
              onClick={() => {
                setUploadError(null);
                setIsSubmitting(false);
              }}
              className="min-h-[48px] px-4 text-[14px] font-semibold text-primary-700 hover:underline self-center"
            >
              {t("tryAgain")}
            </button>
          </div>
        )}

        <div className="mt-6 pt-6 border-t border-neutral-100">
          <label className="text-sm font-semibold text-neutral-900 mb-2 block">
            {t("descriptionLabel")}
          </label>
          <textarea
            className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-900 focus:bg-white focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 transition-colors"
            rows={3}
            placeholder={t("descriptionPlaceholder")}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={isSubmitting}
            maxLength={1000}
          />
        </div>

        <div className="mt-6">
          <Button
            className="w-full rounded-full h-14 text-lg font-bold shadow-md"
            onClick={handleSubmit}
            disabled={isSubmitting || photos.length === 0}
          >
            {isSubmitting ? (
              <span className="flex items-center gap-2">
                <Icon icon={Loader2} className="w-5 h-5 animate-spin" />
                {t("sending")}
              </span>
            ) : (
              t("sendToComputer")
            )}
          </Button>
        </div>
      </Card>
    </PageContainer>
  );
}
