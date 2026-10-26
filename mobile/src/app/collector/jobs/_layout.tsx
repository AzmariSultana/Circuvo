import { Stack } from "expo-router";

import { BackButton } from "@/components/BackButton";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";

// Keeps the board beneath a job opened from Today or a notification, so back always works.
export const unstable_settings = { anchor: "index" };

export default function JobsLayout() {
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
      <Stack.Screen name="[id]" options={{ title: "Job", headerLeft: () => <BackButton fallback="/collector/jobs" /> }} />
    </Stack>
  );
}
