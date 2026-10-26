import { router } from "expo-router";
import { CircleUserRound, ClipboardList, House, Plus, Sprout } from "lucide-react-native";

import { RoleTabs } from "@/components/RoleTabs";
import { useLiveNotifications } from "@/features/notifications/hooks";

export default function UserLayout() {
  useLiveNotifications();

  return (
    <RoleTabs
      onPrimary={() => router.push("/request")}
      items={[
        { name: "home", label: "Home", icon: House },
        { name: "pickups", label: "Pickups", icon: ClipboardList },
        { name: "request", label: "Request a pickup", icon: Plus, primary: true },
        { name: "rewards", label: "Rewards", icon: Sprout },
        { name: "account", label: "Account", icon: CircleUserRound },
      ]}
    />
  );
}
