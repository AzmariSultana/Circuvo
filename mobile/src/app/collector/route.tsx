import { router } from "expo-router";
import { Check, MapPinOff, Route as RouteIcon } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { ApiError } from "@/api/client";
import type { PickupSummary } from "@/api/pickups";
import type { ActiveRoute, SuggestedRoute } from "@/api/routes";
import { Button, Card, EmptyState, ErrorState, Screen, ScreenHeader, Skeleton, Stamp, Text, type StampTone } from "@/components/ui";
import { VerificationBanner } from "@/features/jobs/components/VerificationBanner";
import { PickupRow } from "@/features/pickups/components/PickupRow";
import { summarizeCategories } from "@/features/pickups/meta";
import { useActiveRoute, useStartRoute, useSuggestedRoute } from "@/features/route/hooks";
import { errorMessage } from "@/lib/errors";
import { formatDistance } from "@/lib/geo";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

/** Plans today's assigned stops into an efficient order, then starts the route. */
export default function RoutePlanner() {
  const active = useActiveRoute();
  const suggested = useSuggestedRoute(active.isSuccess && active.data === null);
  const refreshing = active.isRefetching || suggested.isRefetching;

  function refresh() {
    void active.refetch();
    if (!active.data) void suggested.refetch();
  }

  let body;
  if (active.isPending || (active.data === null && suggested.isPending)) {
    body = <Skeleton height={280} />;
  } else if (active.error) {
    body = <ErrorState message={errorMessage(active.error)} onRetry={refresh} />;
  } else if (active.data) {
    body = <ActiveRouteView route={active.data} />;
  } else if (suggested.error instanceof ApiError && suggested.error.code === "NO_ORIGIN") {
    body = (
      <EmptyState
        icon={MapPinOff}
        title="Set your service area first"
        body="Routes start from your service area. Add it to your collector profile on the web dashboard."
      />
    );
  } else if (suggested.error) {
    body = <ErrorState message={errorMessage(suggested.error)} onRetry={refresh} />;
  } else if (suggested.data) {
    body = <SuggestedRouteView route={suggested.data} />;
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader eyebrow="Today" title="Route" />
      <VerificationBanner />
      {body}
    </Screen>
  );
}

function SuggestedRouteView({ route }: { route: SuggestedRoute }) {
  const { colors } = useTheme();
  const start = useStartRoute();
  const [excluded, setExcluded] = useState<Set<string>>(new Set());

  const included = route.stops.filter((stop) => !excluded.has(stop.pickup.id));
  const totalKm = included.reduce((sum, stop) => sum + stop.distanceFromPrevKm, 0);
  const totalMinutes = included.reduce((sum, stop) => sum + stop.etaMinutes, 0);

  function toggle(pickupId: string) {
    setExcluded((previous) => {
      const next = new Set(previous);
      if (next.has(pickupId)) next.delete(pickupId);
      else next.add(pickupId);
      return next;
    });
  }

  return (
    <View style={styles.section}>
      {route.stops.length === 0 ? (
        <EmptyState icon={RouteIcon} title="No stops today" body="Pickups assigned to you for today will be planned into a route here." />
      ) : (
        <>
          <Card tone="accent" style={styles.summary}>
            <Summary label="Stops" value={String(included.length)} />
            <Summary label="Distance" value={formatDistance(totalKm)} />
            <Summary label="Drive time" value={`${Math.round(totalMinutes)} min`} />
          </Card>

          <Text variant="small" tone="muted">
            Suggested order from your service area. Untick a stop to leave it out.
          </Text>

          <View style={[styles.rail, { borderLeftColor: colors.ruleStrong }]}>
            {route.stops.map((stop, index) => (
              <StopRow
                key={stop.pickup.id}
                index={index + 1}
                pickup={stop.pickup}
                detail={`${formatDistance(stop.distanceFromPrevKm)} · ${Math.round(stop.etaMinutes)} min`}
                included={!excluded.has(stop.pickup.id)}
                onToggle={() => toggle(stop.pickup.id)}
              />
            ))}
          </View>

          {start.error && <ErrorState message={errorMessage(start.error)} />}
          <Button
            label={`Start route with ${included.length} stop${included.length === 1 ? "" : "s"}`}
            size="lg"
            haptic
            disabled={included.length === 0}
            loading={start.isPending}
            onPress={() => start.mutate(included.map((stop) => stop.pickup.id))}
          />
        </>
      )}

      <PickupList title="Open requests along the way" pickups={route.nearbyOpenPickups} stamp={{ label: "Open", tone: "warning" }} />
      <PickupList title="Coming up" pickups={route.upcomingPickups} />
    </View>
  );
}

