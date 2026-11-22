import * as WebBrowser from "expo-web-browser";
import { Monitor } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { Button, Screen, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { useT } from "@/i18n/I18nProvider";
import { env } from "@/lib/env";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, radius, space } from "@/theme/tokens";

/** Admin and government accounts use the desktop dashboards (MOBILE_APP_PLAN.md §0). */
export default function WebOnly() {
  const t = useT();
  const { user, signOut } = useAuth();
  const { accent } = useTheme();
  const government = user?.role === "GOVERNMENT";

  return (
    <Screen
      footer={
        <>
          <Button
            label={t.auth.openDashboard}
            size="lg"
            onPress={() =>
              void WebBrowser.openBrowserAsync(
                `${env.appOrigin}${government ? "/government" : user?.role === "DEALER" ? "/dealer" : "/admin"}`,
              )
            }
          />
          <Button label={t.auth.signOut} variant="ghost" onPress={() => void signOut()} />
        </>
      }
    >
      <View style={[styles.icon, { backgroundColor: accent.soft }]}>
        <Monitor size={28} color={accent.text} strokeWidth={iconStroke} aria-hidden />
      </View>
      <Text variant="h1" accessibilityRole="header">
        {t.auth.webOnlyTitle}
      </Text>
      <Text tone="muted">{t.auth.webOnlyBody(user?.fullName ?? "", government)}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    marginTop: space.xxl,
  },
});
