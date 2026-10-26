import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";

import type { PickupDetail } from "@/api/pickups";
import { Button, Card, ErrorState, LedgerRow, Rule, Text } from "@/components/ui";
import { formatKg } from "@/lib/format";
import type { PickupErrorPayload } from "@/lib/socket";
import { space } from "@/theme/tokens";

import { respondToWeights, usePickupRoom } from "../hooks";
import { CATEGORY_BY_VALUE } from "../meta";

/** Shown while VERIFYING_WEIGHTS: the household confirms or disputes the collector's scale readings. */
export function WeightsCard({ pickup }: { pickup: PickupDetail }) {
  const [pending, setPending] = useState<"accept" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onError = useCallback((payload: PickupErrorPayload) => {
    setError(payload.error.message);
    setPending(null);
  }, []);
  usePickupRoom(pickup.id, { onError });

  const total = pickup.items.reduce((sum, item) => sum + (item.exactWeightKg ?? 0), 0);

  function respond(accept: boolean) {
    setError(null);
    setPending(accept ? "accept" : "reject");
    // The resulting pickup:status event refreshes the screen.
    respondToWeights(pickup.id, accept);
  }

  return (
    <Card tone="accent" style={styles.card}>
      <View style={styles.heading}>
        <Text variant="h3">Check the weights</Text>
        <Text variant="small" tone="muted">
          Your collector weighed each category. Confirm to complete the pickup and earn your points.
        </Text>
      </View>
      <View>
        {pickup.items.map((item) => (
          <LedgerRow
            key={item.id}
            label={CATEGORY_BY_VALUE[item.category]?.label ?? item.category}
            value={item.exactWeightKg != null ? formatKg(item.exactWeightKg) : "—"}
          />
        ))}
        <Rule spacing={space.sm} />
        <LedgerRow label="Total" value={formatKg(total)} />
      </View>
      {error && <ErrorState message={error} />}
      <Button label="Weights are correct" haptic loading={pending === "accept"} disabled={pending !== null} onPress={() => respond(true)} />
      <Button
        label="Ask to re-weigh"
        variant="secondary"
        loading={pending === "reject"}
        disabled={pending !== null}
        onPress={() => respond(false)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  heading: { gap: space.xs },
});
