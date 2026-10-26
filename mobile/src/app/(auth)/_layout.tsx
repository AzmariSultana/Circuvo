import { Stack } from "expo-router";

import { useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";

export default function AuthLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.ink,
        headerTitle: "",
        headerBackButtonDisplayMode: "minimal",
        headerTitleStyle: { fontFamily: fonts.headingSemi },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
    </Stack>
  );
}
