import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";

import type { PickupSummary } from "@/api/pickups";
import { Button, Card, ErrorState, Field, LedgerRow, Rule, Text } from "@/components/ui";
import { CATEGORY_BY_VALUE } from "@/features/pickups/meta";
import { errorMessage } from "@/lib/errors";
import { formatBdt } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radius, space } from "@/theme/tokens";

import { useSubmitOffer } from "../hooks";

/**
 * Estimated kg per item: the household's own kg figure where given, otherwise an
 * even share of their overall estimate. Only used to preview the offer total.
 */
function estimatedKg(job: PickupSummary): Record<string, number> {
  const overall =
    job.estimatedMinKg != null && job.estimatedMaxKg != null ? (job.estimatedMinKg + job.estimatedMaxKg) / 2 : 0;
  const unknown = job.items.filter((item) => !(item.quantityUnit === "kg" && item.quantity));
  const share = unknown.length > 0 ? overall / unknown.length : 0;
  return Object.fromEntries(
    job.items.map((item) => [item.category, item.quantityUnit === "kg" && item.quantity ? item.quantity : share]),
  );
}

export function OfferForm({ job, onSubmitted }: { job: PickupSummary; onSubmitted: () => void }) {
  const { colors } = useTheme();
  const submit = useSubmitOffer();
  const [rates, setRates] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  const kg = estimatedKg(job);
  const parsed = Object.fromEntries(job.items.map((item) => [item.category, Number(rates[item.category] || 0)]));
  const total = job.items.reduce((sum, item) => sum + parsed[item.category] * kg[item.category], 0);
  const complete = job.items.every((item) => rates[item.category] && parsed[item.category] >= 0);

  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <Text variant="h3">Your offer</Text>
        <Text variant="small" tone="muted">
          Price per kilo for each material. The final amount follows the weights on your scale.
        </Text>
      </View>

      {job.items.map((item) => (
        <View key={item.id} style={[styles.rateRow, { borderColor: colors.ruleStrong }]}>
          <View style={styles.rateLabel}>
            <Text variant="bodyStrong">{CATEGORY_BY_VALUE[item.category]?.label ?? item.category}</Text>
            {kg[item.category] > 0 && (
              <Text variant="small" tone="faint">
                ~{Number(kg[item.category].toFixed(1))} kg
              </Text>
            )}
          </View>
          <Text variant="data" tone="muted">
            ৳
          </Text>
          <TextInput
            value={rates[item.category] ?? ""}
            onChangeText={(text) => setRates((r) => ({ ...r, [item.category]: text.replace(/[^0-9.]/g, "") }))}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.inkFaint}
            accessibilityLabel={`${CATEGORY_BY_VALUE[item.category]?.label ?? item.category} taka per kilogram`}
            style={[styles.rateInput, { color: colors.ink }]}
          />
          <Text variant="data" tone="muted">
            /kg
          </Text>
        </View>
      ))}

      <Rule spacing={0} />
      <LedgerRow label="Estimated total" value={formatBdt(Math.round(total))} />

      <Field label="Message (optional)" value={message} onChangeText={setMessage} maxLength={500} multiline />

      {submit.error && <ErrorState message={errorMessage(submit.error)} />}
      <Button
        label="Send offer"
        size="lg"
        haptic
        disabled={!complete}
        loading={submit.isPending}
        onPress={() =>
          submit.mutate(
            {
              pickupRequestId: job.id,
              bidAmount: Math.round(total),
              bidAmountsPerKg: parsed,
              message: message.trim() || undefined,
            },
            { onSuccess: onSubmitted },
          )
        }
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  heading: { gap: space.xs },
  rateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    minHeight: 56,
  },
  rateLabel: { flex: 1, gap: 2 },
  rateInput: { width: 72, textAlign: "right", fontFamily: fonts.monoBold, fontSize: 20, paddingVertical: space.sm },
});
