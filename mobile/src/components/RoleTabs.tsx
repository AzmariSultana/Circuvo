import { Tabs } from "expo-router/js-tabs";

import { useTheme } from "@/theme/ThemeProvider";

import { TabBar, type TabItem } from "./TabBar";

interface RoleTabsProps {
  items: TabItem[];
  /** Called instead of switching tabs when the primary item is pressed. */
  onPrimary?: () => void;
}

/** Bottom-tab navigator shared by the household and collector areas. */
export function RoleTabs({ items, onPrimary }: RoleTabsProps) {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
      tabBar={({ state, navigateToTab }) => (
        <TabBar
          items={items}
          activeName={state.routes[state.index]?.name ?? ""}
          onSelect={(name) => {
            if (items.find((item) => item.name === name)?.primary) return onPrimary?.();
            const route = state.routes.find((r) => r.name === name);
            if (route) navigateToTab(route.key);
          }}
        />
      )}
    >
      {items
        .filter((item) => !item.primary)
        .map((item) => (
          <Tabs.Screen key={item.name} name={item.name} options={{ title: item.label }} />
        ))}
    </Tabs>
  );
}
