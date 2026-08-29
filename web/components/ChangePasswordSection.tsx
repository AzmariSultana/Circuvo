"use client";

import * as React from "react";
import { Lock } from "lucide-react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { AuthApiError } from "@/lib/api/auth";
import { changeMyPassword } from "@/lib/api/users";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

function resolveChangePasswordErrorMessage(code: string, t: ReturnType<typeof useTranslations>): string | undefined {
  if (code === "CURRENT_PASSWORD_REQUIRED") return t("errors.CURRENT_PASSWORD_REQUIRED");
  if (code === "INVALID_PASSWORD") return t("errors.INVALID_PASSWORD");
  if (code === "VALIDATION_ERROR") return t("errors.VALIDATION_ERROR");
  return undefined;
}

export interface ChangePasswordSectionProps {
  hasPassword: boolean;
  variant?: "default" | "user";
}

export function ChangePasswordSection({ hasPassword, variant = "default" }: ChangePasswordSectionProps) {
  const isUser = variant === "user";
  const t = useTranslations("changePasswordSection");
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
    } catch (err) {
      if (err instanceof AuthApiError) {
        setError(resolveChangePasswordErrorMessage(err.code, t) ?? err.message);
      } else {
        setError(t("genericError"));
      }
    } finally {
      setIsSaving(false);
    }
  }

  const formContent = (
    <>
      {!isUser && (
        <p className="text-body text-neutral-600 mb-6">
          {hasPassword
            ? t("updatePasswordDescription")
            : t("setPasswordDescription")}
        </p>
      )}

      <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-5 max-w-md">
        {error && <ErrorBanner>{error}</ErrorBanner>}
        {success && !error && (
          <p className={cn(
            "text-success-700 bg-success-50 border",
            isUser ? "text-[12px] font-bold p-3 rounded-md border-success-700/20" : "text-body-sm p-3 rounded-xl border-success-100"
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
          required
        />

        <div className="pt-2">
          <Button type="submit" disabled={isSaving} className="w-full sm:w-auto px-8">
            {isSaving ? t("saving") : hasPassword ? t("updatePasswordButton") : t("setPasswordButton")}
          </Button>
        </div>
      </form>
    </>
  );

  if (isUser) {
    return (
      <Card className="p-0 bg-white rounded-md shadow-sm border border-[#E2E8F0] transition-all overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F1F5F9] flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-50 text-primary-600 border border-primary-100 shrink-0">
            <Lock className="h-4 w-4" />
          </div>
          <h3 className="text-[12px] font-bold text-[#1E293B] uppercase tracking-wide">
            {hasPassword ? t("updatePasswordTitle") : t("setPasswordTitle")}
          </h3>
        </div>
        <div className="p-4 md:p-5">{formContent}</div>
      </Card>
    );
  }

  return (
    <Card className="p-6 md:p-8 bg-white rounded-2xl shadow-sm border border-neutral-200 transition-all">
      {formContent}
    </Card>
  );
}
