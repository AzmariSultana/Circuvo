import { StyleSheet, View } from "react-native";

import type { PickupOffer } from "@/api/pickups";
import { Avatar } from "@/components/Avatar";
import { Button, Card, LedgerRow, Text } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { formatBdt } from "@/lib/format";
import { space } from "@/theme/tokens";

import { useItemLabel } from "@/features/catalog/hooks";
import type { WasteCategory } from "@/api/pickups";

interface OfferCardProps {
  offer: PickupOffer;
  onAccept: () => void;
  accepting: boolean;
  disabled: boolean;
}

/** A collector's bid: per-kg rates per category and the estimated total. */
export function OfferCard({ offer, onAccept, accepting, disabled }: OfferCardProps) {
  const t = useT();
  const itemLabel = useItemLabel();
  const format = useFormat();
  const rates = Object.entries(offer.bidAmountsPerKg ?? {});

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Avatar name={offer.collector.fullName} uri={offer.collector.avatarUrl} />
        <View style={styles.who}>
          <Text variant="bodyStrong">{offer.collector.fullName}</Text>
          <Text variant="small" tone="muted">
            {[offer.collector.vehicleType && t.vehicles[offer.collector.vehicleType], format.relative(offer.createdAt)]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>
        <View style={styles.total}>
          <Text variant="label" tone="muted">
            {t.pickups.estimate}
          </Text>
          <Text variant="figure" style={styles.totalFigure}>
            {formatBdt(offer.bidAmount)}
          </Text>
        </View>
      </View>

      {rates.length > 0 && (
        <View style={styles.rates}>
          {rates.map(([category, rate]) => (
            <LedgerRow
              key={category}
              label={itemLabel({ category: category.split("_")[0] as WasteCategory, materialKey: category })}
              value={t.common.perKg(formatBdt(rate))}
            />
          ))}
        </View>
      )}

      {offer.message && (
        <Text variant="small" tone="muted">
          “{offer.message}”
        </Text>
      )}

      {offer.status === "PENDING" ? (
        <Button label={t.pickups.acceptOffer} haptic loading={accepting} disabled={disabled} onPress={onAccept} />
      ) : (
        <Text variant="smallStrong" tone={offer.status === "ACCEPTED" ? "success" : "faint"}>
          {offer.status === "ACCEPTED" ? t.pickups.offerAccepted : t.pickups.offerNotSelected}
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  header: { flexDirection: "row", alignItems: "center", gap: space.md },
  who: { flex: 1, gap: 2 },
  total: { alignItems: "flex-end" },
  totalFigure: { fontSize: 22, lineHeight: 26 },
  rates: { gap: 2 },
});
