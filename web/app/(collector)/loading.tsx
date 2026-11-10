import { CollectorMain } from "@/components/collector/CollectorMain";
import { useTranslations } from "next-intl";

export default function CollectorRouteLoading() {
  const t = useTranslations("collectorShell");
  return (
    <CollectorMain>
      <div role="status" aria-label={t("loading")} className="flex flex-col gap-6 animate-pulse">
        <div className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="h-8 w-[224px] rounded-lg bg-neutral-200" />
            <div className="h-4 w-[280px] max-w-full rounded bg-neutral-100" />
          </div>
          <div className="h-12 w-[180px] rounded-xl bg-neutral-200" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[112px] rounded-2xl border border-neutral-200 bg-white p-5" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-[260px] rounded-2xl border border-neutral-200 bg-white lg:col-span-8" />
          <div className="h-[260px] rounded-2xl border border-neutral-200 bg-white lg:col-span-4" />
        </div>
      </div>
    </CollectorMain>
  );
}
