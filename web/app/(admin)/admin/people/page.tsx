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
import { PageHeader } from "@/components/PageHeader";
import { CollectorsTab } from "./_components/CollectorsTab";
import { HouseholdsTab } from "./_components/HouseholdsTab";
import { DealersPanel } from "../dealers/_components/DealersPanel";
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

  // Only collectors and households open the person panel; dealers and officers have their own cards.
  const hasSidePanel = isLargeScreen && Boolean(selectedId) && (tab === "collectors" || tab === "households");
  const personKind = tab === "households" ? "household" : "collector";

  return (
    <PageContainer className="py-8 lg:py-10 max-w-7xl">
      <div className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-7 shadow-[0_8px_28px_rgba(11,36,24,0.06)] flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="max-w-2xl">
          <PageHeader title={t("title")} subtitle={t("subtitle")} className="mb-0" />
        </div>
        <div
          role="tablist"
          aria-label={t("title")}
          className="inline-flex flex-wrap gap-1 rounded-xl border border-[#D4ECE0] bg-white p-1 shadow-sm"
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
                "min-h-[48px] rounded-lg px-5 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:shadow-focus",
                tab === key ? "bg-role-admin-700 text-white" : "text-neutral-700 hover:bg-neutral-50",
              )}
            >
              {t(`tabs.${key}`)}
            </button>
          ))}
        </div>
      </div>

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
            <DealersPanel embedded />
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
          <aside className="sticky top-6 rounded-xl border border-neutral-200 bg-white overflow-hidden max-h-[calc(100vh-3rem)] overflow-y-auto">
            <PersonDetailPanel
              key={`${personKind}:${selectedId}:${detailRefreshNonce}`}
              kind={personKind}
              personId={selectedId}
              showCloseButton
              onClose={() => updateUrlParams({ id: null })}
            />
          </aside>
        )}
      </div>

      {/* Mobile / Tablet (<1024px) Person Detail modal */}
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
