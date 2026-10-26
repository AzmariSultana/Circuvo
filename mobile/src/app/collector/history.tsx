import { History as HistoryIcon } from "lucide-react-native";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from "react-native";

import { Card, EmptyState, ErrorState, LedgerRow, Screen, ScreenHeader, Skeleton, Stamp, Text } from "@/components/ui";
import { useJobHistory } from "@/features/jobs/hooks";
import { describeWeight, summarizeCategories } from "@/features/pickups/meta";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

export default function CollectionHistory() {
  const { accent } = useTheme();
  const history = useJobHistory();
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];
  const totalKg = items.reduce(
    (sum, job) => sum + job.items.reduce((itemSum, item) => itemSum + (item.exactWeightKg ?? 0), 0),
    0,
  );

  return (
    <Screen scroll={false}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <ScreenHeader eyebrow="Completed collections" title="History" />
            {items.length > 0 && (
              <Card tone="accent" style={styles.summary}>
                <View>
                  <Text variant="label" tone="accent">
                    Collected
                  </Text>
                  <Text variant="figure">{Number(totalKg.toFixed(1))} kg</Text>
                </View>
                <View style={styles.summaryRight}>
                  <Text variant="label" tone="accent">
                    Pickups
                  </Text>
                  <Text variant="figure">{items.length}</Text>
                </View>
              </Card>
            )}
            {history.error && <ErrorState message={errorMessage(history.error)} onRetry={() => void history.refetch()} />}
            {history.isPending && <Skeleton height={200} />}
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <Card style={styles.row}>
            <View style={styles.rowTop}>
              <Text variant="bodyStrong" style={styles.rowTitle} numberOfLines={1}>
                {item.requester?.fullName ?? "Household"}
              </Text>
              <Stamp label={item.hasPayment ? "Paid" : "Unpaid"} tone={item.hasPayment ? "success" : "warning"} />
            </View>
            <LedgerRow label={summarizeCategories(item.items)} value={describeWeight(item.items, item.estimatedMinKg, item.estimatedMaxKg) ?? "—"} />
            <LedgerRow label="Collected" value={formatDate(item.updatedAt)} />
          </Card>
        )}
        ListEmptyComponent={
          history.isPending || history.error ? undefined : (
            <EmptyState icon={HistoryIcon} title="No collections yet" body="Completed pickups and their weights are recorded here." />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (history.hasNextPage && !history.isFetchingNextPage) void history.fetchNextPage();
        }}
        ListFooterComponent={history.isFetchingNextPage ? <ActivityIndicator color={accent.fill} style={styles.footer} /> : undefined}
        refreshControl={
          <RefreshControl refreshing={history.isRefetching} onRefresh={() => void history.refetch()} tintColor={accent.fill} colors={[accent.fill]} />
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: space.xxxl, width: "100%", maxWidth: 640, alignSelf: "center" },
  header: { gap: space.lg, marginBottom: space.lg },
  summary: { flexDirection: "row", justifyContent: "space-between" },
  summaryRight: { alignItems: "flex-end" },
  separator: { height: space.md },
  row: { gap: space.xs },
  rowTop: { flexDirection: "row", alignItems: "center", gap: space.md, marginBottom: space.xs },
  rowTitle: { flex: 1 },
  footer: { marginVertical: space.lg },
});
