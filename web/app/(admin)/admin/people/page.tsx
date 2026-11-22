"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import type { VerificationStatus } from "@/lib/api/users";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useIsLargeScreen } from "@/hooks/useIsLargeScreen";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/Modal";
import { PageContainer } from "@/components/PageContainer";
import { portalType } from "@/components/portalType";
import { CollectorsTab } from "./_components/CollectorsTab";
import { HouseholdsTab } from "./_components/HouseholdsTab";
import { DealersPanel } from "../dealers/_components/DealersPanel";
import { DealerDetailPanel } from "../dealers/_components/DealerDetailPanel";
import { GovernmentTab } from "../settings/_components/GovernmentTab";
import { PersonDetailPanel } from "./_components/PersonDetailPanel";

type PeopleTab = "collectors" | "households" | "dealers" | "government";
const TABS: PeopleTab[] = ["collectors", "households", "dealers", "government"];

function PeopleContent() {
  const t = useTranslations("adminPeople");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isLargeScreen = useIsLargeScreen();

  const rawTab = searchParams.get("tab");
  const tab: PeopleTab = TABS.includes(rawTab as PeopleTab) ? (rawTab as PeopleTab) : "collectors";

  const rawStatus = searchParams.get("status");
  const statusFilter: "ALL" | VerificationStatus =
    rawStatus === "PENDING" || rawStatus === "APPROVED" || rawStatus === "REJECTED"
      ? rawStatus
      : "ALL";

  const committedSearch = searchParams.get("search") ?? "";
  const selectedId = searchParams.get("id");
  const [detailRefreshNonce, setDetailRefreshNonce] = React.useState(0);

  const updateUrlParams = React.useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, val] of Object.entries(patch)) {
        if (!val || val === "ALL") {
          next.delete(key);
        } else {
          next.set(key, val);
        }
      }
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // Collectors, households and dealers open an Inspect panel; officers have their own cards.
  const hasSidePanel = isLargeScreen && Boolean(selectedId) && tab !== "government";
  const personKind = tab === "households" ? "household" : "collector";

  return (
    <PageContainer className="py-8 lg:py-10 max-w-7xl">
      <section className={cn(portalType.headerCard, "mb-6")}>
        <div className="relative z-10">
          <h1 className={portalType.pageTitle}>{t("title")}</h1>
          <p className={portalType.pageIntro}>{t("subtitle")}</p>
        </div>
        <div
          role="tablist"
          aria-label={t("title")}
          className="relative z-10 mt-4 inline-flex flex-wrap rounded-full border border-[#DFECE5] bg-white p-1"
        >
          {TABS.map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() =>
                updateUrlParams({
                  tab: key === "collectors" ? null : key,
                  id: null,
                  search: null,
                  status: key !== "collectors" ? null : statusFilter === "ALL" ? null : statusFilter,
                })
              }
              className={cn(
                "min-h-[36px] rounded-full px-4 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:shadow-focus",
                tab === key ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
              )}
            >
              {t(`tabs.${key}`)}
            </button>
          ))}
        </div>
      </section>

      <div
        className={cn(
          hasSidePanel
            ? "lg:grid lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_440px] lg:gap-6 lg:items-start"
            : "",
        )}
      >
        <div role="tabpanel" className="min-w-0">
          {tab === "collectors" ? (
            <CollectorsTab
              statusFilter={statusFilter}
              committedSearch={committedSearch}
              selectedId={selectedId}
              onStatusChange={(nextStatus) => updateUrlParams({ status: nextStatus })}
              onSearchChange={(nextSearch) => updateUrlParams({ search: nextSearch || null })}
              onSelectPerson={(id) => updateUrlParams({ id: selectedId === id ? null : id })}
              onPersonMutated={() => setDetailRefreshNonce((n) => n + 1)}
            />
          ) : tab === "dealers" ? (
            <DealersPanel
              embedded
              selectedId={selectedId}
              onSelect={(id) => updateUrlParams({ id: selectedId === id ? null : id })}
              onMutated={() => setDetailRefreshNonce((n) => n + 1)}
            />
          ) : tab === "government" ? (
            <GovernmentTab accountsOnly />
          ) : (
            <HouseholdsTab
              committedSearch={committedSearch}
              selectedId={selectedId}
              hasSidePanel={hasSidePanel}
              onSearchChange={(nextSearch) => updateUrlParams({ search: nextSearch || null })}
              onSelectPerson={(id) => updateUrlParams({ id: selectedId === id ? null : id })}
              onPersonMutated={() => setDetailRefreshNonce((n) => n + 1)}
            />
          )}
        </div>

        {/* Desktop (lg+) sticky Person Detail panel */}
        {hasSidePanel && selectedId && (
          <aside className="sticky top-6 max-h-[calc(100vh-3rem)] overflow-hidden overflow-y-auto rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
            {tab === "dealers" ? (
              <DealerDetailPanel
                key={`dealer:${selectedId}:${detailRefreshNonce}`}
                dealerId={selectedId}
                onClose={() => updateUrlParams({ id: null })}
              />
            ) : (
              <PersonDetailPanel
                key={`${personKind}:${selectedId}:${detailRefreshNonce}`}
                kind={personKind}
                personId={selectedId}
                showCloseButton
                onClose={() => updateUrlParams({ id: null })}
              />
            )}
          </aside>
        )}
      </div>

      {/* Mobile / Tablet (<1024px) Person Detail modal */}
      {selectedId && !isLargeScreen && tab === "dealers" && (
        <Modal isOpen onClose={() => updateUrlParams({ id: null })} title={t("detail.title")} maxWidthClassName="max-w-2xl">
          <DealerDetailPanel
            key={`dealer:${selectedId}:${detailRefreshNonce}`}
            dealerId={selectedId}
            onClose={() => updateUrlParams({ id: null })}
          />
        </Modal>
      )}
      {selectedId && !isLargeScreen && (tab === "collectors" || tab === "households") && (
        <Modal
          isOpen
          onClose={() => updateUrlParams({ id: null })}
          title={t("detail.title")}
          maxWidthClassName="max-w-2xl"
        >
          <PersonDetailPanel
            key={`${personKind}:${selectedId}:${detailRefreshNonce}`}
            kind={personKind}
            personId={selectedId}
            showCloseButton={false}
            onClose={() => updateUrlParams({ id: null })}
          />
        </Modal>
      )}
    </PageContainer>
  );
}

export default function AdminPeoplePage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });
  const t = useTranslations("adminPeople");

  if (isAuthLoading) {
    return <div className="p-8 text-neutral-600">{t("loading")}</div>;
  }
  if (!user || user.role !== "ADMIN") {
    return null;
  }

  return (
    <React.Suspense fallback={<div className="p-8 text-neutral-600">{t("loading")}</div>}>
      <PeopleContent />
    </React.Suspense>
  );
}
