import { Stack } from "expo-router";

import { BackButton } from "@/components/BackButton";
import { useT } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";

export const unstable_settings = { anchor: "index" };

export default function ComplaintsLayout() {
  const { colors } = useTheme();
  const t = useT();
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
      <Stack.Screen name="index" options={{ title: t.complaints.title }} />
      <Stack.Screen name="new" options={{ title: t.complaints.new, headerLeft: () => <BackButton fallback="/complaints" /> }} />
    </Stack>
  );
}
