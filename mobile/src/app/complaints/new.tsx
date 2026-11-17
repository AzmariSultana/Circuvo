import { router, useLocalSearchParams } from "expo-router";
import { useItemLabel } from "@/features/catalog/hooks";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import type { UploadFile } from "@/api/client";
import { MAX_COMPLAINT_PHOTOS } from "@/api/complaints";
import type { PickupSummary } from "@/api/pickups";
import { Button, ErrorState, Field, LoadingState, Screen, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { useCreateComplaint } from "@/features/complaints/hooks";
import { useAssignedJobs, useJobHistory } from "@/features/jobs/hooks";
import { usePickups } from "@/features/pickups/hooks";
import { summarizeCategories } from "@/features/pickups/meta";
import { PhotoPicker } from "@/features/pickups/request/PhotoPicker";
import { errorMessage } from "@/lib/errors";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

const MIN_LENGTH = 10;
const MAX_LENGTH = 1000;
const RECENT_LIMIT = 8;

/** The signed-in user's recent pickups, from whichever side of the job they are on. */
function useMyRecentPickups(): { pickups: PickupSummary[]; isPending: boolean } {
  const { user } = useAuth();
  const isCollector = user?.role === "COLLECTOR";
  const household = usePickups(!isCollector);
  const assigned = useAssignedJobs(isCollector);
  const history = useJobHistory(isCollector);

  if (!isCollector) {
    return { pickups: household.data?.pages.flatMap((p) => p.items).slice(0, RECENT_LIMIT) ?? [], isPending: household.isPending };
  }
  const collected = history.data?.pages.flatMap((p) => p.items) ?? [];
  return { pickups: [...(assigned.data ?? []), ...collected].slice(0, RECENT_LIMIT), isPending: assigned.isPending || history.isPending };
}

export default function NewComplaint() {
  const t = useT();
  const itemLabel = useItemLabel();
  const format = useFormat();
  const { pickupId: preselected } = useLocalSearchParams<{ pickupId?: string }>();
  const { user } = useAuth();
  const { colors, accent } = useTheme();
  const { pickups, isPending } = useMyRecentPickups();
  const create = useCreateComplaint();

  const [pickupId, setPickupId] = useState<string | null>(preselected ?? null);
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<UploadFile[]>([]);
  const [error, setError] = useState<string | null>(null);

  const pickup = pickups.find((p) => p.id === pickupId);
  // The complaint is about the other party on the pickup, when there is one.
  const otherParty =
    user?.role === "COLLECTOR"
      ? pickup && { id: pickup.requesterId, name: pickup.requester?.fullName }
      : pickup?.assignedCollectorId && { id: pickup.assignedCollectorId, name: pickup.collector?.fullName };

  const trimmed = description.trim();
  const valid = pickupId !== null && trimmed.length >= MIN_LENGTH;

  function submit() {
    if (!pickupId) return;
    setError(null);
    create.mutate(
      { pickupId, description: trimmed, photos, againstUserId: otherParty ? otherParty.id : undefined },
      { onSuccess: () => router.back(), onError: (err) => setError(errorMessage(err)) },
    );
  }

  if (isPending) return <LoadingState />;

  return (
    <Screen
      edges={[]}
      keyboard
      footer={<Button label={t.complaints.submit} size="lg" disabled={!valid} loading={create.isPending} onPress={submit} />}
    >
      {error && <ErrorState message={error} />}

      <Text variant="h3">{t.complaints.whichPickup}</Text>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {pickups.length === 0 && (
          <Text variant="small" tone="muted">
            {t.complaints.noPickups}
          </Text>
        )}
        {pickups.map((p) => {
          const selected = p.id === pickupId;
          return (
            <Pressable
              key={p.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setPickupId(p.id)}
              style={[styles.option, { borderColor: selected ? accent.fill : colors.rule, backgroundColor: selected ? accent.soft : colors.surface }]}
            >
              <View style={styles.optionText}>
                <Text variant="smallStrong">{summarizeCategories(p.items, itemLabel)}</Text>
                <Text variant="small" tone="muted">
                  {format.shortDate(p.pickupDate)} · {t.pickupStatus[p.status]}
                </Text>
              </View>
              <View style={[styles.radio, { borderColor: selected ? accent.fill : colors.ruleStrong }]}>
                {selected && <View style={[styles.radioDot, { backgroundColor: accent.fill }]} />}
              </View>
            </Pressable>
          );
        })}
      </View>

      {otherParty && otherParty.name && (
        <Text variant="small" tone="muted">
          {t.complaints.aboutParty(otherParty.name)}
        </Text>
      )}

      <Field
        label={t.complaints.whatHappened}
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={MAX_LENGTH}
        style={styles.description}
        hint={t.complaints.counter(trimmed.length, MAX_LENGTH, MIN_LENGTH)}
      />

      <Text variant="h3">{t.complaints.photos}</Text>
      {/* Complaint photos are capped at 2 MB each server-side. */}
      <PhotoPicker value={photos} onChange={setPhotos} onError={setError} max={MAX_COMPLAINT_PHOTOS} quality={0.4} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  options: { gap: space.sm },
  option: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderWidth: 1.5, borderRadius: radius.lg },
  optionText: { flex: 1, gap: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  description: { minHeight: 120, paddingTop: space.md, textAlignVertical: "top" },
});
