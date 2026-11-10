import * as React from "react";
import { Button } from "@/components/Button";
import { useTranslations } from "next-intl";

export interface FieldDisplayRowProps {
  label: string;
  value: string;
  placeholder?: string;
  onEdit?: () => void;
  editDisabled?: boolean;
  editButtonRef?: React.Ref<HTMLButtonElement>;
  className?: string;
  comfortable?: boolean;
  accent?: "user" | "collector";
}

export function FieldDisplayRow({
  label,
  value,
  placeholder,
  onEdit,
  editDisabled = false,
  editButtonRef,
  className,
  comfortable = false,
  accent = "user",
}: FieldDisplayRowProps) {
  const t = useTranslations("editableField");
  const resolvedPlaceholder = placeholder ?? t("notSet");

  if (comfortable) {
    return (
      <div className={className}>
        <p className="text-[16px] font-semibold text-neutral-600">{label}</p>
        <div className="mt-1 flex items-center justify-between gap-3">
          <span className="text-[17px] font-medium text-neutral-900 break-words min-w-0">
            {value || <span className="text-neutral-600">{resolvedPlaceholder}</span>}
          </span>
          {onEdit && (
            <button
              ref={editButtonRef}
              type="button"
              aria-label={`${t("edit")} ${label}`}
              disabled={editDisabled}
              onClick={onEdit}
              className={
                accent === "collector"
                  ? "min-h-[48px] shrink-0 rounded-lg px-4 text-[16px] font-semibold text-role-collector-700 hover:bg-role-collector-50 disabled:text-neutral-500 transition-colors"
                  : "min-h-[48px] shrink-0 rounded-lg px-4 text-[16px] font-semibold text-primary-700 hover:bg-primary-50 disabled:text-neutral-500 transition-colors"
              }
            >
              {t("edit")}
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <p className="text-[14px] font-medium text-neutral-800">{label}</p>
      <div className="mt-1 flex items-center justify-between gap-3">
        <span className="text-body-sm text-neutral-900">
          {value || <span className="text-neutral-500">{resolvedPlaceholder}</span>}
        </span>
        {onEdit && (
          <Button
            ref={editButtonRef}
            variant="ghost"
            size="sm"
            className="min-h-[48px] px-4 text-[14px]"
            aria-label={`${t("edit")} ${label}`}
            disabled={editDisabled}
            onClick={onEdit}
          >
            {t("edit")}
          </Button>
        )}
      </div>
    </div>
  );
}
