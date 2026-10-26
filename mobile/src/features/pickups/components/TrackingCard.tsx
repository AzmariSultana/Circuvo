import { Navigation, Phone } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";

import type { PickupDetail } from "@/api/pickups";
import { Avatar } from "@/components/Avatar";
import { Button, Card, Text } from "@/components/ui";
import { ChatButton } from "@/features/chat/ChatButton";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { distanceKm, formatDistance, openDirections, type LatLng } from "@/lib/geo";
import type { LocationPayload } from "@/lib/socket";
import { space } from "@/theme/tokens";

import { usePickupRoom, usePickupTracking } from "../hooks";

/** Collector identity plus live distance, fed by REST on load and socket updates after. */
export function TrackingCard({ pickup }: { pickup: PickupDetail }) {
  const t = useT();
  const format = useFormat();
  const live = pickup.status === "EN_ROUTE" || pickup.status === "ARRIVED";
  const tracking = usePickupTracking(pickup.id, live);
  const [liveLocation, setLiveLocation] = useState<(LatLng & { updatedAt: string }) | null>(null);

  const onLocation = useCallback((payload: LocationPayload) => {
    setLiveLocation({ lat: payload.lat, lng: payload.lng, updatedAt: payload.updatedAt });
  }, []);
  usePickupRoom(pickup.id, { onLocation });

  const collector = pickup.collector ?? tracking.data?.collector ?? null;
  if (!collector) return null;

  const location = liveLocation ?? tracking.data?.collectorLocation ?? null;
  const destination = pickup.latitude != null && pickup.longitude != null ? { lat: pickup.latitude, lng: pickup.longitude } : null;
  const distance = location && destination ? distanceKm(location, destination) : null;

  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Avatar name={collector.fullName} uri={collector.avatarUrl} size={48} />
        <View style={styles.who}>
          <Text variant="label" tone="muted">
            {t.pickups.yourCollector}
          </Text>
          <Text variant="bodyStrong">{collector.fullName}</Text>
          {collector.vehicleType && (
            <Text variant="small" tone="muted">
              {t.vehicles[collector.vehicleType]}
            </Text>
          )}
        </View>
      </View>

      {live && (
        <View style={styles.distance} accessibilityLiveRegion="polite">
          <Text variant="figure">{distance != null ? formatDistance(distance) : "—"}</Text>
          <Text variant="small" tone="muted">
            {location ? t.pickups.away(format.relative(location.updatedAt)) : t.pickups.waitingLocation}
          </Text>
        </View>
      )}

      {pickup.assignedCollectorId && <ChatButton userId={pickup.assignedCollectorId} name={collector.fullName} />}
      <View style={styles.actions}>
        {collector.phone && (
          <View style={styles.action}>
            <Button
              label={t.common.call}
              variant="secondary"
              icon={Phone}
              onPress={() => void Linking.openURL(`tel:${collector.phone}`)}
            />
          </View>
        )}
        {location && (
          <View style={styles.action}>
            <Button label={t.pickups.viewOnMap} variant="secondary" icon={Navigation} onPress={() => openDirections(location, collector.fullName)} />
          </View>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  who: { flex: 1, gap: 2 },
  distance: { gap: 2 },
  actions: { flexDirection: "row", gap: space.md },
  action: { flex: 1 },
});
