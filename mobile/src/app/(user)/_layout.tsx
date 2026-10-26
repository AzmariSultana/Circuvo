import { CircleUserRound, House } from "lucide-react-native";

import { RoleTabs } from "@/components/RoleTabs";

export default function UserLayout() {
  return (
    <RoleTabs
      items={[
        { name: "home", label: "Home", icon: House },
        { name: "account", label: "Account", icon: CircleUserRound },
      ]}
    />
  );
}
