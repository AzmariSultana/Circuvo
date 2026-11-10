"use client";

import * as React from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { changeMyPin } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { isValidPin, normalizeDigits, normalizePin } from "@/lib/phoneNumber";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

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

  const formContent = (
    <>
      <p className={cn("mb-4 text-neutral-600", isUser ? "text-[16px]" : "text-body")}>
        {hasPin
          ? t("updatePinDescription")
          : hasPassword
            ? t("setPinFromPasswordDescription")
            : t("setPinDescription")}
      </p>

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className={cn("flex flex-col gap-4", !isUser && "max-w-md")}
      >
        {error && <ErrorBanner>{error}</ErrorBanner>}
        {success && !error && (
          <p
            className={cn(
              "text-success-700 bg-success-50 border border-success-500/30 rounded-xl p-3",
              isUser ? "text-[16px] font-semibold" : "text-body-sm",
            )}
          >
            {t("successMessage")}
          </p>
        )}

        {needsCurrentPin && (
          <Input
            key="current-pin"
            type="password"
            inputMode="numeric"
            maxLength={4}
            label={t("fields.currentPin")}
            autoComplete="current-password"
            value={currentPin}
            onChange={(event) =>
              setCurrentPin(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4))
            }
            disabled={isSaving}
            comfortable={isUser}
            required
          />
        )}

        {needsCurrentPassword && (
          <Input
            key="current-password"
            type="password"
            label={t("fields.currentPassword")}
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            disabled={isSaving}
            comfortable={isUser}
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
          comfortable={isUser}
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
          comfortable={isUser}
          required
        />

        <div className="pt-2">
          {isUser ? (
            <button
              type="submit"
              disabled={isSaving}
              className="flex min-h-[56px] w-full items-center justify-center rounded-xl bg-primary-700 px-6 text-[17px] font-semibold text-white hover:bg-primary-800 disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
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
    </>
  );

  if (isUser) {
    return (
      <section
        aria-labelledby="section-pin"
        className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm"
      >
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary-100 bg-primary-50 text-primary-700 shrink-0">
            <KeyRound className="h-5 w-5" />
          </div>
          <h2 id="section-pin" className="font-heading text-h4 font-bold text-neutral-900">
            {hasPin ? t("updatePinTitle") : t("setPinTitle")}
          </h2>
        </div>
        {formContent}
      </section>
    );
  }

  return (
    <Card className="p-6 md:p-8 bg-white rounded-2xl shadow-sm border border-neutral-200 transition-all">
      {formContent}
    </Card>
  );
}
