"use client";

import { Card } from "@/components/Card";
import { PageContainer } from "@/components/PageContainer";
import { useTranslations } from "next-intl";

export default function CollectorRouteLoading() {
  const t = useTranslations("collectorShell");
  return (
    <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
      <Card className="w-full max-w-md text-center">
        <p className="text-body-sm text-neutral-500">{t("loading")}</p>
      </Card>
    </PageContainer>
  );
}
