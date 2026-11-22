import * as WebBrowser from "expo-web-browser";
import { ShieldAlert } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { Button, Card, Screen, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { useProfile } from "@/features/profile/hooks";
import { useT } from "@/i18n/I18nProvider";
import { env } from "@/lib/env";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, radius, space } from "@/theme/tokens";

/**
 * Shown instead of the collector tabs until an admin approves the account (the API refuses
 * everything else meanwhile). Details are completed on the website, so this points there.
 */
export function AccountLockScreen() {
  const t = useT();
  const { colors } = useTheme();
  const { signOut } = useAuth();
  const { data, refetch, isFetching } = useProfile();
  const status = data?.collectorProfile?.verificationStatus;
  const review = status === "PENDING" && Boolean(data?.pendingProfileUpdate);
  const rejected = status === "REJECTED";
  const reason = data?.collectorProfile?.verificationRejectionReason?.trim();

  return (
    <Screen
      footer={
        <>
          <Button
            label={t.collector.lockOpenWebsite}
            size="lg"
            onPress={() => void WebBrowser.openBrowserAsync(`${env.appOrigin}/collector/profile`)}
          />
          <Button label={t.collector.lockCheckAgain} variant="secondary" loading={isFetching} onPress={() => void refetch()} />
          <Button label={t.auth.signOut} variant="ghost" onPress={() => void signOut()} />
        </>
      }
    >
      <View style={[styles.icon, { backgroundColor: rejected ? colors.dangerSoft : colors.warningSoft }]}>
        <ShieldAlert size={28} color={rejected ? colors.danger : colors.warning} strokeWidth={iconStroke} aria-hidden />
      </View>
      <Text variant="h1" accessibilityRole="header">
        {rejected ? t.collector.lockRejectedTitle : review ? t.collector.lockReviewTitle : t.collector.lockTitle}
      </Text>
      <Text tone="muted">{rejected ? t.collector.lockRejectedBody : review ? t.collector.lockReviewBody : t.collector.lockBody}</Text>
      {rejected && reason ? (
        <Card style={{ gap: space.xs }}>
          <Text variant="smallStrong">{t.collector.lockReason}</Text>
          <Text variant="small" tone="danger">
            {reason}
          </Text>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  icon: { width: 56, height: 56, borderRadius: radius.lg, alignItems: "center", justifyContent: "center" },
});
