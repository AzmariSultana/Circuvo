"use client";

import * as React from "react";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { FieldDisplayRow } from "@/components/FieldDisplayRow";
import { useTranslations } from "next-intl";

export interface EditableFieldProps {
  label: string;
  value: string;
  onSave: (newValue: string) => void;
  placeholder?: string;
  helperText?: string;
  errorText?: string | null;
  isSaving?: boolean;
  disabled?: boolean;
  type?: React.InputHTMLAttributes<HTMLInputElement>["type"];
  className?: string;
  comfortable?: boolean;
  accent?: "user" | "collector";
}

export function EditableField({
  label,
  value,
  onSave,
  placeholder,
  helperText,
  errorText = null,
  isSaving = false,
  disabled = false,
  type = "text",
  className,
  comfortable = false,
  accent = "user",
}: EditableFieldProps) {
  const t = useTranslations("editableField");
  const [isEditing, setIsEditing] = React.useState(false);
  const [draftValue, setDraftValue] = React.useState(value);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const editButtonRef = React.useRef<HTMLButtonElement>(null);
  const wasSavingRef = React.useRef(false);
  const wasEditingRef = React.useRef(false);

  React.useEffect(() => {
    if (wasSavingRef.current && !isSaving && !errorText) {
      setIsEditing(false);
    }
    wasSavingRef.current = isSaving;
  }, [isSaving, errorText]);

  React.useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
    } else if (wasEditingRef.current) {
      editButtonRef.current?.focus();
    }
    wasEditingRef.current = isEditing;
  }, [isEditing]);

  function handleEdit() {
    setDraftValue(value);
    setIsEditing(true);
  }

  function handleCancel() {
    setDraftValue(value);
    setIsEditing(false);
  }

  function handleSave() {
    if (draftValue === value) {
      setIsEditing(false);
      return;
    }
    onSave(draftValue);
  }

  if (!isEditing) {
    return (
      <FieldDisplayRow
        className={className}
        label={label}
        value={value}
        placeholder={placeholder ?? t("notSet")}
        onEdit={handleEdit}
        editDisabled={disabled}
        editButtonRef={editButtonRef}
        comfortable={comfortable}
        accent={accent}
      />
    );
  }

  return (
    <div className={className}>
      <Input
        ref={inputRef}
        label={label}
        type={type}
        value={draftValue}
        placeholder={placeholder}
        helperText={helperText}
        errorText={errorText ?? undefined}
        disabled={isSaving}
        comfortable={comfortable}
        onChange={(event) => setDraftValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            handleSave();
          } else if (event.key === "Escape") {
            event.preventDefault();
            handleCancel();
          }
        }}
      />
      {comfortable ? (
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className={
              accent === "collector"
                ? "min-h-[48px] rounded-xl bg-role-collector-700 px-5 text-[16px] font-semibold text-white hover:bg-role-collector-900 disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
                : "min-h-[48px] rounded-xl bg-primary-700 px-5 text-[16px] font-semibold text-white hover:bg-primary-800 disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
            }
          >
            {isSaving ? t("saving") : t("save")}
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleCancel}
            className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-5 text-[16px] font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50 transition-colors"
          >
            {t("cancel")}
          </button>
        </div>
      ) : (
        <div className="mt-2 flex items-center gap-2">
          <Button size="sm" className="min-h-[48px] px-4 text-[14px]" disabled={isSaving} onClick={handleSave}>
            {isSaving ? t("saving") : t("save")}
          </Button>
          <Button variant="ghost" size="sm" className="min-h-[48px] px-4 text-[14px]" disabled={isSaving} onClick={handleCancel}>
            {t("cancel")}
          </Button>
        </div>
      )}
    </div>
  );
}
