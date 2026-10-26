import { router } from "expo-router";
import { Banknote, History as HistoryIcon, ReceiptText } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from "react-native";

import type { PickupSummary } from "@/api/pickups";
import { Button, Card, EmptyState, ErrorState, IconButton, LedgerRow, Screen, ScreenHeader, Skeleton, Stamp, Text } from "@/components/ui";
import { useJobHistory } from "@/features/jobs/hooks";
import { amountOwed } from "@/features/payments/hooks";
import { PaySheet } from "@/features/payments/PaySheet";
import { describeWeight, summarizeCategories } from "@/features/pickups/meta";
import { errorMessage } from "@/lib/errors";
import { formatBdt, formatDate } from "@/lib/format";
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
            <ScreenHeader
              eyebrow="Completed collections"
              title="History"
              trailing={<IconButton icon={ReceiptText} label="Payment history" onPress={() => router.push("/payments")} />}
            />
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
        renderItem={({ item }) => <HistoryRow job={item} />}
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

function HistoryRow({ job }: { job: PickupSummary }) {
  const [paying, setPaying] = useState(false);
  const owed = amountOwed(job);

  return (
    <Card style={styles.row}>
      <View style={styles.rowTop}>
        <Text variant="bodyStrong" style={styles.rowTitle} numberOfLines={1}>
          {job.requester?.fullName ?? "Household"}
        </Text>
        <Stamp label={job.hasPayment ? "Paid" : "Unpaid"} tone={job.hasPayment ? "success" : "warning"} />
      </View>
      <LedgerRow label={summarizeCategories(job.items)} value={describeWeight(job.items, job.estimatedMinKg, job.estimatedMaxKg) ?? "—"} />
      <LedgerRow label="Collected" value={formatDate(job.updatedAt)} />
      {owed > 0 && !paying && <LedgerRow label={job.hasPayment ? "Paid" : "Owed"} value={formatBdt(Math.round(owed * 100) / 100)} />}
      {!job.hasPayment && owed > 0 &&
        (paying ? (
          <PaySheet pickupId={job.id} amount={owed} onDone={() => setPaying(false)} />
        ) : (
          <Button label="Pay household" icon={Banknote} onPress={() => setPaying(true)} />
        ))}
    </Card>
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
