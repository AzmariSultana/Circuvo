import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Truck } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { getStock, listHandovers, requestHandover, type Handover } from "@/api/handovers";
import { Button, Card, EmptyState, ErrorState, LedgerRow, LoadingState, Rule, Screen, Stamp, Text, type StampTone } from "@/components/ui";
import { queryKeys } from "@/features/queryKeys";
import { confirm } from "@/lib/confirm";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatKg } from "@/lib/format";
import { RoleAccentProvider } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

const HANDOVER_STATUS: Record<Handover["status"], { label: string; tone: StampTone }> = {
  PENDING: { label: "Pending", tone: "warning" },
  ACCEPTED: { label: "Accepted", tone: "success" },
  REJECTED: { label: "Rejected", tone: "danger" },
};

const titleCase = (material: string) => material.charAt(0) + material.slice(1).toLowerCase();

/** What the collector is holding, and handing it over to the city corporation. */
function StockScreen() {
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
      title: "Hand over all stock?",
      message: `${formatKg(summary.totalCurrentStock)} will be sent to the city corporation for review.`,
      confirmLabel: "Hand over",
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
          In stock now
        </Text>
        <Text variant="figure" style={styles.heroFigure}>
          {formatKg(summary.totalCurrentStock)}
        </Text>
        <View style={styles.heroRow}>
          <Text variant="small" tone="muted">
            Today {formatKg(summary.todayCollection)}
          </Text>
          <Text variant="small" tone="muted">
            This week {formatKg(summary.thisWeekCollection)}
          </Text>
        </View>
      </Card>

      <Card style={styles.lines}>
        <Text variant="label" tone="muted">
          By material
        </Text>
        {lines.length === 0 ? (
          <Text variant="small" tone="muted">
            Nothing in stock. Completed pickups add their weighed materials here.
          </Text>
        ) : (
          lines.map((line) => <LedgerRow key={line.id} label={titleCase(line.material)} value={formatKg(line.weightKg)} />)
        )}
      </Card>

      {hasPendingHandover && (
        <Card style={styles.lines}>
          <Text variant="bodyStrong">Handover pending</Text>
          <Text variant="small" tone="muted">
            {formatKg(summary.pendingHandoverWeight)} is awaiting review. You can request another once it&apos;s decided.
          </Text>
        </Card>
      )}
      {!enabled && (
        <Text variant="small" tone="muted">
          Handovers are switched off for your city corporation right now.
        </Text>
      )}
      {handover.error && <ErrorState message={errorMessage(handover.error)} />}
      <Button
        label="Request handover"
        icon={Truck}
        size="lg"
        disabled={!canHandOver}
        loading={handover.isPending}
        onPress={() => void onHandOver()}
      />

      <Text variant="h2" style={styles.heading}>
        Handover history
      </Text>
      {handovers.data && handovers.data.handovers.length === 0 ? (
        <EmptyState icon={Archive} title="No handovers yet" body="Requests you send to the city corporation appear here." />
      ) : (
        <Card padded={false}>
          {handovers.data?.handovers.map((item, index) => {
            const status = HANDOVER_STATUS[item.status];
            return (
              <View key={item.id}>
                {index > 0 && <Rule spacing={0} />}
                <View style={styles.handover}>
                  <View style={styles.handoverText}>
                    <Text variant="smallStrong">{formatKg(item.totalWeightKg)}</Text>
                    <Text variant="small" tone="faint">
                      {formatDate(item.createdAt)} · {item.materials.map((m) => titleCase(m.material)).join(", ")}
                    </Text>
                    {item.rejectionReason && (
                      <Text variant="small" tone="danger">
                        {item.rejectionReason}
                      </Text>
                    )}
                  </View>
                  <Stamp label={status.label} tone={status.tone} />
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
