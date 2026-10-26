import { StyleSheet, View } from "react-native";

import type { PickupStatus } from "@/api/pickups";
import { Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

const STAGES: { label: string; reachedAt: PickupStatus[] }[] = [
  { label: "Travel", reachedAt: ["EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS", "COMPLETED"] },
  { label: "Arrive", reachedAt: ["ARRIVED", "VERIFYING_WEIGHTS", "COMPLETED"] },
  { label: "Weigh", reachedAt: ["VERIFYING_WEIGHTS", "COMPLETED"] },
  { label: "Confirmed", reachedAt: ["COMPLETED"] },
];

/** Horizontal segmented progress for the collector's current job. */
export function JobStepper({ status }: { status: PickupStatus }) {
  const { colors, accent } = useTheme();
  return (
    <View style={styles.row} accessibilityRole="progressbar" accessibilityLabel={`Job progress: ${status.replace("_", " ").toLowerCase()}`}>
      {STAGES.map((stage) => {
        const reached = stage.reachedAt.includes(status);
        return (
          <View key={stage.label} style={styles.stage}>
            <View style={[styles.bar, { backgroundColor: reached ? accent.fill : colors.rule }]} />
            <Text variant="label" style={{ color: reached ? accent.text : colors.inkFaint }}>
              {stage.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: space.xs },
  stage: { flex: 1, gap: space.xs },
  bar: { height: 6, borderRadius: radius.pill },
});
