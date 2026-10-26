import { CircleUserRound, History, Inbox, Truck } from "lucide-react-native";

import { RoleTabs } from "@/components/RoleTabs";
import { useLiveJobs } from "@/features/jobs/hooks";
import { useLiveNotifications } from "@/features/notifications/hooks";
import { RoleAccentProvider } from "@/theme/ThemeProvider";

function CollectorTabs() {
  useLiveNotifications();
  useLiveJobs();

  return (
    <RoleTabs
      items={[
        { name: "index", label: "Today", icon: Truck },
        { name: "jobs", label: "Jobs", icon: Inbox },
        { name: "history", label: "History", icon: History },
        { name: "account", label: "Account", icon: CircleUserRound },
      ]}
    />
  );
}

export default function CollectorLayout() {
  return (
    <RoleAccentProvider role="collector">
      <CollectorTabs />
    </RoleAccentProvider>
  );
}
