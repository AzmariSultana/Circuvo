import { CircleUserRound, History, Inbox, Route, Truck } from "lucide-react-native";

import { RoleTabs } from "@/components/RoleTabs";
import { useLiveChat } from "@/features/chat/hooks";
import { useLiveJobs } from "@/features/jobs/hooks";
import { useLiveNotifications } from "@/features/notifications/hooks";
import { RoleAccentProvider } from "@/theme/ThemeProvider";

function CollectorTabs() {
  useLiveNotifications();
  useLiveJobs();
  useLiveChat();

  return (
    <RoleTabs
      items={[
        { name: "index", label: "Today", icon: Truck },
        { name: "jobs", label: "Jobs", icon: Inbox },
        { name: "route", label: "Route", icon: Route },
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
