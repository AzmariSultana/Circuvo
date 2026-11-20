"use client";

import * as React from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageContainer } from "@/components/PageContainer";
import { useTranslations } from "next-intl";
import { portalType } from "@/components/portalType";

export default function UserRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("userErrorPage");

  React.useEffect(() => {
    if (process.env.NODE_ENV !== "production") {
      console.error(error);
    }
  }, [error]);

  return (
    <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
      <Card className="w-full max-w-md text-center">
        <h1 className={portalType.pageTitle}>{t("title")}</h1>
        <p className="mt-3 text-body-lg text-neutral-600">
          {t("description")}
        </p>
        <ErrorBanner className="mt-4 text-left">
          {t("genericError")}
        </ErrorBanner>
        <div className="mt-6 flex justify-center gap-3">
          <Button onClick={() => reset()}>{t("tryAgain")}</Button>
          <Button variant="secondary" href="/">
            {t("backHome")}
          </Button>
        </div>
      </Card>
    </PageContainer>
  );
}
