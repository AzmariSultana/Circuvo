import { StyleSheet, View } from "react-native";

import type { PickupStatus } from "@/api/pickups";
import { Text } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

const STAGES: { key: "travel" | "arrive" | "weigh" | "done"; reachedAt: PickupStatus[] }[] = [
  { key: "travel", reachedAt: ["EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS", "COMPLETED"] },
  { key: "arrive", reachedAt: ["ARRIVED", "VERIFYING_WEIGHTS", "COMPLETED"] },
  { key: "weigh", reachedAt: ["VERIFYING_WEIGHTS", "COMPLETED"] },
  { key: "done", reachedAt: ["COMPLETED"] },
];

/** Horizontal segmented progress for the collector's current job. */
export function JobStepper({ status }: { status: PickupStatus }) {
  const { colors, accent } = useTheme();
  const t = useT();
  return (
    <View style={styles.row} accessibilityRole="progressbar" accessibilityLabel={`${t.collector.progress}: ${t.pickupStatus[status]}`}>
      {STAGES.map((stage) => {
        const reached = stage.reachedAt.includes(status);
        return (
          <View key={stage.key} style={styles.stage}>
            <View style={[styles.bar, { backgroundColor: reached ? accent.fill : colors.rule }]} />
            <Text variant="label" style={{ color: reached ? accent.text : colors.inkFaint }}>
              {t.collector.stages[stage.key]}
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
