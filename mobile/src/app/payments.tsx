import { Banknote } from "lucide-react-native";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from "react-native";

import type { PaymentRecord } from "@/api/payments";
import { Card, EmptyState, ErrorState, Screen, Skeleton, Stamp, Text, type StampTone } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { usePayments } from "@/features/payments/hooks";
import { errorMessage } from "@/lib/errors";
import { formatBdt, formatDate } from "@/lib/format";
import { RoleAccentProvider, useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

const STATUS: Record<PaymentRecord["status"], { label: string; tone: StampTone }> = {
  COMPLETED: { label: "Paid", tone: "success" },
  PENDING: { label: "Pending", tone: "warning" },
  FAILED: { label: "Failed", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

const METHOD: Record<PaymentRecord["paymentMethod"], string> = {
  CASH: "Cash",
  COD: "Cash",
  CARD: "Card",
  MOBILE_BANKING: "Mobile banking",
  SSLCOMMERZ: "Online",
  NOT_SELECTED: "—",
};

function PaymentsList() {
  const { user } = useAuth();
  const { accent } = useTheme();
  const payments = usePayments();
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
                  {isCollector ? "Total paid out" : "Total received"}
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
          const status = STATUS[item.status];
          return (
            <Card style={styles.row}>
              <View style={styles.rowText}>
                <Text variant="bodyStrong">{isCollector ? item.customer.fullName : item.payer.fullName}</Text>
                <Text variant="small" tone="faint">
                  {formatDate(item.createdAt)} · {METHOD[item.paymentMethod]}
                </Text>
              </View>
              <View style={styles.rowAmount}>
                <Text variant="data">{formatBdt(item.amount)}</Text>
                <Stamp label={status.label} tone={status.tone} />
              </View>
            </Card>
          );
        }}
        ListEmptyComponent={
          payments.isPending || payments.error ? undefined : (
            <EmptyState
              icon={Banknote}
              title="No payments yet"
              body={isCollector ? "Pay households from your collection history." : "Payments from collectors for completed pickups appear here."}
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
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  rowText: { flex: 1, gap: 2 },
  rowAmount: { alignItems: "flex-end", gap: space.xs },
  footer: { marginVertical: space.lg },
});
