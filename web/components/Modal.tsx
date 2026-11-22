"use client";

import * as React from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "./Button";

import { createPortal } from "react-dom";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  /** Override the dialog's max-width (defaults to `max-w-md`) for content-heavy modals. */
  maxWidthClassName?: string;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const emptySubscribe = () => () => {};

export function Modal({ isOpen, onClose, title, children, maxWidthClassName = "max-w-md" }: ModalProps) {
  const tCommon = useTranslations("common");
  const titleId = React.useId();
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const triggerElementRef = React.useRef<Element | null>(null);
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  // Parents usually pass a new inline onClose on every render (e.g. each keystroke in a reason
  // box). Keep the latest in a ref so the open/focus effect runs only when the dialog opens,
  // instead of stealing focus back to the first button after every character typed.
  const onCloseRef = React.useRef(onClose);
  React.useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  React.useEffect(() => {
    if (!isOpen || !mounted) return;

    triggerElementRef.current = document.activeElement;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
    (focusables?.[0] ?? dialogRef.current)?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (!nodes || nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (triggerElementRef.current instanceof HTMLElement) {
        triggerElementRef.current.focus();
      }
    };
  }, [isOpen, mounted]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/50 backdrop-blur-sm">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`bg-white rounded-2xl w-full ${maxWidthClassName} shadow-xl flex flex-col overflow-hidden max-h-[90vh] focus:outline-none`}
      >
        <div className="flex-none flex items-center justify-between p-4 border-b border-neutral-100">
          <h2 id={titleId} className="text-h4 text-neutral-900">{title}</h2>
          <Button
            variant="ghost"
            onClick={onClose}
            aria-label={tCommon("closeModal")}
            className="min-h-[48px] min-w-[48px] p-0"
          >
            <X className="w-5 h-5 text-neutral-500" />
          </Button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-4">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}
