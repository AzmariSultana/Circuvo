"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { TurnstileWidget, isBotCheckEnabled } from "@/components/TurnstileWidget";
import { useAuth } from "@/lib/auth/AuthContext";
import { type AccountType, type SelectableRole } from "@/lib/api/auth";
import { resolveApiError } from "@/lib/apiError";
import { isValidPin, normalizeBdPhone, normalizeDigits, normalizePin } from "@/lib/phoneNumber";
import { OAuthButtons } from "../_components/OAuthButtons";
import { OrDivider } from "../_components/OrDivider";
import { cn } from "@/lib/utils";
import { Home, Truck, Building2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

export type SignupRoleChoice = "HOUSEHOLD" | "COLLECTOR" | "DEALER";

function resolveRoleChoice(
  choice: SignupRoleChoice
): { role: SelectableRole; accountType?: AccountType } {
  switch (choice) {
    case "HOUSEHOLD":
      return { role: "USER", accountType: "HOUSEHOLD" };
    case "COLLECTOR":
      return { role: "COLLECTOR" };
    case "DEALER":
      return { role: "DEALER" };
  }
}

export interface SignupFormProps {
  defaultRoleChoice: SignupRoleChoice;
  defaultReferralCode?: string | null;
}

export function SignupForm({ defaultRoleChoice, defaultReferralCode }: SignupFormProps) {
  const { signup } = useAuth();
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("signup");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [botToken, setBotToken] = React.useState<string | null>(null);
  // Security-check tokens work once: after a failed attempt, remount the widget for a fresh one.
  const [botWidgetKey, setBotWidgetKey] = React.useState(0);
  const resetBotCheck = () => {
    setBotToken(null);
    setBotWidgetKey((k) => k + 1);
  };
  const [roleChoice, setRoleChoice] = React.useState<SignupRoleChoice>(defaultRoleChoice);
  const [agreed, setAgreed] = React.useState(false);
  const [householdAuthMode, setHouseholdAuthMode] = React.useState<"pin" | "password">("pin");
  const [pin, setPin] = React.useState("");
  const [confirmPin, setConfirmPin] = React.useState("");

  const isPhoneRequired = roleChoice === "COLLECTOR" || roleChoice === "DEALER";
  const isHouseholdPinFlow = roleChoice === "HOUSEHOLD" && householdAuthMode === "pin";
  const preferredLocale: "bn" | "en" = locale === "en" ? "en" : "bn";

  const roleChoiceCards: {
    value: SignupRoleChoice;
    label: string;
    description: string;
    icon: React.ElementType;
  }[] = [
    { value: "HOUSEHOLD", label: t("roles.HOUSEHOLD.label"), description: t("roles.HOUSEHOLD.description"), icon: Home },
    { value: "COLLECTOR", label: t("roles.COLLECTOR.label"), description: t("roles.COLLECTOR.description"), icon: Truck },
    {
      value: "DEALER",
      label: t("roles.DEALER.label"),
      description: t("roles.DEALER.description"),
      icon: Building2,
    },
  ];

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setErrorMessage(null);

        const formData = new FormData(event.currentTarget);
        const fullName = String(formData.get("fullName") ?? "").trim();
        const email = String(formData.get("email") ?? "").trim();
        const rawPhone = String(formData.get("phone") ?? "").trim();
        const rawReferralCode = String(formData.get("referralCode") ?? "").trim();
        // Referral codes are for households only; collectors and dealers never send one.
        const referralCode = rawReferralCode && roleChoice === "HOUSEHOLD" ? rawReferralCode : undefined;
        const { role, accountType } = resolveRoleChoice(roleChoice);

        if (isHouseholdPinFlow) {
          const normalizedPhone = normalizeBdPhone(rawPhone);
          if (!normalizedPhone) {
            setErrorMessage(t("errors.INVALID_BD_PHONE"));
            return;
          }

          const cleanPin = normalizePin(pin);
          const cleanConfirmPin = normalizePin(confirmPin);
          if (!isValidPin(cleanPin)) {
            setErrorMessage(t("errors.INVALID_PIN_FORMAT"));
            return;
          }
          if (cleanPin !== cleanConfirmPin) {
            setErrorMessage(t("errors.PINS_DO_NOT_MATCH"));
            return;
          }

          setIsSubmitting(true);
          void signup(
            {
              fullName,
              phone: normalizedPhone,
              pin: cleanPin,
              role,
              ...(accountType ? { accountType } : {}),
              ...(referralCode ? { referralCode } : {}),
              preferredLocale,
              acceptTerms: true,
            },
            botToken,
          )
            .then(() => {
              router.push("/dashboard");
              router.refresh();
            })
            .catch((err: unknown) => {
              setErrorMessage(resolveApiError(err, tErrors, tFields, t("errors.UNKNOWN")));
              resetBotCheck();
              setIsSubmitting(false);
            });
          return;
        }

        const password = String(formData.get("password") ?? "");
        const confirmPassword = String(formData.get("confirmPassword") ?? "");
        if (password !== confirmPassword) {
          setErrorMessage(t("errors.PASSWORDS_DO_NOT_MATCH"));
          return;
        }

        const normalizedPhone = rawPhone
          ? (normalizeBdPhone(rawPhone) ?? normalizeDigits(rawPhone).replace(/[\s()-]/g, ""))
          : "";

        if (isPhoneRequired && !normalizeBdPhone(rawPhone)) {
          setErrorMessage(t("errors.INVALID_BD_PHONE"));
          return;
        }

        setIsSubmitting(true);
        void signup(
          {
            email,
            password,
            fullName,
            role,
            ...(normalizedPhone ? { phone: normalizedPhone } : {}),
            ...(accountType ? { accountType } : {}),
            ...(referralCode ? { referralCode } : {}),
            preferredLocale,
            acceptTerms: true,
          },
          botToken,
        )
          .then((newUser) => {
            const destination =
              role === "COLLECTOR"
                ? "/collector"
                : role === "DEALER"
                  ? "/dealer"
                  : "/dashboard";
            const needsVerification =
              newUser.requiresEmailVerification !== undefined
                ? newUser.requiresEmailVerification
                : !newUser.isEmailVerified;

            if (needsVerification) {
              router.push(`/verify-email?redirect=${encodeURIComponent(destination)}`);
              return;
            }
            router.push(destination);
            router.refresh();
          })
          .catch((err: unknown) => {
            setErrorMessage(resolveApiError(err, tErrors, tFields, t("errors.UNKNOWN")));
              resetBotCheck();
            setIsSubmitting(false);
          });
      }}
    >
      {errorMessage && <ErrorBanner>{errorMessage}</ErrorBanner>}

      <div className="flex flex-col gap-1">
        <div role="radiogroup" aria-label={t("roleGroupLabel")} className="flex flex-col gap-2.5">
          {roleChoiceCards.map((card) => {
            const isSelected = roleChoice === card.value;
            const IconComponent = card.icon;
            return (
              <button
                key={card.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={`${card.label}: ${card.description}`}
                disabled={isSubmitting}
                onClick={() => {
                  setRoleChoice(card.value);
                  setErrorMessage(null);
                }}
                className={cn(
                  "relative flex items-center gap-3 rounded-xl border-2 px-3.5 py-3 text-left transition-colors duration-200 ease-in-out overflow-hidden group",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary-500",
                  isSelected
                    ? "border-primary-500 bg-primary-50/50 shadow-md shadow-primary-500/10"
                    : "border-neutral-200 bg-white hover:border-primary-300 hover:shadow-sm hover:bg-neutral-50",
                  isSubmitting && "cursor-not-allowed opacity-60",
                )}
              >
                <div
                  className={cn(
                    "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors duration-200",
                    isSelected
                      ? "bg-primary-600 text-white"
                      : "bg-neutral-100 text-neutral-600 group-hover:bg-primary-50 group-hover:text-primary-700",
                  )}
                >
                  <IconComponent size={19} strokeWidth={2.3} />
                </div>
                <div className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block text-[15px] font-bold leading-snug transition-colors duration-200",
                      isSelected ? "text-primary-900" : "text-neutral-900",
                    )}
                  >
                    {card.label}
                  </span>
                  <span className="mt-0.5 block text-[13.5px] leading-snug text-neutral-600">{card.description}</span>
                </div>
                {/* radio dot: filled when chosen */}
                <span
                  aria-hidden
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                    isSelected ? "border-primary-600" : "border-neutral-300",
                  )}
                >
                  {isSelected && <span className="h-2.5 w-2.5 rounded-full bg-primary-600" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-[15px] leading-snug text-neutral-800">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-primary-700" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} required />
        <span>
          {t.rich("consent", {
            terms: (chunks) => <a href="/terms" target="_blank" rel="noopener" className="font-semibold text-primary-800 underline">{chunks}</a>,
            privacy: (chunks) => <a href="/privacy" target="_blank" rel="noopener" className="font-semibold text-primary-800 underline">{chunks}</a>,
          })}
        </span>
      </label>

      <div className={agreed ? undefined : "pointer-events-none opacity-50"} aria-disabled={!agreed}>
        <OAuthButtons roleChoice={roleChoice} locale={locale} />
      </div>

      <OrDivider label={roleChoice === "HOUSEHOLD" ? t("orContinueWithDetails") : undefined} />

      {roleChoice === "HOUSEHOLD" && (
        <div className="flex flex-col gap-2">
          <div
            role="tablist"
            aria-label={t("householdModes.label")}
            className="grid grid-cols-2 rounded-lg border border-neutral-200 bg-neutral-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={householdAuthMode === "pin"}
              disabled={isSubmitting}
              onClick={() => {
                setHouseholdAuthMode("pin");
                setErrorMessage(null);
              }}
              className={cn(
                "min-h-[42px] rounded-md px-3 py-1.5 text-[14px] font-semibold transition-colors",
                householdAuthMode === "pin"
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-600 hover:text-neutral-900",
              )}
            >
              {t("householdModes.pin")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={householdAuthMode === "password"}
              disabled={isSubmitting}
              onClick={() => {
                setHouseholdAuthMode("password");
                setErrorMessage(null);
              }}
              className={cn(
                "min-h-[42px] rounded-md px-3 py-1.5 text-[14px] font-semibold transition-colors",
                householdAuthMode === "password"
                  ? "bg-white text-neutral-900 shadow-sm"
                  : "text-neutral-600 hover:text-neutral-900",
              )}
            >
              {t("householdModes.password")}
            </button>
          </div>
          {isHouseholdPinFlow && (
            <p className="text-[13px] text-neutral-600 leading-snug px-0.5">
              {t("householdModes.pinHint")}
            </p>
          )}
        </div>
      )}

      {isHouseholdPinFlow ? (
        <React.Fragment key="household-pin-fields">
          <Input
            key="pin-fullName"
            label={t("fields.fullName")}
            name="fullName"
            autoComplete="name"
            required
            disabled={isSubmitting}
          />
          <div key="pin-phone-group" className="flex flex-col gap-1">
            <Input
              key="pin-phone"
              label={t("fields.phone")}
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="01XXXXXXXXX"
              aria-describedby="signup-phone-helper"
              required
              disabled={isSubmitting}
            />
            <p id="signup-phone-helper" className="text-[13px] text-neutral-600 leading-snug">
              {t("fields.phoneBdHint")}
            </p>
          </div>
          <div key="pin-secret-group" className="flex flex-col gap-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                key="pin"
                label={t("fields.pin")}
                name="pin"
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={4}
                value={pin}
                onChange={(event) => setPin(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4))}
                aria-describedby="signup-pin-helper"
                required
                disabled={isSubmitting}
              />
              <Input
                key="confirmPin"
                label={t("fields.confirmPin")}
                name="confirmPin"
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                maxLength={4}
                value={confirmPin}
                onChange={(event) => setConfirmPin(normalizeDigits(event.target.value).replace(/\D/g, "").slice(0, 4))}
                required
                disabled={isSubmitting}
              />
            </div>
            <p id="signup-pin-helper" className="text-[13px] text-neutral-600 leading-snug">
              {t("fields.pinHelper")}
            </p>
          </div>
          <Input
            key="pin-referralCode"
            label={t("fields.referralCode")}
            name="referralCode"
            type="text"
            autoComplete="off"
            defaultValue={defaultReferralCode ?? undefined}
            disabled={isSubmitting}
          />
        </React.Fragment>
      ) : (
        <React.Fragment key="standard-signup-fields">
          <div key="standard-identity-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              key="standard-fullName"
              label={t("fields.fullName")}
              name="fullName"
              autoComplete="name"
              required
              disabled={isSubmitting}
            />
            <Input
              key="standard-phone"
              label={isPhoneRequired ? t("fields.phone") : t("fields.phoneOptional")}
              name="phone"
              type="tel"
              autoComplete="tel"
              placeholder="01XXXXXXXXX"
              required={isPhoneRequired}
              disabled={isSubmitting}
            />
          </div>
          <Input
            key="standard-email"
            label={t("fields.email")}
            name="email"
            type="email"
            autoComplete="email"
            required
            disabled={isSubmitting}
          />

          <div key="standard-secret-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              key="password"
              label={t("fields.password")}
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              disabled={isSubmitting}
            />
            <Input
              key="confirmPassword"
              label={t("fields.confirmPassword")}
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              disabled={isSubmitting}
            />
          </div>

          {roleChoice === "HOUSEHOLD" && (
            <Input
              key="standard-referralCode"
              label={t("fields.referralCode")}
              name="referralCode"
              type="text"
              autoComplete="off"
              defaultValue={defaultReferralCode ?? undefined}
              disabled={isSubmitting}
            />
          )}
        </React.Fragment>
      )}

      <TurnstileWidget key={botWidgetKey} onToken={setBotToken} />
      <Button
        type="submit"
        size="lg"
        fullWidth
        className="mt-2 min-h-[48px]"
        disabled={!agreed || isSubmitting || (isBotCheckEnabled && !botToken)}
      >
        {isSubmitting ? t("creatingAccount") : t("createAccount")}
      </Button>
    </form>
  );
}