function ActiveRouteView({ route }: { route: ActiveRoute }) {
  const remaining = route.stops.filter((stop) => stop.status === "QUEUED").length;
  return (
    <View style={styles.section}>
      <Card tone="accent" style={styles.summary}>
        <Summary label="Remaining" value={String(remaining)} />
        <Summary label="Visited" value={String(route.stops.filter((s) => s.status === "VISITED").length)} />
        <Summary label="Skipped" value={String(route.stops.filter((s) => s.status === "SKIPPED").length)} />
      </Card>
      {route.stops.map((stop) => (
        <Card key={stop.pickup.id} style={styles.activeStop}>
          <Text variant="data" tone="faint">
            {String(stop.sequence).padStart(2, "0")}
          </Text>
          <View style={styles.stopText}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {stop.pickup.requester?.fullName ?? "Household"}
            </Text>
            <Text variant="small" tone="muted" numberOfLines={1}>
              {stop.pickup.pickupFormattedAddress}
            </Text>
          </View>
          <Stamp
            label={stop.status === "QUEUED" ? "Queued" : stop.status === "VISITED" ? "Visited" : "Skipped"}
            tone={stop.status === "VISITED" ? "success" : stop.status === "SKIPPED" ? "neutral" : "accent"}
          />
        </Card>
      ))}
      {remaining > 0 && <Button label="Go to current stop" size="lg" onPress={() => router.navigate("/collector")} />}
    </View>
  );
}

function StopRow({
  index,
  pickup,
  detail,
  included,
  onToggle,
}: {
  index: number;
  pickup: PickupSummary;
  detail: string;
  included: boolean;
  onToggle: () => void;
}) {
  const { colors, accent } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: included }}
      accessibilityLabel={`Stop ${index}: ${pickup.requester?.fullName ?? "Household"}, ${detail}`}
      onPress={onToggle}
      style={[styles.stop, { opacity: included ? 1 : 0.5 }]}
    >
      <View style={[styles.stopIndex, { backgroundColor: included ? accent.fill : colors.surfaceSunken }]}>
        <Text variant="smallStrong" style={{ color: included ? colors.onAccent : colors.inkMuted }}>
          {index}
        </Text>
      </View>
      <View style={[styles.stopCard, { backgroundColor: colors.surface, borderColor: colors.rule }]}>
        <View style={styles.stopText}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {pickup.requester?.fullName ?? "Household"}
          </Text>
          <Text variant="small" tone="muted" numberOfLines={1}>
            {summarizeCategories(pickup.items)} · {pickup.pickupFormattedAddress}
          </Text>
          <Text variant="data" tone="faint">
            {detail}
          </Text>
        </View>
        <View
          style={[styles.check, { borderColor: included ? accent.fill : colors.ruleStrong, backgroundColor: included ? accent.fill : "transparent" }]}
        >
          {included && <Check size={14} color={colors.onAccent} strokeWidth={3} aria-hidden />}
        </View>
      </View>
    </Pressable>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryItem}>
      <Text variant="label" tone="accent">
        {label}
      </Text>
      <Text variant="figure" style={styles.summaryFigure}>
        {value}
      </Text>
    </View>
  );
}

function PickupList({ title, pickups, stamp }: { title: string; pickups: PickupSummary[]; stamp?: { label: string; tone: StampTone } }) {
  if (pickups.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text variant="h2">{title}</Text>
      {pickups.map((pickup) => (
        <PickupRow
          key={pickup.id}
          pickup={pickup}
          stamp={stamp}
          onPress={() => router.push({ pathname: "/collector/jobs/[id]", params: { id: pickup.id } })}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.md },
  summary: { flexDirection: "row", justifyContent: "space-between" },
  summaryItem: { gap: 2 },
  summaryFigure: { fontSize: 22, lineHeight: 26 },
  rail: { borderLeftWidth: 2, borderStyle: "dashed", marginLeft: 15, paddingLeft: 0, gap: space.md },
  stop: { flexDirection: "row", alignItems: "center", gap: space.md, marginLeft: -16 },
  stopIndex: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  stopCard: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderWidth: 1, borderRadius: radius.lg },
  stopText: { flex: 1, gap: 2 },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  activeStop: { flexDirection: "row", alignItems: "center", gap: space.md },
});
