"use client";

import * as React from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { changeMyPassword } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export interface ChangePasswordSectionProps {
  hasPassword: boolean;
  variant?: "default" | "user" | "collector";
  onChanged?: () => void;
}

export function ChangePasswordSection({
  hasPassword,
  variant = "default",
  onChanged,
}: ChangePasswordSectionProps) {
  const isModern = variant === "user" || variant === "collector";
  const isCollector = variant === "collector";
  const t = useTranslations("changePasswordSection");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(false);

    if (newPassword !== confirmPassword) {
      setError(t("passwordsMismatch"));
      return;
    }

    setIsSaving(true);
    try {
      await changeMyPassword({
        ...(hasPassword ? { currentPassword } : {}),
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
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
      <p className={cn("text-neutral-600", isModern ? "mb-4 text-[16px]" : "mb-6 text-body")}>
        {hasPassword
          ? t("updatePasswordDescription")
          : t("setPasswordDescription")}
      </p>

      <form onSubmit={(event) => void handleSubmit(event)} className={cn("flex flex-col gap-5", !isModern && "max-w-md")}>
        {error && <ErrorBanner>{error}</ErrorBanner>}
        {success && !error && (
          <p className={cn(
            "text-success-700 bg-success-50 border",
            isModern ? "text-[16px] font-semibold p-3 rounded-xl border-success-500/30" : "text-body-sm p-3 rounded-xl border-success-500/30"
          )}>
            {t("successMessage")}
          </p>
        )}

        {hasPassword && (
          <Input
            type="password"
            label={t("fields.currentPassword")}
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            disabled={isSaving}
            comfortable={isModern}
            required
          />
        )}
        <Input
          type="password"
          label={t("fields.newPassword")}
          autoComplete="new-password"
          helperText={t("fields.newPasswordHelper")}
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          minLength={8}
          disabled={isSaving}
          comfortable={isModern}
          required
        />
        <Input
          type="password"
          label={t("fields.confirmNewPassword")}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          minLength={8}
          disabled={isSaving}
          comfortable={isModern}
          required
        />

        <div className="pt-2">
          {isModern ? (
            <button
              type="submit"
              disabled={isSaving}
              className={cn(
                "flex min-h-[56px] w-full items-center justify-center rounded-xl px-6 text-[17px] font-semibold text-white disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors",
                isCollector ? "bg-role-collector-700 hover:bg-role-collector-900" : "bg-primary-700 hover:bg-primary-800",
              )}
            >
              {isSaving ? t("saving") : hasPassword ? t("updatePasswordButton") : t("setPasswordButton")}
            </button>
          ) : (
            <Button type="submit" disabled={isSaving} className="w-full sm:w-auto px-8">
              {isSaving ? t("saving") : hasPassword ? t("updatePasswordButton") : t("setPasswordButton")}
            </Button>
          )}
        </div>
      </form>
    </>
  );

  if (isModern) {
    return (
      <section
        aria-labelledby="section-password"
        className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm"
      >
        <div className="flex items-center gap-3 mb-4">
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-xl border shrink-0",
              isCollector
                ? "border-role-collector-500/20 bg-role-collector-50 text-role-collector-700"
                : "border-primary-100 bg-primary-50 text-primary-700",
            )}
          >
            <Lock className="h-5 w-5" />
          </div>
          <h2 id="section-password" className="font-heading text-h4 font-bold text-neutral-900">
            {hasPassword ? t("updatePasswordTitle") : t("setPasswordTitle")}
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
