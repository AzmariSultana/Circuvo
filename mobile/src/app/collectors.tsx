import { router, Stack, useLocalSearchParams } from "expo-router";
import { Check, Star, Users, X } from "lucide-react-native";
import { useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, View } from "react-native";

import type { CollectorListing } from "@/api/collectors";
import type { VehicleType } from "@/api/types";
import { Avatar } from "@/components/Avatar";
import { Button, EmptyState, ErrorState, IconButton, Screen, Segmented, Skeleton, Text } from "@/components/ui";
import { useCollectors } from "@/features/collectors/hooks";
import { MAX_PREFERRED, preferredCollectors, usePreferredCollectors } from "@/features/collectors/selection";
import { VEHICLE_LABELS } from "@/features/pickups/meta";
import { useProfile } from "@/features/profile/hooks";
import { errorMessage } from "@/lib/errors";
import { formatDistance } from "@/lib/geo";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

type Sort = "rating" | "nearest";

/** Verified collector directory. Picking collectors here sends the next pickup request to them first. */
export default function Collectors() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { data: profile } = useProfile();
  const selected = usePreferredCollectors();
  const [sort, setSort] = useState<Sort>("rating");
  const [vehicle, setVehicle] = useState<VehicleType | undefined>();

  // "Nearest" measures from the household's saved address.
  const origin =
    profile?.latitude != null && profile.longitude != null ? { lat: profile.latitude, lng: profile.longitude } : undefined;
  const canSortByDistance = origin !== undefined;
  const { data, isPending, error, refetch } = useCollectors({
    sort: sort === "nearest" && canSortByDistance ? "nearest" : "rating",
    vehicleType: vehicle,
    ...origin,
  });

  function done() {
    if (from === "request" || router.canGoBack()) router.back();
    else router.replace("/request");
  }

  const footer =
    selected.length > 0 ? (
      <Button
        label={from === "request" ? `Use ${selected.length} selected` : `Request a pickup from ${selected.length}`}
        size="lg"
        haptic
        onPress={from === "request" ? done : () => router.replace("/request")}
      />
    ) : undefined;

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen scroll={false} footer={footer}>
        <FlatList
          data={data ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <View style={styles.titleText}>
                  <Text variant="label" tone="accent">
                    Verified collectors
                  </Text>
                  <Text variant="h1" accessibilityRole="header">
                    Collectors
                  </Text>
                </View>
                <IconButton icon={X} label="Close" onPress={() => router.back()} />
              </View>
              <Text variant="small" tone="muted">
                Select up to {MAX_PREFERRED} to offer your next pickup to them first.
              </Text>
              <Segmented
                value={sort}
                onChange={setSort}
                options={[
                  { value: "rating", label: "Top rated" },
                  { value: "nearest", label: canSortByDistance ? "Nearest" : "Nearest (add address)" },
                ]}
              />
              <VehicleFilter value={vehicle} onChange={setVehicle} />
              {error && <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />}
              {isPending && [0, 1, 2].map((i) => <Skeleton key={i} height={84} />)}
            </View>
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          renderItem={({ item }) => (
            <CollectorRow
              collector={item}
              selected={selected.some((c) => c.id === item.id)}
              disabled={selected.length >= MAX_PREFERRED}
              onToggle={() => preferredCollectors.toggle({ id: item.id, fullName: item.fullName })}
            />
          )}
          ListEmptyComponent={
            isPending || error ? undefined : (
              <EmptyState icon={Users} title="No collectors match" body="Try another vehicle type." />
            )
          }
        />
      </Screen>
    </>
  );
}

function VehicleFilter({ value, onChange }: { value: VehicleType | undefined; onChange: (v: VehicleType | undefined) => void }) {
  const { colors, accent } = useTheme();
  const options: { value: VehicleType | undefined; label: string }[] = [
    { value: undefined, label: "Any vehicle" },
    ...(Object.keys(VEHICLE_LABELS) as VehicleType[]).map((v) => ({ value: v, label: VEHICLE_LABELS[v] })),
  ];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.label}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => onChange(option.value)}
            style={[styles.chip, { borderColor: active ? accent.fill : colors.rule, backgroundColor: active ? accent.soft : colors.surface }]}
          >
            <Text variant="smallStrong" tone={active ? "accent" : "muted"}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function CollectorRow({
  collector,
  selected,
  disabled,
  onToggle,
}: {
  collector: CollectorListing;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const { colors, accent } = useTheme();
  const meta = [VEHICLE_LABELS[collector.vehicleType], collector.serviceArea].filter(Boolean).join(" · ");

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled: disabled && !selected }}
      accessibilityLabel={`${collector.fullName}, ${meta}`}
      disabled={disabled && !selected}
      onPress={onToggle}
      style={[
        styles.row,
        { borderColor: selected ? accent.fill : colors.rule, backgroundColor: selected ? accent.soft : colors.surface },
        disabled && !selected && { opacity: 0.5 },
      ]}
    >
      <Avatar name={collector.fullName} uri={collector.avatarUrl} size={48} />
      <View style={styles.rowText}>
        <Text variant="bodyStrong">{collector.fullName}</Text>
        <Text variant="small" tone="muted" numberOfLines={1}>
          {meta}
        </Text>
        <View style={styles.rowMeta}>
          <Star size={14} color={accent.text} fill={accent.text} aria-hidden />
          <Text variant="data">
            {collector.averageRating != null ? collector.averageRating.toFixed(1) : "New"}
            {collector.totalRatings > 0 ? ` (${collector.totalRatings})` : ""}
          </Text>
          {collector.distanceKm != null && (
            <Text variant="data" tone="muted">
              · {formatDistance(collector.distanceKm)}
            </Text>
          )}
        </View>
      </View>
      <View style={[styles.check, { borderColor: selected ? accent.fill : colors.ruleStrong, backgroundColor: selected ? accent.fill : "transparent" }]}>
        {selected && <Check size={14} color={colors.onAccent} strokeWidth={3} aria-hidden />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: space.xxxl, width: "100%", maxWidth: 640, alignSelf: "center" },
  header: { gap: space.md, marginBottom: space.lg },
  titleRow: { flexDirection: "row", alignItems: "flex-start" },
  titleText: { flex: 1, gap: space.xs },
  chips: { gap: space.sm },
  chip: { borderWidth: 1.5, borderRadius: radius.pill, paddingHorizontal: space.lg, minHeight: 40, justifyContent: "center" },
  separator: { height: space.sm },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderWidth: 1.5, borderRadius: radius.lg },
  rowText: { flex: 1, gap: 2 },
  rowMeta: { flexDirection: "row", alignItems: "center", gap: space.xs, marginTop: 2 },
  check: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
});
