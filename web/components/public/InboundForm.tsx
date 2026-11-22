"use client";

import * as React from "react";
import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { submitInboundRequest, type InboundKind } from "@/lib/api/launch";
import { resolveApiError } from "@/lib/apiError";
import { normalizeBdPhone } from "@/lib/phoneNumber";
import { useL } from "@/lib/useL";
import { cn } from "@/lib/utils";

const MIN_MESSAGE = 10;
const MAX_MESSAGE = 2000;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Values = {
  contactName: string;
  organizationName: string;
  email: string;
  phone: string;
  cityCorporation: string;
  message: string;
  website: string;
};
type Field = keyof Values;

/**
 * Public contact / partnership form. Needs an email or a phone; rate-limited and honeypot-protected
 * on the server, which repeats every check below. Errors show under each field after the first
 * attempt to send, so the button is never silently disabled.
 * `compact`: tighter fields, name, mobile and email in one row on laptops (the Contact page fits one screen).
 */
export function InboundForm({ kind, compact = false }: { kind: InboundKind; compact?: boolean }) {
  const L = useL();
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [v, setV] = React.useState<Values>({
    contactName: "",
    organizationName: "",
    email: "",
    phone: "",
    cityCorporation: "",
    message: "",
    website: "",
  });
  const [tried, setTried] = React.useState(false);
  const [state, setState] = React.useState<"idle" | "sending" | "sent">("idle");
  const [serverError, setServerError] = React.useState<string | null>(null);
  const set = (k: Field) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setV((x) => ({ ...x, [k]: e.target.value }));
  const org = kind !== "CONTACT";

  const errors: Partial<Record<Field | "reach", string>> = {};
  if (v.contactName.trim().length < 2) errors.contactName = L("আপনার নাম লিখুন।", "Enter your name.");
  if (org && !v.organizationName.trim())
    errors.organizationName =
      kind === "GOVERNMENT" ? L("দপ্তর বা সংস্থার নাম লিখুন।", "Enter your office or agency.") : L("প্রতিষ্ঠানের নাম লিখুন।", "Enter your business name.");
  if (v.phone.trim() && !normalizeBdPhone(v.phone)) errors.phone = L("সঠিক মোবাইল নম্বর দিন, যেমন 01XXXXXXXXX।", "Enter a valid mobile number, e.g. 01XXXXXXXXX.");
  if (v.email.trim() && !EMAIL.test(v.email.trim())) errors.email = L("সঠিক ইমেইল দিন।", "Enter a valid email address.");
  if (!v.phone.trim() && !v.email.trim()) errors.reach = L("মোবাইল অথবা ইমেইল, অন্তত একটি দিন।", "Give a mobile number or an email, at least one.");
  if (v.message.trim().length < MIN_MESSAGE)
    errors.message = L(`অন্তত ${MIN_MESSAGE} অক্ষরের বার্তা লিখুন।`, `Write at least ${MIN_MESSAGE} characters.`);
  const show = (k: Field | "reach") => (tried ? errors[k] : undefined);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    setServerError(null);
    if (Object.keys(errors).length > 0) return;
    setState("sending");
    try {
      await submitInboundRequest({
        kind,
        contactName: v.contactName.trim(),
        email: v.email.trim() || undefined,
        phone: v.phone.trim() ? (normalizeBdPhone(v.phone) ?? v.phone.trim()) : undefined,
        organizationName: v.organizationName.trim() || undefined,
        cityCorporation: (v.cityCorporation || undefined) as "DNCC" | "DSCC" | undefined,
        message: v.message.trim(),
        website: v.website,
      });
      setState("sent");
    } catch (err) {
      setServerError(resolveApiError(err, tErrors, tFields, L("পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।", "Couldn't send. Please try again in a moment.")));
      setState("idle");
    }
  };

  if (state === "sent") {
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl border border-[#CBEAD9] bg-[#F4FBF7] p-5">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#147D64]" aria-hidden="true" />
        <div>
          <p className="text-[16px] font-semibold text-neutral-900">{L("ধন্যবাদ, আপনার বার্তা পেয়েছি", "Thank you, we received your message")}</p>
          <p className="mt-1 text-[15px] text-neutral-700">
            {L("আমাদের টিম সাধারণত এক কর্মদিবসের মধ্যে যোগাযোগ করে।", "Our team usually gets back to you within one working day.")}
          </p>
        </div>
      </div>
    );
  }

  const input = cn(
    "w-full rounded-xl border bg-white px-3.5 text-[16px] text-neutral-900 outline-none transition-colors focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15",
    compact ? "py-2.5" : "py-3",
  );
  const border = (k: Field | "reach") => (show(k) ? "border-error-500" : "border-neutral-300");
  const label = compact ? "text-[13.5px] font-semibold text-neutral-800" : "text-[14.5px] font-semibold text-neutral-800";
  const req = <span className="text-error-700" aria-hidden="true"> *</span>;
  const errorText = (k: Field | "reach") =>
    show(k) ? (
      <span id={`inbound-${k}-error`} className="text-[13px] font-medium text-error-700">
        {show(k)}
      </span>
    ) : null;
  const describedBy = (k: Field | "reach") => (show(k) ? `inbound-${k}-error` : undefined);

  return (
    <form
      onSubmit={(e) => void submit(e)}
      noValidate
      className={cn(
        "flex flex-col gap-4 rounded-3xl bg-white ring-1 ring-[#DFECE5] shadow-[0_18px_44px_-24px_rgba(13,87,71,0.35)]",
        compact ? "p-4 sm:p-6" : "p-5 sm:p-7",
      )}
    >
      <div className={cn("grid gap-4", compact ? "grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-2")}>
        <label className={cn("flex min-w-0 flex-col gap-1.5", compact ? "col-span-2 lg:col-span-1" : "sm:col-span-2")}>
          <span className={label}>
            {L("আপনার নাম", "Your name")}
            {req}
          </span>
          <input
            className={cn(input, border("contactName"))}
            value={v.contactName}
            onChange={set("contactName")}
            maxLength={120}
            autoComplete="name"
            aria-invalid={Boolean(show("contactName"))}
            aria-describedby={describedBy("contactName")}
          />
          {errorText("contactName")}
        </label>

        {org && (
          <>
            <label className="flex min-w-0 flex-col gap-1.5">
              <span className={label}>
                {kind === "GOVERNMENT" ? L("দপ্তর / সংস্থা", "Office / agency") : L("প্রতিষ্ঠানের নাম", "Business name")}
                {req}
              </span>
              <input
                className={cn(input, border("organizationName"))}
                value={v.organizationName}
                onChange={set("organizationName")}
                maxLength={200}
                autoComplete="organization"
                aria-invalid={Boolean(show("organizationName"))}
                aria-describedby={describedBy("organizationName")}
              />
              {errorText("organizationName")}
            </label>
            {kind === "GOVERNMENT" && (
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className={label}>{L("সিটি কর্পোরেশন", "City corporation")}</span>
                <select className={cn(input, "border-neutral-300")} value={v.cityCorporation} onChange={set("cityCorporation")}>
                  <option value="">{L("অন্য / প্রযোজ্য নয়", "Other / not applicable")}</option>
                  <option value="DNCC">{L("ঢাকা উত্তর (DNCC)", "Dhaka North (DNCC)")}</option>
                  <option value="DSCC">{L("ঢাকা দক্ষিণ (DSCC)", "Dhaka South (DSCC)")}</option>
                </select>
              </label>
            )}
          </>
        )}

        <label className="flex min-w-0 flex-col gap-1.5">
          <span className={label}>{L("মোবাইল নম্বর", "Mobile number")}</span>
          <input
            className={cn(input, border(show("phone") ? "phone" : "reach"))}
            type="tel"
            inputMode="tel"
            placeholder="01XXXXXXXXX"
            value={v.phone}
            onChange={set("phone")}
            maxLength={30}
            autoComplete="tel"
            aria-invalid={Boolean(show("phone") || show("reach"))}
            aria-describedby={describedBy(show("phone") ? "phone" : "reach")}
          />
          {errorText("phone")}
        </label>
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className={label}>{L("ইমেইল", "Email")}</span>
          <input
            className={cn(input, border(show("email") ? "email" : "reach"))}
            type="email"
            value={v.email}
            onChange={set("email")}
            maxLength={200}
            autoComplete="email"
            aria-invalid={Boolean(show("email") || show("reach"))}
            aria-describedby={describedBy(show("email") ? "email" : "reach")}
          />
          {errorText("email")}
        </label>
      </div>
      {show("reach") ? (
        <p id="inbound-reach-error" className="-mt-2 text-[13px] font-medium text-error-700">
          {show("reach")}
        </p>
      ) : (
        <p className="-mt-2 text-[13px] text-neutral-500">{L("মোবাইল অথবা ইমেইল, অন্তত একটি দিন।", "Give a mobile number or an email, at least one.")}</p>
      )}

      <label className="flex flex-col gap-1.5">
        <span className={label}>
          {L("বার্তা", "Message")}
          {req}
        </span>
        <textarea
          className={cn(input, border("message"), compact ? "h-[120px] resize-none sm:h-[150px]" : "min-h-[150px] resize-y")}
          value={v.message}
          onChange={set("message")}
          maxLength={MAX_MESSAGE}
          aria-invalid={Boolean(show("message"))}
          aria-describedby={describedBy("message")}
        />
        <span className="flex items-center justify-between gap-3">
          {errorText("message") ?? <span />}
          <span className="text-[12.5px] tabular-nums text-neutral-400">
            {v.message.length}/{MAX_MESSAGE}
          </span>
        </span>
      </label>

      {/* Honeypot: hidden from people, bots fill it. */}
      <input type="text" name="website" value={v.website} onChange={set("website")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      {serverError && (
        <p role="alert" className="rounded-xl bg-error-50 px-4 py-3 text-[14.5px] text-error-700">
          {serverError}
        </p>
      )}

      <button
        type="submit"
        disabled={state === "sending"}
        className="min-h-[48px] rounded-xl bg-[#147D64] px-6 text-[16px] font-semibold text-white shadow-sm transition-colors hover:bg-[#0F6550] disabled:opacity-60 sm:w-fit sm:min-w-[180px]"
      >
        {state === "sending" ? L("পাঠানো হচ্ছে…", "Sending…") : L("বার্তা পাঠান", "Send message")}
      </button>
    </form>
  );
}
