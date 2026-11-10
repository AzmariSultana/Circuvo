"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Loader2 } from "lucide-react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { authFetch } from "../lib/api/auth";
import { resolveApiError } from "../lib/apiError";
import { useTranslations } from "next-intl";

interface MobileUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (photoUrls: string[], description: string | null) => void;
}

export function MobileUploadModal({ isOpen, onClose, onComplete }: MobileUploadModalProps) {
  const t = useTranslations("wastePhotoUpload.modal");
  const tRoot = useTranslations("wastePhotoUpload");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      // Start a new session when modal opens
      setIsLoading(true);
      setError(null);
      // authFetch: sends this portal's session, CSRF token, and refreshes if needed.
      authFetch<{ id: string; token: string }>("/mobile-uploads", { method: "POST" })
        .then((data) => {
          setSessionId(data.id);
          setToken(data.token);
        })
        .catch((err) => {
          setError(resolveApiError(err, tErrors, tFields, tRoot("uploadError")));
        })
        .finally(() => {
          setIsLoading(false);
        });
    } else {
      setSessionId(null);
      setToken(null);
    }
  }, [isOpen, tErrors, tFields, tRoot]);

  useEffect(() => {
    if (!isOpen || !sessionId) return;

    let consecutiveFailures = 0;
    const MAX_CONSECUTIVE_FAILURES = 5;

    const interval = setInterval(async () => {
      try {
        const data = await authFetch<{ status: string; photoUrls: string[]; description: string | null }>(
          `/mobile-uploads/${sessionId}/status`,
        );
        consecutiveFailures = 0;
        if (data.status === "COMPLETED") {
          clearInterval(interval);
          onComplete(data.photoUrls, data.description);
          onClose();
        } else if (data.status === "EXPIRED") {
          clearInterval(interval);
          setError(t("sessionExpired"));
        }
      } catch {
        consecutiveFailures += 1;
      }

      if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
        clearInterval(interval);
        setError(t("statusCheckFailed"));
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [isOpen, sessionId, onComplete, onClose, t]);

  const uploadUrl = token ? `${window.location.origin}/mobile-upload/${token}` : "";

  const handleCopy = () => {
    if (uploadUrl) {
      navigator.clipboard.writeText(uploadUrl);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t("title")}>
      <div className="flex flex-col items-center justify-center p-4">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-12">
            <Icon icon={Loader2} className="w-8 h-8 text-primary-700 animate-spin mb-4" />
            <p className="text-neutral-600">{t("generatingLink")}</p>
          </div>
        ) : error ? (
          <div className="bg-error-50 border border-error-500/30 text-error-700 p-4 rounded-xl w-full text-center">
            <p className="font-semibold">{t("errorTitle")}</p>
            <p className="text-body-sm mt-1">{error}</p>
            <Button variant="secondary" className="mt-4" onClick={onClose}>
              {t("close")}
            </Button>
          </div>
        ) : token ? (
          <>
            <p className="text-neutral-600 text-center mb-6">
              {t("scanInstructions")}
            </p>
            
            <div className="bg-white p-4 rounded-xl shadow-sm border border-neutral-200 mb-6">
              <QRCodeSVG value={uploadUrl} size={200} />
            </div>

            <p className="text-body-sm text-neutral-600 mb-2">{t("copyInstructions")}</p>
            <div className="flex items-center gap-2 w-full max-w-sm mb-6">
              <input 
                type="text" 
                value={uploadUrl} 
                readOnly 
                className="min-h-[48px] flex-1 bg-neutral-50 border border-neutral-200 rounded-lg px-3 py-2 text-body-sm text-neutral-700 focus:outline-none"
              />
              <Button variant="secondary" onClick={handleCopy} className="shrink-0">
                {isCopied ? t("copied") : t("copy")}
              </Button>
            </div>

            <div className="flex items-center gap-3 text-primary-800 bg-primary-50 border border-primary-500/20 px-4 py-3 rounded-lg w-full">
              <Icon icon={Loader2} className="w-5 h-5 animate-spin" />
              <p className="text-body-sm font-medium">{t("waitingForUpload")}</p>
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  );
}
