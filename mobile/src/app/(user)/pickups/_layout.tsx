import { Stack } from "expo-router";

import { BackButton } from "@/components/BackButton";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";

// Keeps the list beneath a detail screen opened from another tab, so back always works.
export const unstable_settings = { anchor: "index" };

export default function PickupsLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.ink,
        headerTitleStyle: { fontFamily: fonts.headingSemi },
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="[id]" options={{ title: "Pickup", headerLeft: () => <BackButton fallback="/pickups" /> }} />
    </Stack>
  );
}
