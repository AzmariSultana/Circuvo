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

const deleteAccountErrorMessages: Record<string, string> = {
  PASSWORD_REQUIRED: "Enter your password to confirm.",
  INVALID_PASSWORD: "That password is incorrect.",
};

export interface DeleteAccountSectionProps {
  hasPassword: boolean;
  hideDetails?: boolean;
}

export function DeleteAccountSection({ hasPassword, hideDetails }: DeleteAccountSectionProps) {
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
        setError(deleteAccountErrorMessages[err.code] ?? err.message);
      } else {
        setError("Couldn't delete your account. Try again.");
      }
    }
  }

  return (
    <Card className="p-6 md:p-8 bg-rose-50/30 rounded-2xl shadow-sm border border-rose-200 transition-all">
      <p className="text-body-sm text-neutral-800 font-medium mb-4 max-w-form">
        Deleting your account is permanent and can&apos;t be undone.
      </p>

      {!hideDetails && (
        <div className="mb-8 flex flex-col gap-3">
          <div className="flex items-start gap-3 text-sm text-neutral-700 bg-white/50 p-3 rounded-lg border border-rose-100/50">
            <Icon icon={X} size="sm" className="mt-0.5 shrink-0 text-rose-500" />
            <span>Your login access, password, and saved preferences</span>
          </div>
          <div className="flex items-start gap-3 text-sm text-neutral-700 bg-white/50 p-3 rounded-lg border border-rose-100/50">
            <Icon icon={X} size="sm" className="mt-0.5 shrink-0 text-rose-500" />
            <span>Personal details, address, and profile photo</span>
          </div>
          <div className="flex items-start gap-3 text-sm text-neutral-700 bg-white/50 p-3 rounded-lg border border-rose-100/50">
            <Icon icon={Check} size="sm" className="mt-0.5 shrink-0 text-emerald-600" />
            <span>
              Records shared with others (past pickups, offers, ratings, marketplace requests) stay
              on their end, but show you as a deleted user.
            </span>
          </div>
        </div>
      )}

      {!isConfirming ? (
        <Button variant="destructive" onClick={handleOpen}>
          Delete My Account
        </Button>
      ) : (
        <div className="flex flex-col gap-5 max-w-md bg-white p-5 rounded-xl border border-rose-200 shadow-sm">
          {hasPassword && (
            <Input
              type="password"
              label="Confirm your password"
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
              {isDeleting ? "Deleting…" : "Confirm Deletion"}
            </Button>
            <Button variant="ghost" onClick={handleCancel} disabled={isDeleting} className="flex-1">
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
