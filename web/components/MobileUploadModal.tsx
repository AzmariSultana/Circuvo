"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Loader2 } from "lucide-react";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { publicEnv } from "../lib/env";
import { readCsrfToken } from "../lib/api/auth";
import { useTranslations } from "next-intl";

interface MobileUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: (photoUrls: string[], description: string | null) => void;
}

export function MobileUploadModal({ isOpen, onClose, onComplete }: MobileUploadModalProps) {
  const t = useTranslations("wastePhotoUpload.modal");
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
      fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/mobile-uploads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": readCsrfToken(),
        },
        credentials: "include",
      })
        .then(async (res) => {
          if (!res.ok) {
            const err = await res.json();
            throw new Error(err.message || "Failed to start session");
          }
          const data = await res.json();
          setSessionId(data.data.id);
          setToken(data.data.token);
        })
        .catch((err) => {
          setError(err.message);
        })
        .finally(() => {
          setIsLoading(false);
        });
    } else {
      setSessionId(null);
      setToken(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !sessionId) return;

    let consecutiveFailures = 0;
    const MAX_CONSECUTIVE_FAILURES = 5;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/mobile-uploads/${sessionId}/status`, {
          credentials: "include",
        });
        if (res.ok) {
          consecutiveFailures = 0;
          const data = await res.json();
          if (data.data.status === "COMPLETED") {
            clearInterval(interval);
            onComplete(data.data.photoUrls, data.data.description);
            onClose();
          } else if (data.data.status === "EXPIRED") {
            clearInterval(interval);
            setError(t("sessionExpired"));
          }
        } else {
          consecutiveFailures += 1;
          console.error(`Mobile upload status check failed with ${res.status}`);
        }
      } catch (err) {
        consecutiveFailures += 1;
        console.error("Mobile upload status check failed", err);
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
            <Icon icon={Loader2} className="w-8 h-8 text-emerald-500 animate-spin mb-4" />
            <p className="text-neutral-500">{t("generatingLink")}</p>
          </div>
        ) : error ? (
          <div className="bg-red-50 text-red-700 p-4 rounded-xl w-full text-center">
            <p className="font-medium">{t("errorTitle")}</p>
            <p className="text-sm mt-1">{error}</p>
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

            <p className="text-sm text-neutral-500 mb-2">{t("copyInstructions")}</p>
            <div className="flex items-center gap-2 w-full max-w-sm mb-6">
              <input 
                type="text" 
                value={uploadUrl} 
                readOnly 
                className="flex-1 bg-neutral-50 border border-neutral-200 rounded-lg px-3 py-2 text-sm text-neutral-600 focus:outline-none"
              />
              <Button variant="secondary" onClick={handleCopy} className="shrink-0">
                {isCopied ? t("copied") : t("copy")}
              </Button>
            </div>

            <div className="flex items-center gap-3 text-emerald-600 bg-emerald-50 px-4 py-3 rounded-lg w-full">
              <Icon icon={Loader2} className="w-5 h-5 animate-spin" />
              <p className="text-sm font-medium">{t("waitingForUpload")}</p>
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  );
}
