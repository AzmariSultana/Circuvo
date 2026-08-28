"use client";

import * as React from "react";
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
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { PageHeader } from "@/components/PageHeader";
import { PageContainer } from "@/components/PageContainer";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Input } from "@/components/Input";
import { InlineConfirm } from "@/components/InlineConfirm";
import { Modal } from "@/components/Modal";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { AuthApiError } from "@/lib/api/auth";
import { Building2, Plus, Trash2, KeyRound, ShieldCheck } from "lucide-react";

type DataSharingField = Exclude<keyof DataSharingSettings, "updatedAt">;

const DATA_SHARING_FIELDS: { key: DataSharingField; label: string; description: string }[] = [
  {
    key: "showCollectorPersonalDetails",
    label: "Collector personal details",
    description:
      "Name, email, phone, NID, vehicle type/number, driving license, city corporation, and service area (area, address, radius).",
  },
  { key: "showCompletedPickups", label: "Completed pickups", description: "Total number of completed pickups." },
  { key: "showCurrentStock", label: "Current stock on hand", description: "Weight currently held before handover, in kg." },
  {
    key: "handoversEnabled",
    label: "Handover",
    description:
      "A full feature switch, not just a display toggle — while off, collectors can't submit a handover request and government can't accept or reject one. Also hides handover counts from the collector directory.",
  },
  { key: "showCollectorStatus", label: "Active/Inactive status", description: "Whether the collector account is banned." },
  {
    key: "showWasteAnalysisReport",
    label: "Waste Analysis Report",
    description:
      "The government \"Waste analysis\" page as a whole — category breakdown and sustainability report (recyclables, completed/processing/cancelled pickups, green points), scoped to their own city corporation. Off hides the page's data entirely; supersedes the old per-collector \"total waste collected\" column.",
  },
];

