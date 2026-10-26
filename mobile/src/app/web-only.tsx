import * as WebBrowser from "expo-web-browser";
import { Monitor } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { Button, Screen, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { env } from "@/lib/env";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, radius, space } from "@/theme/tokens";

/** Admin and government accounts use the desktop dashboards (MOBILE_APP_PLAN.md §0). */
export default function WebOnly() {
  const { user, signOut } = useAuth();
  const { accent } = useTheme();
  const path = user?.role === "GOVERNMENT" ? "/government" : "/admin";

  return (
    <Screen
      footer={
        <>
          <Button label="Open the web dashboard" size="lg" onPress={() => void WebBrowser.openBrowserAsync(`${env.appOrigin}${path}`)} />
          <Button label="Sign out" variant="ghost" onPress={() => void signOut()} />
        </>
      }
    >
      <View style={[styles.icon, { backgroundColor: accent.soft }]}>
        <Monitor size={28} color={accent.text} strokeWidth={iconStroke} aria-hidden />
      </View>
      <Text variant="h1" accessibilityRole="header">
        This account works on the web
      </Text>
      <Text tone="muted">
        {user?.fullName}, {user?.role === "GOVERNMENT" ? "government" : "admin"} tools are built for larger screens. Sign
        in on a computer to continue.
      </Text>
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
