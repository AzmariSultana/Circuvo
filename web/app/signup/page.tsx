import { AuthPageShell } from "../_components/AuthPageShell";
import { Suspense } from "react";
import { SignupForm, type SignupRoleChoice } from "./SignupForm";
import { getTranslations } from "next-intl/server";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "Create account" },
    bn: { title: "অ্যাকাউন্ট খুলুন" },
  },
  { robots: { index: false } },
);



const roleParamToChoice: Record<string, SignupRoleChoice> = {
  USER: "HOUSEHOLD",
  INDIVIDUAL: "HOUSEHOLD",
  COLLECTOR: "COLLECTOR",
  DEALER: "DEALER",
  RECYCLER: "DEALER",
};

function resolveDefaultRoleChoice(roleParam: string | string[] | undefined): SignupRoleChoice {
  const candidate = Array.isArray(roleParam) ? roleParam[0] : roleParam;
  const normalized = candidate?.toUpperCase() ?? "";
  return roleParamToChoice[normalized] ?? "HOUSEHOLD";
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string | string[]; referral?: string | string[]; ref?: string | string[] }>;
}) {
  const t = await getTranslations("signup");
  const resolvedSearchParams = await searchParams;
  const defaultRoleChoice = resolveDefaultRoleChoice(resolvedSearchParams.role);
  const rawReferral = resolvedSearchParams.ref || resolvedSearchParams.referral;
  const defaultReferralCode = typeof rawReferral === "string" ? rawReferral : (Array.isArray(rawReferral) ? rawReferral[0] : null);

  return (
    <AuthPageShell
      title={t("title")}
      subtitle={t("subtitle")}
      footerNote={
        <>
          {t("footerNote")}{" "}
          <a href="/login" className="text-primary-600 hover:text-primary-700">
            {t("footerAction")}
          </a>
        </>
      }
    >
      <Suspense fallback={<div className="flex justify-center p-8 text-neutral-500">{t("loading")}</div>}>
        <SignupForm defaultRoleChoice={defaultRoleChoice} defaultReferralCode={defaultReferralCode} />
      </Suspense>
    </AuthPageShell>
  );
}