function DataSharingSettingsCard() {
  const [settings, setSettings] = React.useState<DataSharingSettings | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [savingField, setSavingField] = React.useState<DataSharingField | null>(null);

  React.useEffect(() => {
    getDataSharingSettings()
      .then(({ settings }) => setSettings(settings))
      .catch(() => setLoadError("Couldn't load data sharing settings."));
  }, []);

  async function handleToggle(field: DataSharingField, checked: boolean) {
    if (!settings) return;
    const previous = settings;
    setSaveError(null);
    setSavingField(field);
    setSettings({ ...settings, [field]: checked });
    try {
      const { settings: updated } = await updateDataSharingSettings({ [field]: checked });
      setSettings(updated);
    } catch (err) {
      setSettings(previous);
      setSaveError(err instanceof AuthApiError ? err.message : "Couldn't save that change. Try again.");
    } finally {
      setSavingField(null);
    }
  }

  return (
    <Card className="p-0 bg-white rounded-2xl shadow-sm border border-neutral-100 overflow-hidden mb-8">
      <div className="p-6 md:p-8 border-b border-neutral-100 flex items-center gap-3 bg-neutral-50/50">
        <div className="p-2 bg-primary-50 text-primary-600 rounded-lg">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-neutral-900">Data Shared with Government Accounts</h3>
          <p className="text-body-sm text-neutral-500 mt-0.5">
            Control which collector fields appear on the government collector directory and handover history.
            Applies to every government/city corporation account.
          </p>
        </div>
      </div>

      <div className="p-6 md:p-8">
        {loadError && <ErrorBanner className="mb-4">{loadError}</ErrorBanner>}
        {saveError && <ErrorBanner className="mb-4">{saveError}</ErrorBanner>}

        {!settings ? (
          <p className="text-body-sm text-neutral-500">Loading settings…</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {DATA_SHARING_FIELDS.map(({ key, label, description }) => (
              <label
                key={key}
                className="flex items-start gap-3 p-3 rounded-xl border border-neutral-200 hover:bg-neutral-50 transition-colors cursor-pointer"
              >
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 accent-primary-600 rounded shrink-0"
                  checked={settings[key]}
                  disabled={savingField === key}
                  onChange={(e) => void handleToggle(key, e.target.checked)}
                />
                <span>
                  <span className="block text-body-sm font-bold text-neutral-900">{label}</span>
                  <span className="block text-caption text-neutral-500 mt-0.5">{description}</span>
                </span>
              </label>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

const CITY_CORPORATION_LABELS: Record<GovernmentAccount["cityCorporation"], string> = {
  DNCC: "Dhaka North City Corporation",
  DSCC: "Dhaka South City Corporation",
};

function CreateAccountModal({
  isOpen,
  onClose,
  onCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (account: GovernmentAccount) => void;
}) {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [cityCorporation, setCityCorporation] = React.useState<"DNCC" | "DSCC">("DNCC");
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setEmail("");
      setPassword("");
      setCityCorporation("DNCC");
      setError(null);
    }
  }, [isOpen]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const { account } = await createGovernmentAccount({ email, password, cityCorporation });
      onCreated(account);
      onClose();
    } catch (err) {
      setError(err instanceof AuthApiError ? err.message : "Couldn't create the account. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Government Account">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-body-sm text-neutral-500">
          Set an email and initial password for the city corporation office. They&apos;ll be required to
          change this password the first time they log in.
        </p>

        {error && <ErrorBanner>{error}</ErrorBanner>}

        <div className="flex flex-col gap-1">
          <label className="text-label text-neutral-800">City corporation</label>
          <select
            value={cityCorporation}
            onChange={(e) => setCityCorporation(e.target.value as "DNCC" | "DSCC")}
            className="h-10 rounded-md border border-neutral-300 px-3 text-body-sm bg-white focus-visible:outline-none focus-visible:shadow-focus"
          >
            <option value="DNCC">Dhaka North City Corporation</option>
            <option value="DSCC">Dhaka South City Corporation</option>
          </select>
        </div>

        <Input
          label="Official email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="name@gov.bd"
          required
        />
        <Input
          label="Initial password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          helperText="At least 8 characters. Share this with the city corporation office directly."
          minLength={8}
          required
        />

        <div className="flex justify-end gap-3 mt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating..." : "Create account"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPasswordModal({
  account,
  isOpen,
  onClose,
  onReset,
}: {
  account: GovernmentAccount;
  isOpen: boolean;
  onClose: () => void;
  onReset: () => void;
}) {
  const [password, setPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setPassword("");
      setError(null);
    }
  }, [isOpen]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await resetGovernmentAccountPassword(account.id, password);
      onReset();
      onClose();
    } catch (err) {
      setError(err instanceof AuthApiError ? err.message : "Couldn't reset the password. Try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Reset Password">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <p className="text-body-sm text-neutral-500">
          Set a new password for <strong className="font-semibold text-neutral-800">{account.fullName}</strong>.
          Every existing session is signed out, and they&apos;ll be required to change this password again the
          next time they log in.
        </p>

        {error && <ErrorBanner>{error}</ErrorBanner>}

        <Input
          label="New initial password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          helperText="At least 8 characters. Share this with the city corporation office directly."
          minLength={8}
          required
          autoFocus
        />

        <div className="flex justify-end gap-3 mt-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Resetting..." : "Reset password"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function GovernmentAccountRow({
  account,
  onDeleted,
  onPasswordReset,
}: {
  account: GovernmentAccount;
  onDeleted: (id: string) => void;
  onPasswordReset: (id: string) => void;
}) {
  const [confirming, setConfirming] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [isResetOpen, setIsResetOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const deleteTriggerRef = React.useRef<HTMLButtonElement | HTMLAnchorElement>(null);

  async function handleDelete() {
    setError(null);
    setIsDeleting(true);
    try {
      await deleteGovernmentAccount(account.id);
      onDeleted(account.id);
    } catch (err) {
      setError(err instanceof AuthApiError ? err.message : "Couldn't delete the account. Try again.");
      setIsDeleting(false);
      setConfirming(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-primary-50 text-primary-600 shrink-0">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-neutral-900 truncate">{account.fullName}</p>
            <p className="text-body-sm text-neutral-500 truncate">{account.email}</p>
            <p className="text-caption text-primary-600 font-semibold uppercase tracking-wider mt-1">
              {CITY_CORPORATION_LABELS[account.cityCorporation]}
            </p>
          </div>
        </div>

        {account.mustChangePassword && (
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider bg-warning-50 text-warning-700 px-2 py-1 rounded-full">
            Awaiting first login
          </span>
        )}
      </div>

      {error && <ErrorBanner>{error}</ErrorBanner>}

      <div className="flex justify-end gap-3">
        <Button variant="secondary" size="sm" onClick={() => setIsResetOpen(true)}>
          <KeyRound className="w-4 h-4" /> Reset Password
        </Button>
        <InlineConfirm
          confirming={confirming}
          isConfirmPending={isDeleting}
          message={`Delete ${account.fullName}'s account? This can't be undone. If they just forgot their password, use "Reset Password" instead — it keeps the account and forces a fresh one-time password change.`}
          confirmLabel="Delete"
          cancelLabel="Cancel"
          onConfirm={handleDelete}
          onCancel={() => setConfirming(false)}
          triggerRef={deleteTriggerRef}
          trigger={
            <Button
              ref={deleteTriggerRef}
              variant="destructive"
              size="sm"
              onClick={() => setConfirming(true)}
            >
              <Trash2 className="w-4 h-4" /> Delete
            </Button>
          }
        />
      </div>

      <ResetPasswordModal
        account={account}
        isOpen={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        onReset={() => onPasswordReset(account.id)}
      />
    </Card>
  );
}

export default function AdminGovernmentAccountsPage() {
  const { isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });

  const [accounts, setAccounts] = React.useState<GovernmentAccount[] | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);

  const loadAccounts = React.useCallback(() => {
    setLoadError(null);
    getGovernmentAccounts()
      .then(({ accounts }) => setAccounts(accounts))
      .catch(() => setLoadError("Couldn't load government accounts."));
  }, []);

  React.useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const isLoading = isAuthLoading || accounts === null;

  return (
    <PageContainer className="py-8 lg:py-10 max-w-4xl">
      <div className="flex items-center justify-between mb-8 gap-4">
        <PageHeader
          title="Government Accounts"
          subtitle="Create and manage login access for city corporation offices."
          className="mb-0"
        />
        <Button onClick={() => setIsCreateOpen(true)} className="shrink-0">
          <Plus className="w-4 h-4" /> Create Account
        </Button>
      </div>

      <DataSharingSettingsCard />

      {loadError && <ErrorBanner className="mb-6">{loadError}</ErrorBanner>}

      {isLoading ? (
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 border-4 border-neutral-200 border-t-primary-500 rounded-full animate-spin" />
        </div>
      ) : accounts.length === 0 ? (
        <Card className="text-center py-16">
          <Building2 className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
          <p className="text-body-sm text-neutral-500">No government accounts yet.</p>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {accounts.map((account) => (
            <GovernmentAccountRow
              key={account.id}
              account={account}
              onDeleted={(id) => setAccounts((prev) => prev?.filter((a) => a.id !== id) ?? null)}
              onPasswordReset={(id) =>
                setAccounts((prev) => prev?.map((a) => (a.id === id ? { ...a, mustChangePassword: true } : a)) ?? null)
              }
            />
          ))}
        </div>
      )}

      <CreateAccountModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={(account) => setAccounts((prev) => [account, ...(prev ?? [])])}
      />
    </PageContainer>
  );
}
