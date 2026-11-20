"use client";

import * as React from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { changeMyPin } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { isValidPin, normalizeDigits, normalizePin } from "@/lib/phoneNumber";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { portalType } from "@/components/portalType";

export interface ChangePinSectionProps {
  hasPin: boolean;
  hasPassword: boolean;
  variant?: "default" | "user";
  onChanged?: () => void;
}

export function ChangePinSection({
  hasPin,
  hasPassword,
  variant = "default",
  onChanged,
}: ChangePinSectionProps) {
  const isUser = variant === "user";
  const t = useTranslations("changePinSection");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const [currentPin, setCurrentPin] = React.useState("");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPin, setNewPin] = React.useState("");
  const [confirmPin, setConfirmPin] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);

  const needsCurrentPin = hasPin;
  const needsCurrentPassword = !hasPin && hasPassword;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

    const cleanNewPin = normalizePin(newPin);
    const cleanConfirmPin = normalizePin(confirmPin);
    if (!isValidPin(cleanNewPin)) {
      setError(t("invalidPinFormat"));
      return;
    }
    if (cleanNewPin !== cleanConfirmPin) {
      setError(t("pinsMismatch"));
      return;
    }

    const cleanCurrentPin = normalizePin(currentPin);
    if (needsCurrentPin && !isValidPin(cleanCurrentPin)) {
      setError(t("invalidCurrentPin"));
      return;
    }

    setIsSaving(true);
    try {
      await changeMyPin({
        ...(needsCurrentPin ? { currentPin: cleanCurrentPin } : {}),
        ...(needsCurrentPassword ? { currentPassword } : {}),
        newPin: cleanNewPin,
      });
      setCurrentPin("");
      setCurrentPassword("");
      setNewPin("");
      setConfirmPin("");
      setSuccess(true);
      onChanged?.();
    } catch (err) {
      setError(resolveApiError(err, tErrors, tFields, t("genericError")));
    } finally {
      setIsSaving(false);
    }
  }

  const description = hasPin
    ? t("updatePinDescription")
    : hasPassword
      ? t("setPinFromPasswordDescription")
      : t("setPinDescription");

  const form = (
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className={cn("flex flex-col gap-4", !isUser && "max-w-md")}
      >
        {error && <ErrorBanner>{error}</ErrorBanner>}
        {success && !error && (
          <p className="rounded-xl border border-success-500/30 bg-success-50 px-3 py-2 text-body-sm font-semibold text-success-700">
            {t("successMessage")}
          </p>
        )}

        <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
        {needsCurrentPin && (
          <Input
            key="current-pin"
            type="password"
            inputMode="numeric"
            maxLength={4}
            label={t("fields.currentPin")}
            wrapperClassName="sm:col-span-2"
            autoComplete="current-password"
            value={currentPin}
            onChange={(event) =>
              setCurrentPin(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4))
            }
            disabled={isSaving}
                        required
          />
        )}

        {needsCurrentPassword && (
          <Input
            key="current-password"
            type="password"
            label={t("fields.currentPassword")}
            wrapperClassName="sm:col-span-2"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            disabled={isSaving}
                        required
          />
        )}

        <Input
          key="new-pin"
          type="password"
          inputMode="numeric"
          maxLength={4}
          label={t("fields.newPin")}
          autoComplete="new-password"
          helperText={t("fields.newPinHelper")}
          value={newPin}
          onChange={(event) =>
            setNewPin(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4))
          }
          disabled={isSaving}
                    required
        />

        <Input
          key="confirm-pin"
          type="password"
          inputMode="numeric"
          maxLength={4}
          label={t("fields.confirmNewPin")}
          autoComplete="new-password"
          value={confirmPin}
          onChange={(event) =>
            setConfirmPin(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4))
          }
          disabled={isSaving}
                    required
        />

        </div>

        <div className={isUser ? "flex justify-end" : "pt-2"}>
          {isUser ? (
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[44px] w-full rounded-full bg-primary-700 px-6 text-body-sm font-semibold text-white transition-colors hover:bg-primary-800 disabled:bg-neutral-100 disabled:text-neutral-500 sm:w-auto"
            >
              {isSaving ? t("saving") : hasPin ? t("updatePinButton") : t("setPinButton")}
            </button>
          ) : (
            <Button type="submit" disabled={isSaving} className="w-full sm:w-auto px-8">
              {isSaving ? t("saving") : hasPin ? t("updatePinButton") : t("setPinButton")}
            </Button>
          )}
        </div>
      </form>
  );

  const formContent = (
    <>
      <p className="mb-4 text-body text-neutral-600">{description}</p>
      {form}
    </>
  );

  if (isUser) {
    return (
      <section
        aria-labelledby="section-pin"
        className="rounded-3xl border border-[#DFECE5] bg-white shadow-sm"
      >
        <div className="px-5 pt-5 sm:px-6 sm:pt-6">
          <h2 id="section-pin" className={portalType.sectionTitle}>
            {hasPin ? t("updatePinTitle") : t("setPinTitle")}
          </h2>
          <p className={portalType.sectionIntro}>{description}</p>
        </div>
        <div className="px-5 pb-5 pt-4 sm:px-6 sm:pb-6">{form}</div>
      </section>
    );
  }

  return (
    <Card className="p-6 md:p-8 bg-white rounded-2xl shadow-sm border border-neutral-200 transition-all">
      {formContent}
    </Card>
  );
}
