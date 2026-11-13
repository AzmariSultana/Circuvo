import Image from "next/image";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { NavBar } from "@/components/NavBar";
import { PageContainer } from "@/components/PageContainer";
import { useTranslations } from "next-intl";

export default function NotFound() {
  const t = useTranslations("notFound");
  const tCommon = useTranslations("common");
  return (
    <>
      <NavBar brand={<span className="font-heading text-h4 text-neutral-900 flex items-center">
              <Image src="/images/circuvo.png" alt={tCommon("logoAlt")} width={200} height={40} className="h-6 w-auto rounded-sm mr-2" />
              {tCommon("circuvo")}
            </span>} />
      <PageContainer as="main" className="flex min-h-[60vh] items-center justify-center py-16">
        <Card className="max-w-md text-center">
          <p className="font-heading text-[14px] font-semibold uppercase tracking-wider text-primary-700">404</p>
          <h1 className="mt-2 text-h2 text-neutral-900">{t("title")}</h1>
          <p className="mt-3 text-body-sm text-neutral-500">
            {t("description")}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button href="/">{t("backToHome")}</Button>
          </div>
        </Card>
      </PageContainer>
    </>
  );
}
