import { useState } from "react";
import { itemKgRange } from "@/features/pickups/amount";
import { StyleSheet, TextInput, View } from "react-native";

import type { PickupSummary } from "@/api/pickups";
import { Button, Card, ErrorState, Field, LedgerRow, Rule, Text } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { errorMessage } from "@/lib/errors";
import { formatBdt } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, radius, space } from "@/theme/tokens";

import { useSubmitOffer } from "../hooks";
import { itemKey, useItemLabel } from "@/features/catalog/hooks";

/** Estimated kg per item: the middle of its range, the same figure the server uses for the offer total. */
function estimatedKg(job: PickupSummary): Record<string, number> {
  return Object.fromEntries(
    job.items.map((item) => {
      const { min, max } = itemKgRange(item);
      return [itemKey(item), (min + max) / 2];
    }),
  );
}

export function OfferForm({ job, onSubmitted }: { job: PickupSummary; onSubmitted: () => void }) {
  const { colors } = useTheme();
  const t = useT();
  const itemLabel = useItemLabel();
  const submit = useSubmitOffer();
  const [rates, setRates] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  const kg = estimatedKg(job);
  const parsed = Object.fromEntries(job.items.map((item) => [itemKey(item), Number(rates[itemKey(item)] || 0)]));
  const total = job.items.reduce((sum, item) => sum + parsed[itemKey(item)] * kg[itemKey(item)], 0);
  const complete = job.items.every((item) => rates[itemKey(item)] && parsed[itemKey(item)] >= 0);

  return (
    <Card style={styles.card}>
      <View style={styles.heading}>
        <Text variant="h3">{t.jobs.yourOffer}</Text>
        <Text variant="small" tone="muted">
          {t.jobs.offerHint}
        </Text>
      </View>

      {job.items.map((item) => (
        <View key={item.id} style={[styles.rateRow, { borderColor: colors.ruleStrong }]}>
          <View style={styles.rateLabel}>
            <Text variant="bodyStrong">{itemLabel(item)}</Text>
            {kg[itemKey(item)] > 0 && (
              <Text variant="small" tone="faint">
                ~{t.common.kg(String(Number(kg[itemKey(item)].toFixed(1))))}
              </Text>
            )}
          </View>
          <Text variant="data" tone="muted">
            ৳
          </Text>
          <TextInput
            value={rates[itemKey(item)] ?? ""}
            onChangeText={(text) => setRates((r) => ({ ...r, [itemKey(item)]: text.replace(/[^0-9.]/g, "") }))}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.inkFaint}
            accessibilityLabel={t.jobs.ratePerKg(itemLabel(item))}
            style={[styles.rateInput, { color: colors.ink }]}
          />
          <Text variant="data" tone="muted">
            /{t.common.kgUnit}
          </Text>
        </View>
      ))}

      <Rule spacing={0} />
      <LedgerRow label={t.jobs.estimatedTotal} value={formatBdt(Math.round(total))} />

      <Field label={t.jobs.messageOptional} value={message} onChangeText={setMessage} maxLength={500} multiline />

      {submit.error && <ErrorState message={errorMessage(submit.error)} />}
      <Button
        label={t.jobs.sendOffer}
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
