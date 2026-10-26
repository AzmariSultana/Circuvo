import { Stack } from "expo-router";

import { BackButton } from "@/components/BackButton";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";

export const unstable_settings = { anchor: "index" };

export default function ComplaintsLayout() {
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
      <Stack.Screen name="index" options={{ title: "Complaints" }} />
      <Stack.Screen name="new" options={{ title: "Report a problem", headerLeft: () => <BackButton fallback="/complaints" /> }} />
    </Stack>
  );
}
