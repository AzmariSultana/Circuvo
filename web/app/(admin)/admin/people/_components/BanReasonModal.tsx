"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { resolveApiError } from "@/lib/apiError";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { Modal } from "@/components/Modal";
import { cn } from "@/lib/utils";

export interface BanReasonTarget {
  id: string;
  fullName: string;
  isBanned: boolean;
}

function BanReasonForm({
  target,
  onClose,
  onConfirm,
}: {
  target: BanReasonTarget;
  onClose: () => void;
  onConfirm: (id: string, action: "BAN" | "UNBAN", reason?: string) => Promise<void>;
}) {
  const t = useTranslations("adminPeople.banModal");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [reason, setReason] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const action: "BAN" | "UNBAN" = target.isBanned ? "UNBAN" : "BAN";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await onConfirm(target.id, action, reason.trim() || undefined);
      onClose();
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, tErrors("UNKNOWN_ERROR")));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <p className="text-body-sm text-neutral-700">
        {action === "BAN" ? t("banDescription") : t("unbanDescription")}
      </p>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <Input
        label={action === "BAN" ? t("reasonLabelRequired") : t("reasonLabel")}
        placeholder={t("reasonPlaceholder")}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={500}
        className="min-h-[48px]"
      />

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <Button
          type="button"
          variant="secondary"
          className="min-h-[40px] rounded-full bg-white"
          disabled={isSubmitting}
          onClick={onClose}
        >
          {t("cancel")}
        </Button>
        <Button
          type="submit"
          variant={action === "BAN" ? "destructive" : "primary"}
          className={cn(
            "min-h-[48px]",
            action === "UNBAN" && "bg-[#147D64] hover:bg-[#0F6550]",
          )}
          // The person is emailed the reason, so a ban can't go without one.
          disabled={isSubmitting || (action === "BAN" && reason.trim().length < 3)}
        >
          {isSubmitting
            ? t("submitting")
            : action === "BAN"
              ? t("confirmBan")
              : t("confirmUnban")}
        </Button>
      </div>
    </form>
  );
}

export function BanReasonModal({
  target,
  onClose,
  onConfirm,
}: {
  target: BanReasonTarget | null;
  onClose: () => void;
  onConfirm: (id: string, action: "BAN" | "UNBAN", reason?: string) => Promise<void>;
}) {
  const t = useTranslations("adminPeople.banModal");

  const title = target
    ? target.isBanned
      ? t("unbanTitle", { name: target.fullName })
      : t("banTitle", { name: target.fullName })
    : "";

  return (
    <Modal isOpen={target !== null} onClose={onClose} title={title}>
      {target && (
        <BanReasonForm
          key={`${target.id}:${target.isBanned}`}
          target={target}
          onClose={onClose}
          onConfirm={onConfirm}
        />
      )}
    </Modal>
  );
}
