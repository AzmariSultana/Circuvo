import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Truck } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { getStock, listHandovers, requestHandover, type Handover } from "@/api/handovers";
import { Button, Card, EmptyState, ErrorState, LedgerRow, LoadingState, Rule, Screen, Stamp, Text, type StampTone } from "@/components/ui";
import { queryKeys } from "@/features/queryKeys";
import { confirm } from "@/lib/confirm";
import { errorMessage } from "@/lib/errors";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { RoleAccentProvider } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

const HANDOVER_TONE: Record<Handover["status"], StampTone> = {
  PENDING: "warning",
  UNDER_REVIEW: "warning",
  AUTHORIZED: "warning",
  SCHEDULED: "warning",
  IN_TRANSIT: "warning",
  RECEIVED: "warning",
  ACCEPTED: "success",
  DISPUTED: "danger",
  REJECTED: "danger",
  CLOSED: "success",
};

/** What the collector is holding, and handing it over to the city corporation. */
function StockScreen() {
  const t = useT();
  const format = useFormat();
  const material = (name: string) => t.stock.materials[name] ?? name.charAt(0) + name.slice(1).toLowerCase();
  const queryClient = useQueryClient();
  const stock = useQuery({ queryKey: queryKeys.stock, queryFn: getStock });
  const handovers = useQuery({ queryKey: queryKeys.handovers, queryFn: listHandovers });
  const handover = useMutation({
    mutationFn: requestHandover,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.stock });
      void queryClient.invalidateQueries({ queryKey: queryKeys.handovers });
    },
  });

  if (stock.isPending) return <LoadingState />;
  if (stock.error || !stock.data) {
    return (
      <Screen edges={[]}>
        <ErrorState message={errorMessage(stock.error)} onRetry={() => void stock.refetch()} />
      </Screen>
    );
  }

  const { summary, stock: lines, hasPendingHandover } = stock.data;
  const enabled = handovers.data?.handoversEnabled ?? true;
  const canHandOver = enabled && !hasPendingHandover && summary.totalCurrentStock > 0;

  async function onHandOver() {
    const ok = await confirm({
      title: t.stock.confirmTitle,
      message: t.stock.confirmBody(format.kg(summary.totalCurrentStock)),
      confirmLabel: t.stock.confirm,
      cancelLabel: t.common.cancel,
    });
    if (ok) handover.mutate();
  }

  return (
    <Screen
      edges={[]}
      refreshing={stock.isRefetching}
      onRefresh={() => {
        void stock.refetch();
        void handovers.refetch();
      }}
    >
      <Card tone="accent" style={styles.hero}>
        <Text variant="label" tone="accent">
          {t.stock.now}
        </Text>
        <Text variant="figure" style={styles.heroFigure}>
          {format.kg(summary.totalCurrentStock)}
        </Text>
        <View style={styles.heroRow}>
          <Text variant="small" tone="muted">
            {t.stock.today(format.kg(summary.todayCollection))}
          </Text>
          <Text variant="small" tone="muted">
            {t.stock.week(format.kg(summary.thisWeekCollection))}
          </Text>
        </View>
      </Card>

      <Card style={styles.lines}>
        <Text variant="label" tone="muted">
          {t.stock.byMaterial}
        </Text>
        {lines.length === 0 ? (
          <Text variant="small" tone="muted">
            {t.stock.empty}
          </Text>
        ) : (
          lines.map((line) => <LedgerRow key={line.id} label={material(line.material)} value={format.kg(line.weightKg)} />)
        )}
      </Card>

      {hasPendingHandover && (
        <Card style={styles.lines}>
          <Text variant="bodyStrong">{t.stock.pending}</Text>
          <Text variant="small" tone="muted">
            {t.stock.pendingBody(format.kg(summary.pendingHandoverWeight))}
          </Text>
        </Card>
      )}
      {!enabled && (
        <Text variant="small" tone="muted">
          {t.stock.disabled}
        </Text>
      )}
      {handover.error && <ErrorState message={errorMessage(handover.error)} />}
      <Button
        label={t.stock.request}
        icon={Truck}
        size="lg"
        disabled={!canHandOver}
        loading={handover.isPending}
        onPress={() => void onHandOver()}
      />

      <Text variant="h2" style={styles.heading}>
        {t.stock.history}
      </Text>
      {handovers.data && handovers.data.handovers.length === 0 ? (
        <EmptyState icon={Archive} title={t.stock.emptyTitle} body={t.stock.emptyBody} />
      ) : (
        <Card padded={false}>
          {handovers.data?.handovers.map((item, index) => {
            return (
              <View key={item.id}>
                {index > 0 && <Rule spacing={0} />}
                <View style={styles.handover}>
                  <View style={styles.handoverText}>
                    <Text variant="smallStrong">{format.kg(item.totalWeightKg)}</Text>
                    <Text variant="small" tone="faint">
                      {format.date(item.createdAt)} · {item.materials.map((m) => material(m.material)).join(", ")}
                    </Text>
                    {item.rejectionReason && (
                      <Text variant="small" tone="danger">
                        {item.rejectionReason}
                      </Text>
                    )}
                  </View>
                  <Stamp label={t.stock.status[item.status]} tone={HANDOVER_TONE[item.status]} />
                </View>
              </View>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}

export default function Stock() {
  return (
    <RoleAccentProvider role="collector">
      <StockScreen />
    </RoleAccentProvider>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.xs },
  heroFigure: { fontSize: 36, lineHeight: 42 },
  heroRow: { flexDirection: "row", justifyContent: "space-between" },
  lines: { gap: space.xs },
  heading: { marginTop: space.sm },
  handover: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg },
  handoverText: { flex: 1, gap: 2 },
});
