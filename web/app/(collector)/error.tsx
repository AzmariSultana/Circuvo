"use client";

import * as React from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageContainer } from "@/components/PageContainer";
import { useTranslations } from "next-intl";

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
    <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
      <Card className="w-full max-w-md text-center">
        <h1 className="text-h2 text-neutral-900">{t("error.title")}</h1>
        <p className="mt-3 text-body-sm text-neutral-500">
          {t("error.description")}
        </p>
        <ErrorBanner className="mt-4 text-left">
          {t("error.banner")}
        </ErrorBanner>
        <div className="mt-6 flex justify-center gap-3">
          <Button onClick={() => reset()}>{t("error.tryAgain")}</Button>
          <Button variant="secondary" href="/">
            {t("error.backToHomepage")}
          </Button>
        </div>
      </Card>
    </PageContainer>
  );
}
