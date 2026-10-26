import { StyleSheet, View } from "react-native";

import type { PickupSummary } from "@/api/pickups";
import { Card, Stamp, Text, type StampTone } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

import { describeWeight, PICKUP_STATUS, summarizeCategories } from "../meta";

const DAY = new Intl.DateTimeFormat("en-GB", { day: "2-digit", timeZone: "Asia/Dhaka" });
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "Asia/Dhaka" });

interface PickupRowProps {
  pickup: PickupSummary;
  onPress: () => void;
  /** Overrides the status stamp, e.g. "Offer sent" on the collector board. */
  stamp?: { label: string; tone: StampTone };
}

/** Ledger-style row: date block, what's being collected, where, and its status stamp. */
export function PickupRow({ pickup, onPress, stamp }: PickupRowProps) {
  const { colors } = useTheme();
  const date = new Date(pickup.pickupDate);
  const status = stamp ?? PICKUP_STATUS[pickup.status];
  const weight = describeWeight(pickup.items, pickup.estimatedMinKg, pickup.estimatedMaxKg);
  const categories = summarizeCategories(pickup.items);

  return (
    <Card
      onPress={onPress}
      padded={false}
      accessibilityLabel={`${categories}, ${status.label}, ${DAY.format(date)} ${MONTH.format(date)}`}
    >
      <View style={styles.row}>
        <View style={[styles.date, { borderRightColor: colors.rule }]}>
          <Text variant="figure" style={styles.day}>
            {DAY.format(date)}
          </Text>
          <Text variant="label" tone="muted">
            {MONTH.format(date)}
          </Text>
        </View>
        <View style={styles.body}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {categories}
          </Text>
          <Text variant="small" tone="muted" numberOfLines={1}>
            {pickup.pickupFormattedAddress}
          </Text>
          <View style={styles.meta}>
            <Stamp label={status.label} tone={status.tone} />
            {weight && <Text variant="data" tone="muted">{weight}</Text>}
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  date: {
    width: 68,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: space.lg,
    borderRightWidth: StyleSheet.hairlineWidth * 2,
    borderStyle: "dashed",
    borderTopLeftRadius: radius.lg,
  },
  day: { fontSize: 24, lineHeight: 28 },
  body: { flex: 1, padding: space.lg, gap: space.xs },
  meta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: space.xs },
});
