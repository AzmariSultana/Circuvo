"use client";

import * as React from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/Button";
import { CollectorMain } from "@/components/collector/CollectorMain";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useTranslations } from "next-intl";
import { portalType } from "@/components/portalType";

export default function CollectorRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("collectorShell");

  React.useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      console.error(error);
    }
  }, [error]);

  return (
    <CollectorMain className="min-h-[60vh] items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-error-500/20 bg-error-50 text-error-700">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className={portalType.pageTitle}>{t("error.title")}</h1>
        <p className="mt-2 text-body-sm text-neutral-600">
          {t("error.description")}
        </p>
        <ErrorBanner className="mt-4 text-left">
          {t("error.banner")}
        </ErrorBanner>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button
            onClick={() => reset()}
            className="min-h-[48px] rounded-xl bg-role-collector-700 hover:bg-role-collector-900 text-white border-0"
          >
            {t("error.tryAgain")}
          </Button>
          <Button variant="secondary" href="/" className="min-h-[48px] rounded-xl">
            {t("error.backToHomepage")}
          </Button>
        </div>
      </div>
    </CollectorMain>
  );
}
