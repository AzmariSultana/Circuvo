"use client";

import { AlertCircle, CheckCircle2, Circle, Clock, UserCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/Button";
import { cn } from "@/lib/utils";
import type { AccountLockStatus, LockItem } from "@/lib/collectorVerification";

/**
 * Shown on every collector and dealer page (except the profile) until an admin approves the
 * account: what is still needed, what happens next, and a way to the profile page.
 */
export function AccountLock({
  role,
  status,
  items,
  reason,
  onGoToProfile,
  onRefresh,
  isRefreshing,
}: {
  role: "collector" | "dealer";
  status: AccountLockStatus;
  items: LockItem[];
  reason?: string | null;
  onGoToProfile: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}) {
  const t = useTranslations("accountLock");
  const primary = "min-h-[48px] rounded-xl border-0 bg-[#147D64] px-6 text-body-sm font-semibold text-white hover:bg-[#0F6550]";
  const secondary = "min-h-[48px] rounded-xl border border-neutral-200 bg-white px-6 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50";

  const tone =
    status === "rejected"
      ? { box: "border-error-500/30 bg-error-50", icon: "text-error-700", Icon: AlertCircle }
      : status === "missing"
        ? { box: "border-[#DFECE5] bg-white", icon: "text-[#147D64]", Icon: UserCircle2 }
        : { box: "border-warning-500/30 bg-warning-50", icon: "text-warning-700", Icon: Clock };
  const title = t(`${status}.title`);
  const description = status === "missing" ? t(`missing.${role}`) : t(`${status}.description`);

  return (
    <section className={cn("max-w-2xl rounded-2xl border p-6 shadow-sm sm:p-8", tone.box)} aria-labelledby="account-lock-title">
      <div className="flex items-start gap-4">
        <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-current/20 bg-white", tone.icon)}>
          <tone.Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h1 id="account-lock-title" className="font-heading text-h3 font-bold text-neutral-900">
            {title}
          </h1>
          <p className="mt-1.5 text-body-sm font-medium text-neutral-700">{description}</p>
        </div>
      </div>

      {status === "missing" && (
        <div className="mt-5">
          <p className="text-caption font-semibold uppercase tracking-wide text-neutral-500">{t("missing.checklist")}</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {items.map((item) => (
              <li
                key={item.key}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-body-sm font-medium",
                  item.done ? "border-[#CBEAD9] bg-[#F4FBF7] text-neutral-600" : "border-warning-500/30 bg-warning-50 text-neutral-900",
                )}
              >
                {item.done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#147D64]" aria-hidden="true" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-warning-700" aria-hidden="true" />
                )}
                <span className="flex-1">{t(`items.${item.key}`)}</span>
                <span className="sr-only">{item.done ? t("done") : t("todo")}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {status === "rejected" && reason?.trim() && (
        <div className="mt-5 rounded-xl border border-error-500/30 bg-white px-4 py-3">
          <p className="text-[14px] font-bold text-neutral-900">{t("rejected.reasonHeading")}</p>
          <p className="mt-1 text-[14px] font-medium text-error-700">{reason}</p>
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        {status === "missing" || status === "rejected" ? (
          <Button onClick={onGoToProfile} className={primary}>
            {t(`${status}.cta`)}
          </Button>
        ) : (
          <>
            <Button onClick={onRefresh} disabled={isRefreshing} className={primary}>
              {t(`${status}.refresh`)}
            </Button>
            <Button onClick={onGoToProfile} className={secondary}>
              {t(`${status}.viewProfile`)}
            </Button>
          </>
        )}
      </div>
      <p className="mt-4 text-caption text-neutral-500">{t("help")}</p>
    </section>
  );
}
