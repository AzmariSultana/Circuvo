import { StyleSheet, View } from "react-native";

import { Card, Skeleton, Stamp, Text } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { formatPoints } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

import { MEMBERSHIP_TIERS, nextTier, useRewardsBalance } from "./hooks";

/** Balance, tier and progress to the next tier. */
export function PointsCard({ onPress }: { onPress?: () => void }) {
  const t = useT();
  const { colors, accent } = useTheme();
  const { data, isPending } = useRewardsBalance();

  if (isPending || !data) {
    return (
      <Card>
        <Skeleton height={92} />
      </Card>
    );
  }

  const tier = MEMBERSHIP_TIERS.find((item) => item.level === data.membershipLevel) ?? MEMBERSHIP_TIERS[0];
  const next = nextTier(data.totalGreenPoints);
  const progress = next ? (data.totalGreenPoints - tier.minPoints) / Math.max(1, next.minPoints - tier.minPoints) : 1;

  return (
    <Card
      tone="accent"
      onPress={onPress}
      accessibilityLabel={t.points.summary(data.greenPointsBalance, t.tiers[tier.level])}
      style={styles.card}
    >
      <View style={styles.top}>
        <View>
          <Text variant="label" tone="accent">
            {t.points.label}
          </Text>
          <Text variant="figure" style={styles.figure}>
            {formatPoints(data.greenPointsBalance)}
          </Text>
        </View>
        <Stamp label={t.tiers[tier.level]} tone="accent" />
      </View>

      <View
        style={[styles.track, { backgroundColor: colors.surface }]}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
      >
        <View style={[styles.fill, { width: `${Math.min(100, progress * 100)}%`, backgroundColor: accent.fill }]} />
      </View>
      <Text variant="small" tone="muted">
        {next ? t.points.toNext(formatPoints(next.minPoints - data.totalGreenPoints), t.tiers[next.level]) : t.points.topTier}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  figure: { fontSize: 36, lineHeight: 42, marginTop: space.xs },
  track: { height: 8, borderRadius: radius.pill, overflow: "hidden" },
  fill: { height: "100%", borderRadius: radius.pill },
});
