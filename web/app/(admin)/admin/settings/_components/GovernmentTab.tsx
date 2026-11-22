"use client";

import * as React from "react";
import Link from "next/link";
import { Building2, KeyRound, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  getGovernmentAccounts,
  createGovernmentAccount,
  resetGovernmentAccountPassword,
  deleteGovernmentAccount,
  getDataSharingSettings,
  updateDataSharingSettings,
  type GovernmentAccount,
  type DataSharingSettings,
} from "@/lib/api/admin";
import { resolveApiError } from "@/lib/apiError";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { InlineConfirm } from "@/components/InlineConfirm";
import { Input } from "@/components/Input";
import { Modal } from "@/components/Modal";
import { cn } from "@/lib/utils";
import { portalType } from "@/components/portalType";
import { formatAdminDateTime } from "../../_lib/format";

type DataSharingField = Exclude<keyof DataSharingSettings, "updatedAt">;
const FOCUS_REFRESH_THROTTLE_MS = 10_000;

interface SharingOptionConfig {
  key: DataSharingField;
  translationKey:
    | "overviewSummary"
    | "wasteAnalysisReport"
    | "hotspotsAndTrends"
    | "collectorDetails"
    | "handovers"
    | "reportsExport";
  adminHref: string;
}

const DATA_SHARING_OPTIONS: SharingOptionConfig[] = [
  {
    key: "showOverviewSummary",
    translationKey: "overviewSummary",
    adminHref: "/admin/analytics",
  },
  {
    key: "showWasteAnalysisReport",
    translationKey: "wasteAnalysisReport",
    adminHref: "/admin/analytics",
  },
  {
    key: "showHotspotsAndTrends",
    translationKey: "hotspotsAndTrends",
    adminHref: "/admin/analytics",
  },
  {
    key: "showCollectorDetails",
    translationKey: "collectorDetails",
    adminHref: "/admin/people?tab=collectors",
  },
  {
    key: "showHandovers",
    translationKey: "handovers",
    adminHref: "/admin/pickups?view=handovers",
  },
  {
    key: "showReportsExport",
    translationKey: "reportsExport",
    adminHref: "/admin/analytics",
  },
];

function CreateAccountModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (account: GovernmentAccount) => void;
}) {
  const t = useTranslations("adminSettings.government");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [cityCorporation, setCityCorporation] = React.useState<"DNCC" | "DSCC">("DNCC");
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const { account } = await createGovernmentAccount({ email, password, cityCorporation });
      onCreated(account);
      onClose();
    } catch (err) {
      setError(resolveApiError(err, tErrors, tFields, t("createModal.errorFallback")));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen onClose={onClose} title={t("createModal.title")}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-body-sm text-neutral-600">{t("createModal.description")}</p>

        {error && <ErrorBanner>{error}</ErrorBanner>}

        <div className="flex flex-col gap-1">
          <label htmlFor="gov-city-select" className="text-label text-neutral-800">
            {t("createModal.cityLabel")}
          </label>
          <select
            id="gov-city-select"
            value={cityCorporation}
            onChange={(e) => setCityCorporation(e.target.value as "DNCC" | "DSCC")}
            className="min-h-[48px] rounded-md border border-neutral-300 px-3 text-body-sm bg-white focus-visible:outline-none focus-visible:shadow-focus"
          >
            <option value="DNCC">{t("cityCorporations.DNCC")}</option>
            <option value="DSCC">{t("cityCorporations.DSCC")}</option>
          </select>
        </div>

        <Input
          label={t("createModal.emailLabel")}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("createModal.emailPlaceholder")}
          className="min-h-[48px]"
          required
        />
        <Input
          label={t("createModal.passwordLabel")}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          helperText={t("createModal.passwordHelper")}
          className="min-h-[48px]"
          minLength={8}
          required
        />

        <div className="flex justify-end gap-3 mt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting} className="min-h-[40px] rounded-full">
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={isSubmitting} className="min-h-[48px]">
            {isSubmitting ? t("createModal.submitting") : t("createModal.submit")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPasswordModal({
  account,
  onClose,
  onReset,
}: {
  account: GovernmentAccount;
  onClose: () => void;
  onReset: (accountId: string) => void;
}) {
  const t = useTranslations("adminSettings.government");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await resetGovernmentAccountPassword(account.id, password);
      onReset(account.id);
      onClose();
    } catch (err) {
      setError(resolveApiError(err, tErrors, tFields, t("resetModal.errorFallback")));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen onClose={onClose} title={t("resetModal.title")}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-body-sm text-neutral-600">
          {t("resetModal.description", { name: account.fullName })}
        </p>

        {error && <ErrorBanner>{error}</ErrorBanner>}

        <Input
          label={t("resetModal.passwordLabel")}
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          helperText={t("resetModal.passwordHelper")}
          className="min-h-[48px]"
          minLength={8}
          required
          autoFocus
        />

        <div className="flex justify-end gap-3 mt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting} className="min-h-[48px]">
            {t("cancel")}
          </Button>
          <Button type="submit" disabled={isSubmitting} className="min-h-[40px] rounded-full bg-[#147D64] hover:bg-[#0F6550]">
            {isSubmitting ? t("resetModal.submitting") : t("resetModal.submit")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function GovernmentAccountRow({
  account,
  onDeleted,
  onOpenReset,
}: {
  account: GovernmentAccount;
  onDeleted: (id: string) => void;
  onOpenReset: (account: GovernmentAccount) => void;
}) {
  const t = useTranslations("adminSettings.government");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const [confirming, setConfirming] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const deleteTriggerRef = React.useRef<HTMLButtonElement | HTMLAnchorElement>(null);

  async function handleDelete() {
    setError(null);
    setIsDeleting(true);
    try {
      await deleteGovernmentAccount(account.id);
      onDeleted(account.id);
    } catch (err) {
      setError(resolveApiError(err, tErrors, tFields, t("deleteError")));
      setIsDeleting(false);
      setConfirming(false);
    }
  }

  const cityLabel = t(`cityCorporations.${account.cityCorporation}` as Parameters<typeof t>[0]);
  return (
    <li className="px-5 py-3.5 sm:px-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2">
            <span className="text-body-sm font-semibold text-neutral-900">{account.fullName}</span>
            {account.mustChangePassword && (
              <span className="rounded-full bg-warning-50 px-2 py-0.5 text-caption font-semibold text-warning-700">{t("awaitingFirstLogin")}</span>
            )}
          </p>
          <p className="truncate text-caption text-neutral-500">
            {account.email}
            {cityLabel !== account.fullName && <> · {cityLabel}</>}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1">
          <button type="button" onClick={() => onOpenReset(account)} className={cn("inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-body-sm font-semibold transition-colors disabled:opacity-50", "text-[#147D64] hover:bg-[#F4FBF7]")}>
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            {t("resetPasswordButton")}
          </button>
          <InlineConfirm
            confirming={confirming}
            isConfirmPending={isDeleting}
            message={t("deleteConfirmMessage", { name: account.fullName })}
            confirmLabel={t("deleteButton")}
            cancelLabel={t("cancel")}
            buttonSize="sm"
            buttonClassName="min-h-[34px] rounded-full"
            onConfirm={handleDelete}
            onCancel={() => setConfirming(false)}
            triggerRef={deleteTriggerRef}
            trigger={
              <button
                ref={deleteTriggerRef as React.Ref<HTMLButtonElement>}
                type="button"
                onClick={() => setConfirming(true)}
                className={cn("inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-body-sm font-semibold transition-colors disabled:opacity-50", "text-error-700 hover:bg-error-50")}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {t("deleteButton")}
              </button>
            }
          />
        </div>
      </div>
      {error && <ErrorBanner className="mt-2">{error}</ErrorBanner>}
    </li>
  );
}

/** accountsOnly: just the government officer accounts (People page); Settings shows data sharing too. */
export function GovernmentTab({ accountsOnly = false }: { accountsOnly?: boolean } = {}) {
  const locale = useLocale();
  const t = useTranslations("adminSettings.government");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const [settings, setSettings] = React.useState<DataSharingSettings | null>(null);
  const [settingsLoadError, setSettingsLoadError] = React.useState<string | null>(null);
  const [settingsSaveError, setSettingsSaveError] = React.useState<string | null>(null);
  const [savingField, setSavingField] = React.useState<DataSharingField | null>(null);

  const [accounts, setAccounts] = React.useState<GovernmentAccount[] | null>(null);
  const [accountsError, setAccountsError] = React.useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [resetTarget, setResetTarget] = React.useState<GovernmentAccount | null>(null);

  const requestCounterRef = React.useRef(0);
  const lastFetchedAtRef = React.useRef(0);

  const refreshAll = React.useCallback(async () => {
    const requestId = ++requestCounterRef.current;
    setIsRefreshing(true);
    try {
      const [settingsRes, accountsRes] = await Promise.all([
        getDataSharingSettings(),
        getGovernmentAccounts(),
      ]);
      if (requestId !== requestCounterRef.current) return;
      setSettings(settingsRes.settings);
      setAccounts(accountsRes.accounts);
      setSettingsLoadError(null);
      setAccountsError(null);
      lastFetchedAtRef.current = Date.now();
    } catch {
      if (requestId !== requestCounterRef.current) return;
      setAccountsError(t("loadError"));
    } finally {
      if (requestId === requestCounterRef.current) {
        setIsRefreshing(false);
      }
    }
  }, [t]);

  React.useEffect(() => {
    let cancelled = false;
    const requestId = ++requestCounterRef.current;

    Promise.all([
      getDataSharingSettings()
        .then((res) => {
          if (cancelled || requestId !== requestCounterRef.current) return;
          setSettings(res.settings);
          setSettingsLoadError(null);
        })
        .catch(() => {
          if (cancelled || requestId !== requestCounterRef.current) return;
          setSettingsLoadError(t("dataSharing.loadError"));
        }),
      getGovernmentAccounts()
        .then((res) => {
          if (cancelled || requestId !== requestCounterRef.current) return;
          setAccounts(res.accounts);
          setAccountsError(null);
        })
        .catch(() => {
          if (cancelled || requestId !== requestCounterRef.current) return;
          setAccounts([]);
          setAccountsError(t("loadError"));
        }),
    ]).finally(() => {
      if (!cancelled && requestId === requestCounterRef.current) {
        lastFetchedAtRef.current = Date.now();
      }
    });

    return () => {
      cancelled = true;
    };
  }, [t]);

  React.useEffect(() => {
    const refreshIfStale = () => {
      if (isCreateOpen || resetTarget !== null) return;
      if (Date.now() - lastFetchedAtRef.current < FOCUS_REFRESH_THROTTLE_MS) return;
      void refreshAll();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") refreshIfStale();
    };

    window.addEventListener("focus", refreshIfStale);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", refreshIfStale);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isCreateOpen, resetTarget, refreshAll]);

  async function handleToggle(field: DataSharingField) {
    if (!settings || savingField === field) return;
    const nextValue = !settings[field];
    const previous = settings;
    setSettingsSaveError(null);
    setSavingField(field);
    setSettings({ ...settings, [field]: nextValue });
    try {
      const { settings: updated } = await updateDataSharingSettings({ [field]: nextValue });
      setSettings(updated);
    } catch (err) {
      setSettings(previous);
      setSettingsSaveError(resolveApiError(err, tErrors, tFields, t("dataSharing.saveError")));
    } finally {
      setSavingField(null);
    }
  }

  const SECTION = "overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm";
  return (
    <div className="space-y-6">
      {!accountsOnly && (
        <section className={SECTION}>
          <div className="flex flex-col gap-1 px-5 pt-5 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-6 sm:pt-6">
            <div className="min-w-0">
              <h2 className={portalType.sectionTitle}>{t("dataSharing.title")}</h2>
              <p className={portalType.sectionIntro}>{t("dataSharing.subtitle")}</p>
            </div>
            {settings?.updatedAt && (
              <span className="shrink-0 text-caption text-neutral-400">
                {t("dataSharing.lastUpdated", { date: formatAdminDateTime(settings.updatedAt, locale) })}
              </span>
            )}
          </div>
          <div className="px-5 sm:px-6">
            {settingsLoadError && <ErrorBanner className="mt-3">{settingsLoadError}</ErrorBanner>}
            {settingsSaveError && <ErrorBanner className="mt-3">{settingsSaveError}</ErrorBanner>}
          </div>
          {!settings ? (
            <p className="px-5 py-6 text-body-sm text-neutral-500 sm:px-6" role="status">{t("dataSharing.loading")}</p>
          ) : (
            <ul className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
              {DATA_SHARING_OPTIONS.map(({ key, translationKey, adminHref }) => {
                const isEnabled = settings[key];
                const isSaving = savingField === key;
                const label = t(`dataSharing.${translationKey}.label` as Parameters<typeof t>[0]);
                const description = t(`dataSharing.${translationKey}.description` as Parameters<typeof t>[0]);
                return (
                  <li key={key} className={cn("flex items-center justify-between gap-4 px-5 py-3.5 sm:px-6", isSaving && "opacity-70")}>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className={cn("text-body-sm font-semibold", isEnabled ? "text-neutral-900" : "text-neutral-500")}>{label}</span>
                        {!isEnabled && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-caption font-semibold text-neutral-500">{t("dataSharing.hiddenBadge")}</span>}
                      </p>
                      <p className="text-caption text-neutral-500">
                        {description}{" "}
                        <Link href={adminHref} className="whitespace-nowrap font-semibold text-[#147D64] hover:underline">
                          {t("dataSharing.viewInAdmin")}
                        </Link>
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isEnabled}
                      aria-label={label}
                      disabled={isSaving}
                      onClick={() => void handleToggle(key)}
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors focus:outline-none focus-visible:shadow-focus",
                        isEnabled ? "bg-[#147D64]" : "bg-neutral-300",
                        isSaving ? "cursor-wait" : "cursor-pointer",
                      )}
                    >
                      <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform", isEnabled ? "translate-x-5" : "translate-x-0")} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <section className={SECTION}>
        <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <h2 className={portalType.sectionTitle}>{t("title")}</h2>
            <p className={portalType.sectionIntro}>{t("subtitle")}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={isRefreshing}
              aria-label={t("refresh")}
              title={t("refresh")}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
            >
              <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white hover:bg-[#0F6550]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("createAccount")}
            </button>
          </div>
        </div>
        <div className="px-5 sm:px-6">{accountsError && <ErrorBanner className="mt-3">{accountsError}</ErrorBanner>}</div>
        {accounts === null ? (
          <p className="px-5 py-6 text-body-sm text-neutral-500 sm:px-6">{t("loadingAccounts")}</p>
        ) : accounts.length === 0 ? (
          <p className="flex items-center gap-3 px-5 py-6 text-body-sm text-neutral-600 sm:px-6">
            <Building2 className="h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />
            {t("emptyAccounts")}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100">
            {accounts.map((account) => (
              <GovernmentAccountRow
                key={account.id}
                account={account}
                onDeleted={(id) => setAccounts((prev) => prev?.filter((item) => item.id !== id) ?? null)}
                onOpenReset={(acc) => setResetTarget(acc)}
              />
            ))}
          </ul>
        )}
      </section>

      {isCreateOpen && (
        <CreateAccountModal
          onClose={() => setIsCreateOpen(false)}
          onCreated={(account) => setAccounts((prev) => [account, ...(prev ?? [])])}
        />
      )}

      {resetTarget && (
        <ResetPasswordModal
          account={resetTarget}
          onClose={() => setResetTarget(null)}
          onReset={(id) =>
            setAccounts((prev) =>
              prev?.map((item) => (item.id === id ? { ...item, mustChangePassword: true } : item)) ?? null,
            )
          }
        />
      )}
    </div>
  );
}
