import { Navigation, Pause, Phone, Radio } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Linking, StyleSheet, TextInput, View } from "react-native";

import type { PickupSummary } from "@/api/pickups";
import { Button, Card, ErrorState, Stamp, Text } from "@/components/ui";
import { ChatButton } from "@/features/chat/ChatButton";
import { usePickupRoom } from "@/features/pickups/hooks";
import { describeWeight, pickupStatus, summarizeCategories } from "@/features/pickups/meta";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { openDirections } from "@/lib/geo";
import type { PickupErrorPayload } from "@/lib/socket";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, iconStroke, radius, space } from "@/theme/tokens";

import { emitStatus, emitWeights } from "../hooks";
import { useLocationBroadcast } from "../useLocationBroadcast";

import { JobStepper } from "./JobStepper";
import { StopJobSheet } from "./StopJobSheet";
import { itemKey, useItemLabel } from "@/features/catalog/hooks";

/** The collector's current job: one big next action per stage, sized for outdoor use. */
export function ActiveJobCard({ job }: { job: PickupSummary }) {
  const { colors, accent } = useTheme();
  const t = useT();
  const itemLabel = useItemLabel();
  const format = useFormat();
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [weights, setWeights] = useState<Record<string, string>>({});

  const onError = useCallback((payload: PickupErrorPayload) => {
    setError(payload.error.message);
    setSending(false);
  }, []);
  usePickupRoom(job.id, { onError });
  // The server confirms a transition by changing `job.status`; that ends the pending state.
  const [sentFor, setSentFor] = useState(job.status);
  if (sentFor !== job.status) {
    setSentFor(job.status);
    setSending(false);
  }

  const broadcast = useLocationBroadcast(job.id, job.status === "EN_ROUTE");
  const destination = job.latitude != null && job.longitude != null ? { lat: job.latitude, lng: job.longitude } : null;
  const status = pickupStatus(job.status, t);
  const weight = describeWeight(job.items, job.estimatedMinKg, job.estimatedMaxKg, t);

  function send(action: () => void) {
    setError(null);
    setSending(true);
    action();
  }

  const parsedWeights = Object.fromEntries(job.items.map((item) => [itemKey(item), Number(weights[itemKey(item)])]));
  const weightsValid = job.items.every((item) => parsedWeights[itemKey(item)] > 0);

  if (stopping) return <StopJobSheet pickupId={job.id} onDone={() => setStopping(false)} />;

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Stamp label={status.label} tone={status.tone} />
          <Text variant="h2">{job.requester?.fullName ?? t.common.household}</Text>
          <Text variant="small" tone="muted">
            {job.pickupFormattedAddress}
          </Text>
        </View>
      </View>

      <JobStepper status={job.status} />

      <View style={[styles.slip, { borderColor: colors.rule }]}>
        <Text variant="smallStrong">{summarizeCategories(job.items, itemLabel, 4)}</Text>
        <Text variant="data" tone="muted">
          {[format.shortDate(job.pickupDate), weight].filter(Boolean).join(" · ")}
        </Text>
        {job.wasteDescription && (
          <Text variant="small" tone="muted">
            {job.wasteDescription}
          </Text>
        )}
      </View>

      {job.status === "EN_ROUTE" && (
        <View style={styles.broadcast} accessibilityLiveRegion="polite">
          <Radio size={16} color={broadcast === "active" ? accent.text : colors.danger} strokeWidth={iconStroke} aria-hidden />
          <Text variant="small" tone={broadcast === "active" ? "accent" : "danger"}>
            {broadcast === "active"
              ? t.collector.sharing
              : broadcast === "denied"
                ? t.collector.sharingDenied
                : t.collector.sharingStarting}
          </Text>
        </View>
      )}

      {job.status === "ARRIVED" && (
        <View style={styles.weighIn}>
          <Text variant="h3">{t.collector.weighTitle}</Text>
          {job.items.map((item) => (
            <View key={item.id} style={[styles.weightRow, { borderColor: colors.ruleStrong }]}>
              <Text variant="bodyStrong" style={styles.weightLabel}>
                {itemLabel(item)}
              </Text>
              <TextInput
                value={weights[itemKey(item)] ?? ""}
                onChangeText={(text) => setWeights((w) => ({ ...w, [itemKey(item)]: text.replace(/[^0-9.]/g, "") }))}
                keyboardType="decimal-pad"
                placeholder="0.0"
                placeholderTextColor={colors.inkFaint}
                accessibilityLabel={t.collector.weightLabel(itemLabel(item))}
                style={[styles.weightInput, { color: colors.ink }]}
              />
              <Text variant="data" tone="muted">
                {t.common.kgUnit}
              </Text>
            </View>
          ))}
        </View>
      )}

      {job.status === "VERIFYING_WEIGHTS" && (
        <Text tone="muted">{t.collector.waitingConfirm}</Text>
      )}

      {error && <ErrorState message={error} />}

      {job.status === "ASSIGNED" && (
        <Button label={t.collector.startTrip} size="lg" haptic loading={sending} onPress={() => send(() => emitStatus(job.id, "EN_ROUTE"))} />
      )}
      {job.status === "EN_ROUTE" && (
        <Button label={t.collector.arrived} size="lg" haptic loading={sending} onPress={() => send(() => emitStatus(job.id, "ARRIVED"))} />
      )}
      {job.status === "ARRIVED" && (
        <Button
          label={t.collector.submitWeights}
          size="lg"
          haptic
          disabled={!weightsValid}
          loading={sending}
          onPress={() => send(() => emitWeights(job.id, parsedWeights))}
        />
      )}

      <ChatButton userId={job.requesterId} name={job.requester?.fullName} />
      <View style={styles.secondary}>
        {destination && (
          <View style={styles.secondaryItem}>
            <Button label={t.common.directions} variant="secondary" icon={Navigation} onPress={() => openDirections(destination, job.pickupFormattedAddress)} />
          </View>
        )}
        {job.requester?.phone && (
          <View style={styles.secondaryItem}>
            <Button label={t.common.call} variant="secondary" icon={Phone} onPress={() => void Linking.openURL(`tel:${job.requester?.phone}`)} />
          </View>
        )}
      </View>
      {job.status !== "VERIFYING_WEIGHTS" && (
        <Button label={t.collector.pause} variant="ghost" icon={Pause} onPress={() => setStopping(true)} />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg },
  header: { flexDirection: "row", gap: space.md },
  headerText: { flex: 1, gap: space.xs },
  slip: { borderTopWidth: 1, borderBottomWidth: 1, borderStyle: "dashed", paddingVertical: space.md, gap: space.xs },
  broadcast: { flexDirection: "row", alignItems: "center", gap: space.sm },
  weighIn: { gap: space.sm },
  weightRow: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    minHeight: 56,
    gap: space.sm,
  },
  weightLabel: { flex: 1 },
  weightInput: { width: 96, textAlign: "right", fontFamily: fonts.monoBold, fontSize: 22, paddingVertical: space.sm },
  secondary: { flexDirection: "row", gap: space.md },
  secondaryItem: { flex: 1 },
});
