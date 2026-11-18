import { StyleSheet, View } from "react-native";

import { useItemLabel } from "@/features/catalog/hooks";
import type { PickupSummary } from "@/api/pickups";
import { Card, Stamp, Text, type StampTone } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

import { describeWeight, pickupStatus, summarizeCategories } from "../meta";

interface PickupRowProps {
  pickup: PickupSummary;
  onPress: () => void;
  /** Overrides the status stamp, e.g. "Offer sent" on the collector board. */
  stamp?: { label: string; tone: StampTone };
}

/** Ledger-style row: date block, what's being collected, where, and its status stamp. */
export function PickupRow({ pickup, onPress, stamp }: PickupRowProps) {
  const { colors } = useTheme();
  const t = useT();
  const itemLabel = useItemLabel();
  const format = useFormat();
  const date = new Date(pickup.pickupDate);
  const day = format.datePart(date, "day");
  const month = format.datePart(date, "month");
  const status = stamp ?? pickupStatus(pickup.status, t);
  const weight = describeWeight(pickup.items, pickup.estimatedMinKg, pickup.estimatedMaxKg, t);
  const categories = summarizeCategories(pickup.items, itemLabel);

  return (
    <Card
      onPress={onPress}
      padded={false}
      accessibilityLabel={`${categories}, ${status.label}, ${day} ${month}`}
    >
      <View style={styles.row}>
        <View style={[styles.date, { borderRightColor: colors.rule }]}>
          <Text variant="figure" style={styles.day}>
            {day}
          </Text>
          <Text variant="label" tone="muted">
            {month}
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
