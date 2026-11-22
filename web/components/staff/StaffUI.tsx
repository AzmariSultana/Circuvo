"use client";

import * as React from "react";
import { X } from "lucide-react";
import { useLocale } from "next-intl";
import { useMaterialName } from "@/lib/materials";
import { cn } from "@/lib/utils";

/** Small building blocks shared by the dealer, government and admin pages added for launch. */

export function Panel({ title, action, children, className }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5 shadow-sm", className)}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="font-heading text-[17px] font-bold text-neutral-900">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const fieldClass =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-[15px] text-neutral-900 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200 disabled:bg-neutral-100";

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[14px] font-semibold text-neutral-800">{label}</span>
      {children}
      {hint && <span className="text-[13px] text-neutral-500">{hint}</span>}
    </label>
  );
}

export const TextInput = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function TextInput(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cn(fieldClass, className)} {...rest} />;
});

export function Select({ className, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(fieldClass, className)} {...rest} />;
}

export function TextArea({ className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} className={cn(fieldClass, className)} {...rest} />;
}

export function PrimaryButton({ className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-primary-700 px-4 text-[15px] font-semibold text-white hover:bg-primary-800 disabled:opacity-60",
        className,
      )}
      {...rest}
    />
  );
}

export function SecondaryButton({ className, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 text-[15px] font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-60",
        className,
      )}
      {...rest}
    />
  );
}

export function Modal({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  const closeLabel = useLocale() === "bn" ? "বন্ধ করুন" : "Close";
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-neutral-900/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4">
          <h2 className="text-[17px] font-bold text-neutral-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label={closeLabel} className="flex h-10 w-10 items-center justify-center rounded-full text-neutral-600 hover:bg-neutral-100">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
        <div className="flex flex-col gap-4 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-neutral-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
      <p className="text-[13px] font-medium text-neutral-600">{label}</p>
      <p className="mt-1 text-[22px] font-extrabold tabular-nums text-neutral-900">{value}</p>
      {sub && <p className="mt-1 text-[13px] text-neutral-500">{sub}</p>}
    </div>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "green" | "amber" | "red" | "blue"; children: React.ReactNode }) {
  const tones = {
    neutral: "bg-neutral-100 text-neutral-700",
    green: "bg-primary-50 text-primary-800",
    amber: "bg-warning-50 text-warning-800",
    red: "bg-error-50 text-error-700",
    blue: "bg-[#EAF2FD] text-[#1D5B9E]",
  };
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-semibold", tones[tone])}>{children}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-neutral-300 p-6 text-center text-[15px] text-neutral-600">{children}</p>;
}

/** Material label in the current language, for a family ("METAL") or a sub-type key ("METAL_COPPER"). */
export function useMaterialLabel() {
  return useMaterialName();
}

/** Number / taka / kg / date formatters in the current language. */
export function useFormat() {
  const bn = useLocale() === "bn";
  return React.useMemo(() => {
    const nf = new Intl.NumberFormat(bn ? "bn-BD" : "en-BD", { maximumFractionDigits: 2 });
    const df = new Intl.DateTimeFormat(bn ? "bn-BD" : "en-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
    return {
      num: (n: number) => nf.format(n),
      taka: (n: number) => `৳${nf.format(Math.round(n))}`,
      kg: (n: number) => `${nf.format(Math.round(n * 100) / 100)} ${bn ? "কেজি" : "kg"}`,
      date: (iso: string | null | undefined) => (iso ? df.format(new Date(iso)) : "-"),
      month: (ym: string) =>
        new Intl.DateTimeFormat(bn ? "bn-BD" : "en-BD", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`)),
    };
  }, [bn]);
}

export function errorText(err: unknown, L: (bn: string, en: string) => string): string {
  // Server messages are English; Bangla users get a plain Bangla line instead.
  const msg = err instanceof Error ? err.message : "";
  return L("কাজটি হয়নি। আবার চেষ্টা করুন।", msg && !/^[A-Z_]+$/.test(msg) ? msg : "That didn't work. Please try again.");
}
