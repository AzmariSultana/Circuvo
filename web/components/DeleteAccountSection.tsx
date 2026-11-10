"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Icon } from "@/components/Icon";
import { Input } from "@/components/Input";
import { useAuth } from "@/lib/auth/AuthContext";
import { deleteMyAccount } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { isValidPin, normalizeDigits, normalizePin } from "@/lib/phoneNumber";
import { useTranslations } from "next-intl";

export interface DeleteAccountSectionProps {
  hasPassword: boolean;
  hasPin?: boolean;
  hideDetails?: boolean;
  variant?: "default" | "user" | "collector";
}

export function DeleteAccountSection({
  hasPassword,
  hasPin = false,
  hideDetails,
  variant = "default",
}: DeleteAccountSectionProps) {
  const isModern = variant === "user" || variant === "collector";
  const t = useTranslations("deleteAccountSection");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const { refetchUser } = useAuth();
  const router = useRouter();

  const [isConfirming, setIsConfirming] = React.useState(false);
  const [pin, setPin] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const needsPin = hasPin;
  const needsPassword = !hasPin && hasPassword;
  const isMissingSecret = needsPin
    ? !isValidPin(pin)
    : needsPassword
      ? password.length === 0
      : false;

  function handleOpen() {
    setIsConfirming(true);
    setPin("");
    setPassword("");
    setError(null);
  }

  function handleCancel() {
    setIsConfirming(false);
    setPin("");
    setPassword("");
    setError(null);
  }

  async function handleDelete() {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteMyAccount(
        needsPin
          ? { pin: normalizePin(pin) }
          : needsPassword
            ? { password }
            : {},
      );
      await refetchUser();
      router.replace("/");
    } catch (err) {
      setIsDeleting(false);
      setError(resolveApiError(err, tErrors, tFields, t("genericError")));
    }
  }

  if (isModern) {
    return (
      <div className="rounded-2xl border border-error-500/30 bg-error-50/70 p-5 sm:p-6">
        <p className="text-body-sm font-semibold text-neutral-900 mb-4">
          {t("permanentWarning")}
        </p>

        {!isConfirming ? (
          <button
            type="button"
            onClick={handleOpen}
            className="flex min-h-[48px] w-full sm:w-auto items-center justify-center rounded-xl border border-error-500 bg-white px-5 text-body-sm font-semibold text-error-700 hover:bg-error-50 transition-colors"
          >
            {t("deleteButton")}
          </button>
        ) : (
          <div className="flex flex-col gap-4 rounded-xl border border-error-500/30 bg-white p-4">
            {needsPin && (
              <Input
                key="delete-user-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                label={t("confirmPinLabel")}
                value={pin}
                autoComplete="current-password"
                onChange={(event) =>
                  setPin(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4))
                }
                disabled={isDeleting}
                comfortable
                required
              />
            )}
            {needsPassword && (
              <Input
                key="delete-user-password"
                type="password"
                label={t("confirmPasswordLabel")}
                value={password}
                autoComplete="current-password"
                onChange={(event) => setPassword(event.target.value)}
                disabled={isDeleting}
                comfortable
                required
              />
            )}

            {error && <ErrorBanner>{error}</ErrorBanner>}

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleDelete()}
                disabled={isDeleting || isMissingSecret}
                className="flex min-h-[52px] w-full items-center justify-center rounded-xl bg-error-700 px-4 text-[17px] font-semibold text-white hover:bg-error-500 disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
              >
                {isDeleting ? t("deleting") : t("confirmDeletion")}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={isDeleting}
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-[16px] font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50 transition-colors"
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <Card className="bg-error-50 border p-6 md:p-8 rounded-2xl shadow-sm border-error-500/30 transition-all">
      <p className="text-body-sm text-neutral-800 font-medium mb-4 max-w-form">
        {t("permanentWarning")}
      </p>

      {!hideDetails && (
        <div className="mb-8 flex flex-col gap-3">
          <div className="flex items-start gap-3 text-sm text-neutral-700 bg-white p-3 rounded-lg border border-error-500/20">
            <Icon icon={X} size="sm" className="mt-0.5 shrink-0 text-error-700" />
            <span>{t("details.loginAccess")}</span>
          </div>
          <div className="flex items-start gap-3 text-sm text-neutral-700 bg-white p-3 rounded-lg border border-error-500/20">
            <Icon icon={X} size="sm" className="mt-0.5 shrink-0 text-error-700" />
            <span>{t("details.personalDetails")}</span>
          </div>
          <div className="flex items-start gap-3 text-sm text-neutral-700 bg-white p-3 rounded-lg border border-error-500/20">
            <Icon icon={Check} size="sm" className="mt-0.5 shrink-0 text-success-700" />
            <span>
              {t("details.sharedRecords")}
            </span>
          </div>
        </div>
      )}

      {!isConfirming ? (
        <Button variant="destructive" onClick={handleOpen}>
          {t("deleteButton")}
        </Button>
      ) : (
        <div className="flex flex-col gap-5 max-w-md bg-white p-5 border border-error-500/30 shadow-sm rounded-xl">
          {needsPin && (
            <Input
              key="delete-default-pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              label={t("confirmPinLabel")}
              value={pin}
              autoComplete="current-password"
              onChange={(event) =>
                setPin(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4))
              }
              disabled={isDeleting}
              required
            />
          )}
          {needsPassword && (
            <Input
              key="delete-default-password"
              type="password"
              label={t("confirmPasswordLabel")}
              value={password}
              autoComplete="current-password"
              onChange={(event) => setPassword(event.target.value)}
              disabled={isDeleting}
              required
            />
          )}

          {error && <ErrorBanner>{error}</ErrorBanner>}

          <div className="flex items-center gap-3 pt-2">
            <Button
              variant="destructive"
              onClick={() => void handleDelete()}
              disabled={isDeleting || isMissingSecret}
              className="flex-1"
            >
              {isDeleting ? t("deleting") : t("confirmDeletion")}
            </Button>
            <Button variant="ghost" onClick={handleCancel} disabled={isDeleting} className="flex-1">
              {t("cancel")}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
