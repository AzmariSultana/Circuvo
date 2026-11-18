import { useCallback, useState } from "react";
import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import type { PickupDetail } from "@/api/pickups";
import { Button, Card, ErrorState, LedgerRow, Rule, Text } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import type { PickupErrorPayload } from "@/lib/socket";
import { radius, space } from "@/theme/tokens";

import { respondToWeights, usePickupRoom } from "../hooks";
import { itemKey, useItemLabel } from "@/features/catalog/hooks";
import { resolveImageUrl } from "@/lib/media";

/** Shown while VERIFYING_WEIGHTS: the household confirms or disputes the collector's scale readings. */
export function WeightsCard({ pickup }: { pickup: PickupDetail }) {
  const t = useT();
  const itemLabel = useItemLabel();
  const format = useFormat();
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
        <Text variant="h3">{t.pickups.checkWeights}</Text>
        <Text variant="small" tone="muted">
          {t.pickups.checkWeightsBody}
        </Text>
      </View>
      <View>
        {pickup.items.map((item) => {
          const photo = pickup.scalePhotoUrls?.[itemKey(item)];
          return (
            <View key={item.id}>
              <LedgerRow label={itemLabel(item)} value={item.exactWeightKg != null ? format.kg(item.exactWeightKg) : "-"} />
              {photo && (
                <Image
                  source={resolveImageUrl(photo)}
                  style={styles.photo}
                  contentFit="cover"
                  accessibilityLabel={t.pickups.scalePhoto(itemLabel(item))}
                />
              )}
            </View>
          );
        })}
        <Rule spacing={space.sm} />
        <LedgerRow label={t.pickups.total} value={format.kg(total)} />
      </View>
      {error && <ErrorState message={error} />}
      <Button label={t.pickups.weightsCorrect} haptic loading={pending === "accept"} disabled={pending !== null} onPress={() => respond(true)} />
      <Button
        label={t.pickups.reweigh}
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
  photo: { width: "100%", height: 160, borderRadius: radius.md, marginBottom: space.sm },
});
