"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/Input";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAuth } from "@/lib/auth/AuthContext";
import { AuthApiError, type AccountType, type SelectableRole } from "@/lib/api/auth";
import { OAuthButtons } from "../_components/OAuthButtons";
import { OrDivider } from "../_components/OrDivider";
import { cn } from "@/lib/utils";
import { Home, Truck, CheckCircle2 } from "lucide-react";

export type SignupRoleChoice = "HOUSEHOLD" | "COLLECTOR";

const roleChoiceCards: {
  value: SignupRoleChoice;
  label: string;
  description: string;
  icon: React.ElementType;
}[] = [
  { value: "HOUSEHOLD", label: "Household", description: "Schedule pickups for your home", icon: Home },
  { value: "COLLECTOR", label: "Collector", description: "Pick up and deliver waste", icon: Truck },
];

function resolveRoleChoice(
  choice: SignupRoleChoice
): { role: SelectableRole; accountType?: AccountType } {
  switch (choice) {
    case "HOUSEHOLD":
      return { role: "USER", accountType: "HOUSEHOLD" };
    case "COLLECTOR":
      return { role: "COLLECTOR" };
  }
}

const signupErrorMessages: Record<string, string> = {
  VALIDATION_ERROR:
    "Please check your details — make sure your email is valid and your password is at least 8 characters.",
  ACCOUNT_EXISTS: "An account with that email or phone number already exists. Try logging in instead.",
  INVALID_REFERRAL_CODE: "The referral code you entered is invalid or expired.",
};

function resolveSignupErrorMessage(err: unknown): string {
  if (err instanceof AuthApiError) {
    return signupErrorMessages[err.code] ?? "Something went wrong creating your account. Please try again.";
  }
  return "Something went wrong creating your account. Please try again.";
}

export interface SignupFormProps {
  defaultRoleChoice: SignupRoleChoice;
  defaultReferralCode?: string | null;
}

export function SignupForm({ defaultRoleChoice, defaultReferralCode }: SignupFormProps) {
  const { signup } = useAuth();
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [roleChoice, setRoleChoice] = React.useState<SignupRoleChoice>(defaultRoleChoice);
  const isPhoneRequired = roleChoice === "COLLECTOR";

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setErrorMessage(null);

        const formData = new FormData(event.currentTarget);
        const fullName = String(formData.get("fullName") ?? "");
        const email = String(formData.get("email") ?? "");
        const phone = String(formData.get("phone") ?? "").trim();
        const password = String(formData.get("password") ?? "");
        const confirmPassword = String(formData.get("confirmPassword") ?? "");
        const rawReferralCode = String(formData.get("referralCode") ?? "").trim();
        const referralCode = rawReferralCode ? rawReferralCode : undefined;
        const { role, accountType } = resolveRoleChoice(roleChoice);

        if (password !== confirmPassword) {
          setErrorMessage("Passwords do not match.");
          return;
        }

        setIsSubmitting(true);
        void signup({
          email,
          password,
          fullName,
          role,
          ...(phone ? { phone } : {}),
          ...(accountType ? { accountType } : {}),
          ...(referralCode ? { referralCode } : {}),
        })
          .then((newUser) => {
            const destination =
              role === "COLLECTOR"
                ? "/collector"
                : "/dashboard";

            if (!newUser.isEmailVerified) {
              router.push(`/verify-email?redirect=${encodeURIComponent(destination)}`);
              return;
            }
            router.push(destination);
            router.refresh();
          })
          .catch((err: unknown) => {
            setErrorMessage(resolveSignupErrorMessage(err));
            setIsSubmitting(false);
          });
      }}
    >
      {errorMessage && <ErrorBanner>{errorMessage}</ErrorBanner>}

      <div className="flex flex-col gap-1">
        <div role="radiogroup" aria-label="Account type" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {roleChoiceCards.map((card) => {
            const isSelected = roleChoice === card.value;
            const IconComponent = card.icon;
            return (
              <button
                key={card.value}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={isSubmitting}
                onClick={() => setRoleChoice(card.value)}
                className={cn(
                  "relative flex flex-col items-start gap-2 rounded-xl border-2 p-3 text-left transition-all duration-200 ease-in-out overflow-hidden group",
                  "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-primary-500",
                  isSelected 
                    ? "border-primary-500 bg-primary-50/50 shadow-md shadow-primary-500/10 scale-[1.02]" 
                    : "border-neutral-200 bg-white hover:border-primary-300 hover:shadow-sm hover:bg-neutral-50",
                  isSubmitting && "cursor-not-allowed opacity-60"
                )}
              >
                <div className="flex items-center justify-between w-full">
                  <div className={cn(
                    "p-1.5 rounded-md transition-colors duration-200",
                    isSelected ? "bg-primary-100 text-primary-700" : "bg-neutral-100 text-neutral-500 group-hover:bg-primary-50 group-hover:text-primary-600"
                  )}>
                    <IconComponent size={18} strokeWidth={2.5} />
                  </div>
                  {isSelected && (
                    <CheckCircle2 size={18} className="text-primary-600 animate-in fade-in zoom-in duration-200" />
                  )}
                </div>
                <div>
                  <span className={cn(
                    "block text-sm font-bold transition-colors duration-200",
                    isSelected ? "text-primary-950" : "text-neutral-900"
                  )}>{card.label}</span>
                  <span className="block text-xs text-neutral-500 mt-0.5">{card.description}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <OAuthButtons roleChoice={roleChoice} />
      </div>
      
      <OrDivider />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input label="Full name" name="fullName" autoComplete="name" required disabled={isSubmitting} />
        <Input
          label={isPhoneRequired ? "Phone" : "Phone (optional)"}
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder=""
          required={isPhoneRequired}
          disabled={isSubmitting}
        />
      </div>
      <Input
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        disabled={isSubmitting}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          disabled={isSubmitting}
        />
        <Input
          label="Confirm password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          disabled={isSubmitting}
        />
      </div>

      <Input
        label="Referral Code (Optional)"
        name="referralCode"
        type="text"
        autoComplete="off"
        defaultValue={defaultReferralCode ?? undefined}
        disabled={isSubmitting}
      />

      <Button type="submit" fullWidth className="mt-2" disabled={isSubmitting}>
        {isSubmitting ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
