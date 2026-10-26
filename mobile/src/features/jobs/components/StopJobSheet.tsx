import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import type { PickupStopReason } from "@/api/pickups";
import { Button, Card, ErrorState, Field, Text } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { errorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

import { useStopJob } from "../hooks";

/** Inline reason picker for pausing a job; the household is told why. */
export function StopJobSheet({ pickupId, onDone }: { pickupId: string; onDone: () => void }) {
  const { colors, accent } = useTheme();
  const t = useT();
  const stop = useStopJob();
  const [reason, setReason] = useState<PickupStopReason | null>(null);
  const [custom, setCustom] = useState("");

  const canSubmit = reason !== null && (reason !== "OTHER" || custom.trim().length > 0);

  return (
    <Card style={styles.card}>
      <Text variant="h3">{t.collector.pauseTitle}</Text>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {(Object.keys(t.stopReasons) as PickupStopReason[]).map((key) => {
          const selected = key === reason;
          return (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setReason(key)}
              style={[
                styles.option,
                { borderColor: selected ? accent.fill : colors.rule, backgroundColor: selected ? accent.soft : colors.surface },
              ]}
            >
              <Text variant="smallStrong">{t.stopReasons[key]}</Text>
            </Pressable>
          );
        })}
      </View>
      {reason === "OTHER" && <Field label={t.collector.reason} value={custom} onChangeText={setCustom} maxLength={500} />}
      {stop.error && <ErrorState message={errorMessage(stop.error)} />}
      <Button
        label={t.collector.pauseConfirm}
        variant="danger"
        disabled={!canSubmit}
        loading={stop.isPending}
        onPress={() =>
          reason &&
          stop.mutate({ pickupId, reason, customReason: reason === "OTHER" ? custom.trim() : undefined }, { onSuccess: onDone })
        }
      />
      <Button label={t.collector.keepGoing} variant="ghost" onPress={onDone} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  options: { gap: space.sm },
  option: { borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: space.lg, minHeight: 48, justifyContent: "center" },
});
