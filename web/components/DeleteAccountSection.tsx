"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Trash2, X } from "lucide-react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Icon } from "@/components/Icon";
import { Input } from "@/components/Input";
import { useAuth } from "@/lib/auth/AuthContext";
import { AuthApiError } from "@/lib/api/auth";
import { deleteMyAccount } from "@/lib/api/users";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

function resolveDeleteAccountErrorMessage(code: string, t: ReturnType<typeof useTranslations>): string | undefined {
  if (code === "PASSWORD_REQUIRED") return t("errors.PASSWORD_REQUIRED");
  if (code === "INVALID_PASSWORD") return t("errors.INVALID_PASSWORD");
  return undefined;
}

export interface DeleteAccountSectionProps {
  hasPassword: boolean;
  hideDetails?: boolean;
  variant?: "default" | "user";
}

export function DeleteAccountSection({ hasPassword, hideDetails, variant = "default" }: DeleteAccountSectionProps) {
  const isUser = variant === "user";
  const t = useTranslations("deleteAccountSection");
  const { refetchUser } = useAuth();
  const router = useRouter();

  const [isConfirming, setIsConfirming] = React.useState(false);
  const [password, setPassword] = React.useState("");
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  function handleOpen() {
    setIsConfirming(true);
    setPassword("");
    setError(null);
  }

  function handleCancel() {
    setIsConfirming(false);
    setPassword("");
    setError(null);
  }

  async function handleDelete() {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteMyAccount(hasPassword ? { password } : {});
      await refetchUser();
      router.replace("/");
    } catch (err) {
      setIsDeleting(false);
      if (err instanceof AuthApiError) {
        setError(resolveDeleteAccountErrorMessage(err.code, t) ?? err.message);
      } else {
        setError(t("genericError"));
      }
    }
  }

  return (
    <Card className={cn(
      "bg-rose-50/30 border transition-all",
      isUser ? "p-4 md:p-5 rounded-md shadow-sm border-rose-200" : "p-6 md:p-8 rounded-2xl shadow-sm border-rose-200"
    )}>
      <p className={cn(isUser ? "text-[12px] text-[#0F172A] font-bold mb-3" : "text-body-sm text-neutral-800 font-medium mb-4 max-w-form")}>
        {t("permanentWarning")}
      </p>

      {!hideDetails && (
        <div className="mb-8 flex flex-col gap-3">
          <div className="flex items-start gap-3 text-sm text-neutral-700 bg-white/50 p-3 rounded-lg border border-rose-100/50">
            <Icon icon={X} size="sm" className="mt-0.5 shrink-0 text-rose-500" />
            <span>{t("details.loginAccess")}</span>
          </div>
          <div className="flex items-start gap-3 text-sm text-neutral-700 bg-white/50 p-3 rounded-lg border border-rose-100/50">
            <Icon icon={X} size="sm" className="mt-0.5 shrink-0 text-rose-500" />
            <span>{t("details.personalDetails")}</span>
          </div>
          <div className="flex items-start gap-3 text-sm text-neutral-700 bg-white/50 p-3 rounded-lg border border-rose-100/50">
            <Icon icon={Check} size="sm" className="mt-0.5 shrink-0 text-emerald-600" />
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
        <div className={cn("flex flex-col gap-5 max-w-md bg-white p-5 border border-rose-200 shadow-sm", isUser ? "rounded-md" : "rounded-xl")}>
          {hasPassword && (
            <Input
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
              disabled={isDeleting || (hasPassword && password.length === 0)}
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
