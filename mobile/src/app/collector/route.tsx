import { router } from "expo-router";
import { useItemLabel } from "@/features/catalog/hooks";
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
import { useT } from "@/i18n/I18nProvider";
import { errorMessage } from "@/lib/errors";
import { formatDistance } from "@/lib/geo";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

/** Plans today's assigned stops into an efficient order, then starts the route. */
export default function RoutePlanner() {
  const t = useT();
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
        title={t.route.noOrigin}
        body={t.route.noOriginBody}
      />
    );
  } else if (suggested.error) {
    body = <ErrorState message={errorMessage(suggested.error)} onRetry={refresh} />;
  } else if (suggested.data) {
    body = <SuggestedRouteView route={suggested.data} />;
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader eyebrow={t.route.eyebrow} title={t.route.title} />
      <VerificationBanner />
      {body}
    </Screen>
  );
}

function SuggestedRouteView({ route }: { route: SuggestedRoute }) {
  const { colors } = useTheme();
  const t = useT();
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
        <EmptyState icon={RouteIcon} title={t.route.noStops} body={t.route.noStopsBody} />
      ) : (
        <>
          <Card tone="accent" style={styles.summary}>
            <Summary label={t.route.stops} value={String(included.length)} />
            <Summary label={t.route.distance} value={formatDistance(totalKm)} />
            <Summary label={t.route.driveTime} value={t.common.minutes(Math.round(totalMinutes))} />
          </Card>

          <Text variant="small" tone="muted">
            {t.route.intro}
          </Text>

          <View style={[styles.rail, { borderLeftColor: colors.ruleStrong }]}>
            {route.stops.map((stop, index) => (
              <StopRow
                key={stop.pickup.id}
                index={index + 1}
                pickup={stop.pickup}
                detail={`${formatDistance(stop.distanceFromPrevKm)} · ${t.common.minutes(Math.round(stop.etaMinutes))}`}
                included={!excluded.has(stop.pickup.id)}
                onToggle={() => toggle(stop.pickup.id)}
              />
            ))}
          </View>

          {start.error && <ErrorState message={errorMessage(start.error)} />}
          <Button
            label={t.route.start(included.length)}
            size="lg"
            haptic
            disabled={included.length === 0}
            loading={start.isPending}
            onPress={() => start.mutate(included.map((stop) => stop.pickup.id))}
          />
        </>
      )}

      <PickupList title={t.route.nearby} pickups={route.nearbyOpenPickups} stamp={{ label: t.jobs.open, tone: "warning" }} />
      <PickupList title={t.route.upcoming} pickups={route.upcomingPickups} />
    </View>
  );
}

function ActiveRouteView({ route }: { route: ActiveRoute }) {
  const t = useT();
  const remaining = route.stops.filter((stop) => stop.status === "QUEUED").length;
  return (
    <View style={styles.section}>
      <Card tone="accent" style={styles.summary}>
        <Summary label={t.route.remaining} value={String(remaining)} />
        <Summary label={t.route.visited} value={String(route.stops.filter((s) => s.status === "VISITED").length)} />
        <Summary label={t.route.skipped} value={String(route.stops.filter((s) => s.status === "SKIPPED").length)} />
      </Card>
      {route.stops.map((stop) => (
        <Card key={stop.pickup.id} style={styles.activeStop}>
          <Text variant="data" tone="faint">
            {String(stop.sequence).padStart(2, "0")}
          </Text>
          <View style={styles.stopText}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {stop.pickup.requester?.fullName ?? t.common.household}
            </Text>
            <Text variant="small" tone="muted" numberOfLines={1}>
              {stop.pickup.pickupFormattedAddress}
            </Text>
          </View>
          <Stamp
            label={stop.status === "QUEUED" ? t.route.queued : stop.status === "VISITED" ? t.route.visited : t.route.skipped}
            tone={stop.status === "VISITED" ? "success" : stop.status === "SKIPPED" ? "neutral" : "accent"}
          />
        </Card>
      ))}
      {remaining > 0 && <Button label={t.route.goToStop} size="lg" onPress={() => router.navigate("/collector")} />}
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
  const t = useT();
  const itemLabel = useItemLabel();
  const name = pickup.requester?.fullName ?? t.common.household;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: included }}
      accessibilityLabel={t.route.stopLabel(index, name, detail)}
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
            {name}
          </Text>
          <Text variant="small" tone="muted" numberOfLines={1}>
            {summarizeCategories(pickup.items, itemLabel)} · {pickup.pickupFormattedAddress}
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
