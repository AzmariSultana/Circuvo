import { Banknote, CreditCard, type LucideIcon } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Button, ErrorState, Text } from "@/components/ui";
import { errorMessage } from "@/lib/errors";
import { formatBdt } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, radius, space } from "@/theme/tokens";

import { usePayForPickup, type PayMethod } from "./hooks";

const METHODS: { value: PayMethod; label: string; hint: string; icon: LucideIcon }[] = [
  { value: "cash", label: "Paid in cash", hint: "Record cash handed over at pickup", icon: Banknote },
  { value: "online", label: "Pay online", hint: "Card or mobile banking via SSLCommerz", icon: CreditCard },
];

/** Inline payment step for a completed pickup the collector hasn't paid for yet. */
export function PaySheet({ pickupId, amount, onDone }: { pickupId: string; amount: number; onDone: () => void }) {
  const { colors, accent } = useTheme();
  const pay = usePayForPickup();
  const [method, setMethod] = useState<PayMethod | null>(null);

  return (
    <View style={styles.sheet}>
      <View style={styles.amount}>
        <Text variant="label" tone="muted">
          Amount due
        </Text>
        <Text variant="figure">{formatBdt(Math.round(amount * 100) / 100)}</Text>
      </View>
      <View accessibilityRole="radiogroup" style={styles.methods}>
        {METHODS.map(({ value, label, hint, icon: Icon }) => {
          const active = method === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={`${label}. ${hint}`}
              onPress={() => setMethod(value)}
              style={[styles.method, { borderColor: active ? accent.fill : colors.rule, backgroundColor: active ? accent.soft : colors.surface }]}
            >
              <Icon size={22} color={active ? accent.text : colors.inkMuted} strokeWidth={iconStroke} aria-hidden />
              <View style={styles.methodText}>
                <Text variant="smallStrong">{label}</Text>
                <Text variant="small" tone="muted">
                  {hint}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {pay.error && <ErrorState message={errorMessage(pay.error)} />}
      <Button
        label={method === "online" ? "Continue to checkout" : "Confirm payment"}
        haptic
        disabled={!method}
        loading={pay.isPending}
        onPress={() => method && pay.mutate({ pickupId, method }, { onSuccess: onDone })}
      />
      <Button label="Not now" variant="ghost" onPress={onDone} />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: space.md, marginTop: space.sm },
  amount: { gap: 2 },
  methods: { gap: space.sm },
  method: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.md, borderWidth: 1.5, borderRadius: radius.md },
  methodText: { flex: 1, gap: 2 },
});
