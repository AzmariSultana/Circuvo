"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { Camera, Loader2, X, CheckCircle } from "lucide-react";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { publicEnv } from "@/lib/env";

const MAX_PHOTOS = 4;

export default function MobileUploadPage() {
  const params = useParams();
  const token = params.token as string;
  
  const [isValidating, setIsValidating] = React.useState(true);
  const [sessionError, setSessionError] = React.useState<string | null>(null);
  
  const [photos, setPhotos] = React.useState<File[]>([]);
  const [previewUrls, setPreviewUrls] = React.useState<string[]>([]);
  const [description, setDescription] = React.useState("");
  
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);
  
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const cameraInputRef = React.useRef<HTMLInputElement>(null);

  // Cleanup object URLs on unmount to avoid memory leaks
  React.useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (!token) return;
    
    fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/mobile-uploads/session/${token}`)
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.message || "Invalid session");
        }
        const data = await res.json();
        if (data.data.status !== "PENDING") {
          throw new Error("This session is no longer active.");
        }
      })
      .catch((err) => {
        setSessionError(err.message);
      })
      .finally(() => {
        setIsValidating(false);
      });
  }, [token]);

  function handleFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    const remaining = MAX_PHOTOS - photos.length;
    if (remaining <= 0) {
      setUploadError(`You can attach at most ${MAX_PHOTOS} photos.`);
      return;
    }

    setUploadError(null);
    const added = Array.from(files).slice(0, remaining);
    setPhotos((prev) => [...prev, ...added]);
    const newUrls = added.map((f) => URL.createObjectURL(f));
    setPreviewUrls((prev) => [...prev, ...newUrls]);
    // Reset inputs so the same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  }

  function handleRemovePhoto(index: number) {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
    setPreviewUrls((prev) => {
      URL.revokeObjectURL(prev[index]);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function handleSubmit() {
    if (photos.length === 0) {
      setUploadError("Please add at least one photo.");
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
        const err = await res.json();
        throw new Error(err.message || "Failed to submit photos");
      }
      
      setIsSuccess(true);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setIsSubmitting(false);
    }
  }

  if (isValidating) {
    return (
      <PageContainer className="flex min-h-[60vh] flex-col items-center justify-center p-4">
        <Icon icon={Loader2} className="w-10 h-10 text-emerald-500 animate-spin mb-4" />
        <p className="text-neutral-500 font-medium">Verifying secure link...</p>
      </PageContainer>
    );
  }

  if (sessionError) {
    return (
      <PageContainer className="flex min-h-[60vh] flex-col items-center justify-center p-4">
        <div className="bg-red-50 text-red-700 p-6 rounded-2xl w-full max-w-md text-center border border-red-100 shadow-sm">
          <p className="text-xl font-bold mb-2">Link Expired or Invalid</p>
          <p className="text-sm mb-6">{sessionError}</p>
          <p className="text-sm">Please generate a new QR code or link on your computer and try again.</p>
        </div>
      </PageContainer>
    );
  }

  if (isSuccess) {
    return (
      <PageContainer className="flex min-h-[60vh] flex-col items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl w-full max-w-md text-center shadow-sm border border-neutral-100">
          <div className="mx-auto w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-6 shadow-sm">
            <CheckCircle className="w-10 h-10" />
          </div>
          <h2 className="text-2xl font-bold font-heading text-neutral-900 mb-2">Upload Complete!</h2>
          <p className="text-neutral-500 mb-6">
            Your photos have been successfully sent to your computer session.
          </p>
          <p className="text-sm font-medium text-neutral-900">
            You can now close this tab on your phone and continue on your computer.
          </p>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="py-8 px-4 max-w-md mx-auto">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold font-heading text-neutral-900 mb-2">Upload Photos</h1>
        <p className="text-body-sm text-neutral-500">
          Take photos of your waste items right now and send them straight to your computer.
        </p>
      </div>

      <Card className="p-5 md:p-6 bg-white rounded-3xl shadow-sm border border-neutral-100">
        {/* Gallery picker — supports multiple files */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          multiple
          className="hidden"
          onChange={(e) => void handleFilesSelected(e.target.files)}
        />

        {/* Camera capture — single shot, no multiple (iOS requirement).
            NOTE: do NOT add `disabled` here — iOS Safari ignores programmatic
            .click() on disabled inputs, so the button's own `disabled` prop
            is the single source of truth for blocking interaction. */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          capture="environment"
          className="hidden"
          onChange={(e) => void handleFilesSelected(e.target.files)}
        />

        {photos.length > 0 && (
          <div className="mb-6 grid grid-cols-2 gap-3">
            {photos.map((file, i) => (
              <div key={i} className="relative aspect-square group overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100">
                <img
                  src={previewUrls[i]}
                  alt={`Photo ${i + 1}`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleRemovePhoto(i)}
                  disabled={isSubmitting}
                  className="absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm shadow hover:bg-black/80 transition-colors"
                >
                  <Icon icon={X} className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {photos.length < MAX_PHOTOS && (
          <div className="flex gap-3">
            {/* Take Photo — opens camera directly */}
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={isSubmitting}
              className={`flex-1 flex flex-col items-center justify-center gap-2 p-5 text-center border-2 border-dashed rounded-2xl transition-all ${
                isSubmitting
                  ? "bg-neutral-50 border-neutral-200 opacity-70 cursor-not-allowed"
                  : "border-primary-200 bg-primary-50/40 hover:bg-primary-50 active:bg-primary-100 cursor-pointer"
              }`}
            >
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-primary-600 shadow-sm">
                <Camera className="w-5 h-5" />
              </div>
              <div>
                <p className="font-semibold text-sm text-neutral-900">Take Photo</p>
                <p className="mt-0.5 text-xs text-neutral-500">Use camera</p>
              </div>
            </button>

            {/* Choose from Gallery — supports multiple */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isSubmitting}
              className={`flex-1 flex flex-col items-center justify-center gap-2 p-5 text-center border-2 border-dashed rounded-2xl transition-all ${
                isSubmitting
                  ? "bg-neutral-50 border-neutral-200 opacity-70 cursor-not-allowed"
                  : "border-neutral-200 bg-neutral-50/40 hover:bg-neutral-50 active:bg-neutral-100 cursor-pointer"
              }`}
            >
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-white text-neutral-500 shadow-sm">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <p className="font-semibold text-sm text-neutral-900">Gallery</p>
                <p className="mt-0.5 text-xs text-neutral-500">{MAX_PHOTOS - photos.length} left</p>
              </div>
            </button>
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
              className="text-sm font-semibold text-primary-600 hover:underline"
            >
              Try again
            </button>
          </div>
        )}

        <div className="mt-6 pt-6 border-t border-neutral-100">
          <label className="text-sm font-semibold text-neutral-900 mb-2 block">
            Add a description (Optional)
          </label>
          <textarea
            className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-900 focus:bg-white focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 transition-colors"
            rows={3}
            placeholder="e.g. Broken office chair..."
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
                Sending...
              </span>
            ) : (
              "Send to Computer"
            )}
          </Button>
        </div>
      </Card>
    </PageContainer>
  );
}
