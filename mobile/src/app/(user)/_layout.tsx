import { router } from "expo-router";
import { CircleUserRound, ClipboardList, House, Plus, Sprout } from "lucide-react-native";

import { RoleTabs } from "@/components/RoleTabs";
import { useT } from "@/i18n/I18nProvider";
import { useLiveChat } from "@/features/chat/hooks";
import { useLiveNotifications } from "@/features/notifications/hooks";

export default function UserLayout() {
  useLiveNotifications();
  useLiveChat();
  const t = useT();

  return (
    <RoleTabs
      onPrimary={() => router.push("/request")}
      items={[
        { name: "home", label: t.tabs.home, icon: House },
        { name: "pickups", label: t.tabs.pickups, icon: ClipboardList },
        { name: "request", label: t.tabs.request, icon: Plus, primary: true },
        { name: "rewards", label: t.tabs.rewards, icon: Sprout },
        { name: "account", label: t.tabs.account, icon: CircleUserRound },
      ]}
    />
  );
}
