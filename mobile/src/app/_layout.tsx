import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider, sessionDestination, useAuth } from "@/features/auth/AuthProvider";
import { I18nProvider, useT } from "@/i18n/I18nProvider";
import { bindAppFocus, queryClient } from "@/lib/queryClient";
import { fontAssets } from "@/theme/fonts";
import { ThemeProvider, useTheme } from "@/theme/ThemeProvider";
import { fonts } from "@/theme/tokens";

void SplashScreen.preventAutoHideAsync();

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { colors, scheme } = useTheme();
  const { status, user } = useAuth();
  const t = useT();
  const ready = fontsReady && status !== "restoring";
  const destination = sessionDestination(status, user);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  useEffect(bindAppFocus, []);

  // Header for full screens pushed over the tabs (most routes draw their own).
  const pushedHeader = {
    headerShown: true,
    headerShadowVisible: false,
    headerStyle: { backgroundColor: colors.bg },
    headerTintColor: colors.ink,
    headerTitleStyle: { fontFamily: fonts.headingSemi },
    headerBackButtonDisplayMode: "minimal" as const,
  };

  // Keep the native splash up until fonts and the session are both resolved.
  if (!ready) return null;

  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" />

        <Stack.Protected guard={destination === "auth"}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>

        <Stack.Protected guard={destination === "verify"}>
          <Stack.Screen name="verify-email" />
        </Stack.Protected>

        <Stack.Protected guard={destination === "user"}>
          <Stack.Screen name="(user)" />
          <Stack.Screen name="request" options={{ presentation: "modal" }} />
          <Stack.Screen name="scan" options={{ presentation: "modal" }} />
          <Stack.Screen name="collectors" options={{ presentation: "modal" }} />
          <Stack.Screen name="referrals" options={{ ...pushedHeader, title: t.referrals.title }} />
        </Stack.Protected>

        <Stack.Protected guard={destination === "collector"}>
          <Stack.Screen name="collector" />
          <Stack.Screen name="stock" options={{ ...pushedHeader, title: t.stock.title }} />
        </Stack.Protected>

        <Stack.Protected guard={destination === "user" || destination === "collector"}>
          <Stack.Screen name="notifications" options={{ presentation: "modal" }} />
          <Stack.Screen name="payments" options={{ ...pushedHeader, title: t.payments.title }} />
          <Stack.Screen name="profile" options={{ ...pushedHeader, title: t.profile.title }} />
          <Stack.Screen name="complaints" />
          <Stack.Screen name="chat/[userId]" />
        </Stack.Protected>

        <Stack.Protected guard={destination === "webOnly"}>
          <Stack.Screen name="web-only" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <I18nProvider>
          <ThemeProvider>
            <AuthProvider>
              <RootNavigator fontsReady={fontsLoaded || fontError !== null} />
            </AuthProvider>
          </ThemeProvider>
        </I18nProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
