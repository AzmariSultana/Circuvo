"use client";

import * as React from "react";
import { ShieldAlert } from "lucide-react";
import { Button } from "./Button";
import { Input } from "./Input";
import { ErrorBanner } from "./ErrorBanner";
import { changeMyPassword } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { useAuth } from "@/lib/auth/AuthContext";
import { useTranslations } from "next-intl";

/**
 * Blocking, non-dismissable overlay shown to a GOVERNMENT account on first
 * login (see mustChangePassword in server/src/routes/admin.ts). There's no
 * close button and no Escape handler by design: this is a mandatory
 * one-time step, not a normal settings form. Once the change succeeds the
 * backend clears mustChangePassword, refetchUser() picks that up, and this
 * stops rendering on its own.
 */
export function ForcePasswordChangeOverlay() {
  const t = useTranslations("forcePasswordChange");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const { refetchUser } = useAuth();
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError(t("errors.passwordsMismatch"));
      return;
    }
    if (newPassword.length < 8) {
      setError(t("errors.minLength"));
      return;
    }

    setIsSubmitting(true);
    try {
      await changeMyPassword({ currentPassword, newPassword });
      await refetchUser();
    } catch (err) {
      setError(resolveApiError(err, tErrors, tFields, t("errors.failed")));
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-neutral-900/60">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl p-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="p-2 rounded-xl bg-primary-50 text-primary-700">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h2 className="text-h4 text-neutral-900">{t("title")}</h2>
        </div>
        <p className="text-body-sm text-neutral-600 mb-6">{t("description")}</p>

        {error && <ErrorBanner className="mb-4">{error}</ErrorBanner>}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input
            label={t("fields.currentPassword")}
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            autoFocus
          />
          <Input
            label={t("fields.newPassword")}
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={8}
            required
          />
          <Input
            label={t("fields.confirmPassword")}
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            minLength={8}
            required
          />
          <Button type="submit" disabled={isSubmitting} className="mt-2">
            {isSubmitting ? t("submitting") : t("submit")}
          </Button>
        </form>
      </div>
    </div>
  );
}
