import { CircleUserRound, Truck } from "lucide-react-native";

import { RoleTabs } from "@/components/RoleTabs";
import { RoleAccentProvider } from "@/theme/ThemeProvider";

export default function CollectorLayout() {
  return (
    <RoleAccentProvider role="collector">
      <RoleTabs
        items={[
          { name: "index", label: "Today", icon: Truck },
          { name: "account", label: "Account", icon: CircleUserRound },
        ]}
      />
    </RoleAccentProvider>
  );
}
