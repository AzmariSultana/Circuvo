import { ShieldAlert } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { Card, Text } from "@/components/ui";
import { useProfile } from "@/features/profile/hooks";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, space } from "@/theme/tokens";

/** True once an admin has approved this collector — the server rejects job actions before that. */
export function useIsVerifiedCollector(): boolean | undefined {
  const { data } = useProfile();
  if (!data) return undefined;
  return data.collectorProfile?.verificationStatus === "APPROVED";
}

export function VerificationBanner() {
  const { colors } = useTheme();
  const { data } = useProfile();
  const profile = data?.collectorProfile;
  if (!data || profile?.verificationStatus === "APPROVED") return null;

  const rejected = profile?.verificationStatus === "REJECTED";
  return (
    <Card style={[styles.card, { backgroundColor: colors.warningSoft, borderColor: colors.warningSoft }]}>
      <ShieldAlert size={22} color={colors.warning} strokeWidth={iconStroke} aria-hidden />
      <View style={styles.text}>
        <Text variant="bodyStrong" style={{ color: colors.warning }}>
          {rejected ? "Verification needs attention" : "Verification pending"}
        </Text>
        <Text variant="small" style={{ color: colors.warning }}>
          {rejected
            ? (profile?.verificationRejectionReason ?? "Update your collector details on the web dashboard and resubmit.")
            : "Complete your vehicle, licence and NID details on the web dashboard. You can take jobs once an admin approves them."}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", gap: space.md },
  text: { flex: 1, gap: 2 },
});
