import { CircleUserRound, History, Inbox, Route, Truck } from "lucide-react-native";

import { RoleTabs } from "@/components/RoleTabs";
import { useT } from "@/i18n/I18nProvider";
import { useLiveChat } from "@/features/chat/hooks";
import { useLiveJobs } from "@/features/jobs/hooks";
import { useLiveNotifications } from "@/features/notifications/hooks";
import { RoleAccentProvider } from "@/theme/ThemeProvider";
import { AccountLockScreen } from "@/features/jobs/components/AccountLockScreen";
import { useIsVerifiedCollector } from "@/features/jobs/components/VerificationBanner";

function CollectorTabs() {
  useLiveNotifications();
  useLiveJobs();
  useLiveChat();
  const t = useT();

  return (
    <RoleTabs
      items={[
        { name: "index", label: t.tabs.today, icon: Truck },
        { name: "jobs", label: t.tabs.jobs, icon: Inbox },
        { name: "route", label: t.tabs.route, icon: Route },
        { name: "history", label: t.tabs.history, icon: History },
        { name: "account", label: t.tabs.account, icon: CircleUserRound },
      ]}
    />
  );
}

export default function CollectorLayout() {
  // Locked until an admin approves the account (or approves changed details).
  const verified = useIsVerifiedCollector();
  return (
    <RoleAccentProvider role="collector">
      {verified === false ? <AccountLockScreen /> : <CollectorTabs />}
    </RoleAccentProvider>
  );
}
