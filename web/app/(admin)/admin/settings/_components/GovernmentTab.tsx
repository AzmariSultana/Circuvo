"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Building2, KeyRound, Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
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
import { StatusPill } from "@/components/StatusPill";
import { cn } from "@/lib/utils";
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
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting} className="min-h-[48px]">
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
          <Button type="submit" disabled={isSubmitting} className="min-h-[48px]">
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

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-3 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-role-admin-50 text-role-admin-700">
            <Building2 className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-body font-semibold text-neutral-900 truncate">{account.fullName}</p>
            <p className="text-body-sm text-neutral-600 truncate">{account.email}</p>
            <p className="text-caption font-semibold uppercase text-role-admin-700 mt-1">
              {t(`cityCorporations.${account.cityCorporation}` as Parameters<typeof t>[0])}
            </p>
          </div>
        </div>

        {account.mustChangePassword && (
          <StatusPill tone="warning">{t("awaitingFirstLogin")}</StatusPill>
        )}
      </div>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="secondary"
          onClick={() => onOpenReset(account)}
          className="min-h-[48px]"
        >
          <KeyRound className="w-4 h-4" aria-hidden="true" />
          <span>{t("resetPasswordButton")}</span>
        </Button>

        <InlineConfirm
          confirming={confirming}
          isConfirmPending={isDeleting}
          message={t("deleteConfirmMessage", { name: account.fullName })}
          confirmLabel={t("deleteButton")}
          cancelLabel={t("cancel")}
          buttonSize="md"
          buttonClassName="min-h-[48px]"
          onConfirm={handleDelete}
          onCancel={() => setConfirming(false)}
          triggerRef={deleteTriggerRef}
          trigger={
            <Button
              ref={deleteTriggerRef}
              variant="destructive"
              onClick={() => setConfirming(true)}
              className="min-h-[48px]"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>{t("deleteButton")}</span>
            </Button>
          }
        />
      </div>
    </div>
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

  return (
    <div className="space-y-8">
      {!accountsOnly && (
      <section className="rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
        <div className="border-b border-neutral-200 bg-neutral-50 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-role-admin-50 text-role-admin-700">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-h4 font-semibold text-neutral-900">{t("dataSharing.title")}</h2>
              <p className="text-body-sm text-neutral-600 mt-1">{t("dataSharing.subtitle")}</p>
            </div>
          </div>
          {settings?.updatedAt && (
            <span className="text-caption font-medium text-neutral-600 shrink-0">
              {t("dataSharing.lastUpdated", {
                date: formatAdminDateTime(settings.updatedAt, locale),
              })}
            </span>
          )}
        </div>

        <div className="p-5 space-y-4">
          {settingsLoadError && <ErrorBanner>{settingsLoadError}</ErrorBanner>}
          {settingsSaveError && <ErrorBanner>{settingsSaveError}</ErrorBanner>}

          {!settings ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse" role="status" aria-label={t("dataSharing.loading")}>
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-[136px] rounded-2xl border border-neutral-200 bg-neutral-50 p-4" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {DATA_SHARING_OPTIONS.map(({ key, translationKey, adminHref }) => {
                const isEnabled = settings[key];
                const isSaving = savingField === key;
                const label = t(`dataSharing.${translationKey}.label` as Parameters<typeof t>[0]);
                const description = t(`dataSharing.${translationKey}.description` as Parameters<typeof t>[0]);
                return (
                  <div
                    key={key}
                    className={cn(
                      "flex flex-col justify-between gap-4 rounded-2xl border p-4 transition-colors",
                      isEnabled
                        ? "border-neutral-200 bg-white"
                        : "border-neutral-200 bg-neutral-50",
                      isSaving && "opacity-75",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-body-sm font-semibold text-neutral-900">{label}</h3>
                          <StatusPill tone={isEnabled ? "success" : "neutral"}>
                            {isEnabled ? t("dataSharing.sharedBadge") : t("dataSharing.hiddenBadge")}
                          </StatusPill>
                        </div>
                        <p className="text-caption text-neutral-600 mt-2 leading-relaxed">{description}</p>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={isEnabled}
                        aria-label={label}
                        disabled={isSaving}
                        onClick={() => void handleToggle(key)}
                        className={cn(
                          "relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border p-1 transition-colors focus:outline-none focus-visible:shadow-focus",
                          isEnabled
                            ? "border-role-admin-700 bg-role-admin-700"
                            : "border-neutral-300 bg-neutral-200",
                          isSaving ? "cursor-wait" : "cursor-pointer",
                        )}
                      >
                        <span
                          className={cn(
                            "inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform",
                            isEnabled ? "translate-x-6" : "translate-x-0",
                          )}
                        />
                      </button>
                    </div>

                    <div className="flex items-center justify-end border-t border-neutral-100 pt-3">
                      <Link
                        href={adminHref}
                        className="inline-flex min-h-[36px] items-center gap-1 text-caption font-semibold text-role-admin-700 hover:underline focus:outline-none focus-visible:shadow-focus rounded"
                      >
                        <span>{t("dataSharing.viewInAdmin")}</span>
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
      )}

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-h4 font-semibold text-neutral-900">{t("title")}</h2>
            <p className="text-body-sm text-neutral-600 mt-1">{t("subtitle")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={() => void refreshAll()}
              disabled={isRefreshing}
              className="min-h-[48px]"
            >
              <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} aria-hidden="true" />
              <span>{isRefreshing ? t("refreshing") : t("refresh")}</span>
            </Button>
            <Button onClick={() => setIsCreateOpen(true)} className="min-h-[48px]">
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{t("createAccount")}</span>
            </Button>
          </div>
        </div>

        {accountsError && <ErrorBanner>{accountsError}</ErrorBanner>}

        {accounts === null ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-body-sm text-neutral-600">
            {t("loadingAccounts")}
          </div>
        ) : accounts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 py-12 px-4 text-center">
            <Building2 className="w-10 h-10 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
            <p className="text-body-sm text-neutral-600">{t("emptyAccounts")}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {accounts.map((account) => (
              <GovernmentAccountRow
                key={account.id}
                account={account}
                onDeleted={(id) => setAccounts((prev) => prev?.filter((item) => item.id !== id) ?? null)}
                onOpenReset={(acc) => setResetTarget(acc)}
              />
            ))}
          </div>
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
