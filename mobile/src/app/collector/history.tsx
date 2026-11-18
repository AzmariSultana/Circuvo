import { router } from "expo-router";
import { useItemLabel } from "@/features/catalog/hooks";
import { Banknote, History as HistoryIcon, ReceiptText } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from "react-native";

import type { PickupSummary } from "@/api/pickups";
import { Button, Card, EmptyState, ErrorState, IconButton, LedgerRow, Screen, ScreenHeader, Skeleton, Stamp, Text } from "@/components/ui";
import { useJobHistory } from "@/features/jobs/hooks";
import { amountOwed } from "@/features/payments/hooks";
import { PaySheet } from "@/features/payments/PaySheet";
import { describeWeight, summarizeCategories } from "@/features/pickups/meta";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { errorMessage } from "@/lib/errors";
import { formatBdt } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

export default function CollectionHistory() {
  const { accent } = useTheme();
  const t = useT();
  const format = useFormat();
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
              eyebrow={t.history.eyebrow}
              title={t.history.title}
              trailing={<IconButton icon={ReceiptText} label={t.payments.history} onPress={() => router.push("/payments")} />}
            />
            {items.length > 0 && (
              <Card tone="accent" style={styles.summary}>
                <View>
                  <Text variant="label" tone="accent">
                    {t.history.collected}
                  </Text>
                  <Text variant="figure">{format.kg(totalKg)}</Text>
                </View>
                <View style={styles.summaryRight}>
                  <Text variant="label" tone="accent">
                    {t.history.pickups}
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
            <EmptyState icon={HistoryIcon} title={t.history.emptyTitle} body={t.history.emptyBody} />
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
  const t = useT();
  const itemLabel = useItemLabel();
  const format = useFormat();
  const [paying, setPaying] = useState(false);
  const owed = amountOwed(job);

  return (
    <Card style={styles.row}>
      <View style={styles.rowTop}>
        <Text variant="bodyStrong" style={styles.rowTitle} numberOfLines={1}>
          {job.requester?.fullName ?? t.common.household}
        </Text>
        <Stamp label={job.hasPayment ? t.payments.paid : t.payments.unpaid} tone={job.hasPayment ? "success" : "warning"} />
      </View>
      <LedgerRow label={summarizeCategories(job.items, itemLabel)} value={describeWeight(job.items, job.estimatedMinKg, job.estimatedMaxKg, t) ?? "-"} />
      <LedgerRow label={t.history.collected} value={format.date(job.updatedAt)} />
      {owed > 0 && !paying && <LedgerRow label={job.hasPayment ? t.payments.paid : t.payments.owed} value={formatBdt(Math.round(owed * 100) / 100)} />}
      {!job.hasPayment && job.cashAwaitingConfirmation && <Text variant="small" tone="faint">{t.payments.cashReported}</Text>}
      {!job.hasPayment && !job.cashAwaitingConfirmation && owed > 0 &&
        (paying ? (
          <PaySheet pickupId={job.id} amount={owed} onDone={() => setPaying(false)} />
        ) : (
          <Button label={t.payments.payHousehold} icon={Banknote} onPress={() => setPaying(true)} />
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
