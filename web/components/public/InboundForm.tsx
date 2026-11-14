"use client";

import * as React from "react";
import { submitInboundRequest, type InboundKind } from "@/lib/api/launch";
import { useL } from "@/lib/useL";

const field =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-3 text-[16px] text-neutral-900 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200";

/** Public contact / partnership form. Needs an email or phone; rate-limited and honeypot-protected on the server. */
export function InboundForm({ kind }: { kind: InboundKind }) {
  const L = useL();
  const [v, setV] = React.useState({ contactName: "", organizationName: "", organizationType: "", email: "", phone: "", cityCorporation: "", message: "", website: "" });
  const [state, setState] = React.useState<"idle" | "sending" | "sent" | "error">("idle");
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((x) => ({ ...x, [k]: e.target.value }));
  const org = kind !== "CONTACT";
  const valid = v.contactName.trim().length >= 2 && v.message.trim().length >= 10 && (v.email.trim() || v.phone.trim()) && (!org || v.organizationName.trim());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setState("sending");
    try {
      await submitInboundRequest({
        kind,
        contactName: v.contactName.trim(),
        email: v.email.trim() || undefined,
        phone: v.phone.trim() || undefined,
        organizationName: v.organizationName.trim() || undefined,
        organizationType: v.organizationType.trim() || undefined,
        cityCorporation: (v.cityCorporation || undefined) as "DNCC" | "DSCC" | undefined,
        message: v.message.trim(),
        website: v.website,
      });
      setState("sent");
    } catch {
      setState("error");
    }
  };

  if (state === "sent") {
    return (
      <p role="status" className="rounded-xl bg-primary-50 p-5 text-[17px] text-primary-900">
        {L("ধন্যবাদ! আপনার বার্তা পেয়েছি। আমরা শীঘ্রই যোগাযোগ করব।", "Thank you — we received your message and will get back to you soon.")}
      </p>
    );
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm" noValidate>
      <label className="flex flex-col gap-1.5">
        <span className="text-[15px] font-semibold">{L("আপনার নাম", "Your name")}</span>
        <input className={field} value={v.contactName} onChange={set("contactName")} maxLength={120} autoComplete="name" required />
      </label>
      {org && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="text-[15px] font-semibold">{kind === "GOVERNMENT" ? L("দপ্তর / সংস্থা", "Office / agency") : L("প্রতিষ্ঠানের নাম", "Business name")}</span>
            <input className={field} value={v.organizationName} onChange={set("organizationName")} maxLength={200} autoComplete="organization" />
          </label>
          {kind === "GOVERNMENT" ? (
            <label className="flex flex-col gap-1.5">
              <span className="text-[15px] font-semibold">{L("সিটি কর্পোরেশন", "City corporation")}</span>
              <select className={field} value={v.cityCorporation} onChange={set("cityCorporation")}>
                <option value="">{L("অন্য / প্রযোজ্য নয়", "Other / not applicable")}</option>
                <option value="DNCC">{L("ঢাকা উত্তর (DNCC)", "Dhaka North (DNCC)")}</option>
                <option value="DSCC">{L("ঢাকা দক্ষিণ (DSCC)", "Dhaka South (DSCC)")}</option>
              </select>
            </label>
          ) : (
            <label className="flex flex-col gap-1.5">
              <span className="text-[15px] font-semibold">{L("ব্যবসার ধরন", "Business type")}</span>
              <input className={field} value={v.organizationType} onChange={set("organizationType")} maxLength={80} placeholder={L("যেমন: ভাঙারি দোকান, রিসাইক্লিং কারখানা", "e.g. scrap shop, recycling plant")} />
            </label>
          )}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-[15px] font-semibold">{L("মোবাইল নম্বর", "Mobile number")}</span>
          <input className={field} type="tel" inputMode="tel" value={v.phone} onChange={set("phone")} maxLength={30} autoComplete="tel" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[15px] font-semibold">{L("ইমেইল", "Email")}</span>
          <input className={field} type="email" value={v.email} onChange={set("email")} maxLength={200} autoComplete="email" />
        </label>
      </div>
      <p className="-mt-2 text-[14px] text-neutral-500">{L("মোবাইল অথবা ইমেইল — অন্তত একটি দিন।", "Give a mobile number or an email — at least one.")}</p>
      <label className="flex flex-col gap-1.5">
        <span className="text-[15px] font-semibold">{L("বার্তা", "Message")}</span>
        <textarea className={field} rows={5} value={v.message} onChange={set("message")} maxLength={2000} />
      </label>
      {/* Honeypot: hidden from people, bots fill it. */}
      <input type="text" name="website" value={v.website} onChange={set("website")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {state === "error" && (
        <p role="alert" className="rounded-lg bg-error-50 p-3 text-[15px] text-error-700">
          {L("পাঠানো যায়নি। একটু পরে আবার চেষ্টা করুন।", "Couldn't send. Please try again in a moment.")}
        </p>
      )}
      <button type="submit" disabled={!valid || state === "sending"} className="min-h-[52px] rounded-xl bg-primary-700 px-6 text-[17px] font-semibold text-white hover:bg-primary-800 disabled:opacity-60">
        {state === "sending" ? L("পাঠানো হচ্ছে…", "Sending…") : L("পাঠান", "Send")}
      </button>
    </form>
  );
}
