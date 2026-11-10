import { Banknote } from "lucide-react-native";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from "react-native";

import type { PaymentRecord } from "@/api/payments";
import { Button, Card, EmptyState, ErrorState, Screen, Skeleton, Stamp, Text, type StampTone } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { useAnswerCashPayment, usePayments } from "@/features/payments/hooks";
import { errorMessage } from "@/lib/errors";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { formatBdt } from "@/lib/format";
import { RoleAccentProvider, useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

const STATUS_TONE: Record<PaymentRecord["status"], StampTone> = {
  COMPLETED: "success",
  PENDING: "warning",
  FAILED: "danger",
  CANCELLED: "neutral",
};

function PaymentsList() {
  const { user } = useAuth();
  const { accent } = useTheme();
  const t = useT();
  const format = useFormat();
  const payments = usePayments();
  const answerCash = useAnswerCashPayment();
  const items = payments.data?.pages.flatMap((page) => page.items) ?? [];
  const isCollector = user?.role === "COLLECTOR";
  const total = items.filter((p) => p.status === "COMPLETED").reduce((sum, p) => sum + p.amount, 0);

  return (
    <Screen scroll={false} edges={[]}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            {items.length > 0 && (
              <Card tone="accent">
                <Text variant="label" tone="accent">
                  {isCollector ? t.payments.totalPaid : t.payments.totalReceived}
                </Text>
                <Text variant="figure">{formatBdt(total)}</Text>
              </Card>
            )}
            {payments.error && <ErrorState message={errorMessage(payments.error)} onRetry={() => void payments.refetch()} />}
            {payments.isPending && <Skeleton height={200} />}
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => {
          const awaitingCash = item.paymentMethod === "COD" && item.status === "PENDING";
          return (
            <Card style={styles.card}>
              <View style={styles.row}>
                <View style={styles.rowText}>
                  <Text variant="bodyStrong">{isCollector ? item.customer.fullName : item.payer.fullName}</Text>
                  <Text variant="small" tone="faint">
                    {format.date(item.createdAt)} · {t.payments.methods[item.paymentMethod]}
                  </Text>
                </View>
                <View style={styles.rowAmount}>
                  <Text variant="data">{formatBdt(item.amount)}</Text>
                  <Stamp label={awaitingCash ? t.payments.awaitingConfirmation : t.payments.status[item.status]} tone={STATUS_TONE[item.status]} />
                </View>
              </View>
              {awaitingCash && !isCollector && item.pickupId && (
                <View style={styles.confirm}>
                  <Text variant="small">{t.payments.confirmPrompt}</Text>
                  <View style={styles.confirmButtons}>
                    <Button label={t.payments.confirmReceived} disabled={answerCash.isPending} onPress={() => answerCash.mutate({ pickupId: item.pickupId!, received: true })} />
                    <Button label={t.payments.notReceived} variant="secondary" disabled={answerCash.isPending} onPress={() => answerCash.mutate({ pickupId: item.pickupId!, received: false })} />
                  </View>
                </View>
              )}
            </Card>
          );
        }}
        ListEmptyComponent={
          payments.isPending || payments.error ? undefined : (
            <EmptyState
              icon={Banknote}
              title={t.payments.emptyTitle}
              body={isCollector ? t.payments.emptyCollector : t.payments.emptyHousehold}
            />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (payments.hasNextPage && !payments.isFetchingNextPage) void payments.fetchNextPage();
        }}
        ListFooterComponent={payments.isFetchingNextPage ? <ActivityIndicator color={accent.fill} style={styles.footer} /> : undefined}
        refreshControl={
          <RefreshControl refreshing={payments.isRefetching} onRefresh={() => void payments.refetch()} tintColor={accent.fill} colors={[accent.fill]} />
        }
      />
    </Screen>
  );
}

export default function Payments() {
  const { user } = useAuth();
  return (
    <RoleAccentProvider role={user?.role === "COLLECTOR" ? "collector" : "user"}>
      <PaymentsList />
    </RoleAccentProvider>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: space.xxxl, width: "100%", maxWidth: 640, alignSelf: "center" },
  header: { gap: space.lg, marginBottom: space.lg },
  separator: { height: space.sm },
  card: { gap: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  confirm: { gap: space.sm },
  confirmButtons: { flexDirection: "row", gap: space.sm },
  rowText: { flex: 1, gap: 2 },
  rowAmount: { alignItems: "flex-end", gap: space.xs },
  footer: { marginVertical: space.lg },
});
