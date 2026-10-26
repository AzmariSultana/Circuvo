import { Sprout } from "lucide-react-native";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from "react-native";

import { EmptyState, ErrorState, Rule, Screen, ScreenHeader, Skeleton, Text } from "@/components/ui";
import { PointsCard } from "@/features/rewards/PointsCard";
import { useRewardsBalance, useRewardsHistory } from "@/features/rewards/hooks";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { errorMessage } from "@/lib/errors";
import { formatPoints } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

export default function Rewards() {
  const { colors, accent } = useTheme();
  const t = useT();
  const format = useFormat();
  const balance = useRewardsBalance();
  const history = useRewardsHistory();
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Screen scroll={false}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <ScreenHeader eyebrow={t.rewards.eyebrow} title={t.rewards.title} />
            <PointsCard />
            <Text variant="h2" style={styles.heading}>
              {t.rewards.ledger}
            </Text>
            {history.error && <ErrorState message={errorMessage(history.error)} onRetry={() => void history.refetch()} />}
            {history.isPending && <Skeleton height={160} />}
          </View>
        }
        ItemSeparatorComponent={() => <Rule spacing={0} />}
        renderItem={({ item }) => {
          const earned = item.type === "EARNED";
          return (
            <View style={[styles.row, { backgroundColor: colors.bg }]}>
              <View style={styles.rowText}>
                <Text variant="smallStrong" numberOfLines={2}>
                  {item.description}
                </Text>
                <Text variant="small" tone="faint">
                  {format.date(item.createdAt)}
                </Text>
              </View>
              <Text variant="data" style={{ color: earned ? accent.text : colors.danger }}>
                {earned ? "+" : "−"}
                {formatPoints(Math.abs(item.points))}
              </Text>
            </View>
          );
        }}
        ListEmptyComponent={
          history.isPending || history.error ? undefined : (
            <EmptyState icon={Sprout} title={t.rewards.emptyTitle} body={t.rewards.emptyBody} />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (history.hasNextPage && !history.isFetchingNextPage) void history.fetchNextPage();
        }}
        ListFooterComponent={history.isFetchingNextPage ? <ActivityIndicator color={accent.fill} style={styles.footer} /> : undefined}
        refreshControl={
          <RefreshControl
            refreshing={history.isRefetching || balance.isRefetching}
            onRefresh={() => {
              void history.refetch();
              void balance.refetch();
            }}
            tintColor={accent.fill}
            colors={[accent.fill]}
          />
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: space.xxxl, width: "100%", maxWidth: 640, alignSelf: "center" },
  header: { gap: space.lg, marginBottom: space.sm },
  heading: { marginTop: space.sm },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md },
  rowText: { flex: 1, gap: 2 },
  footer: { marginVertical: space.lg },
});
