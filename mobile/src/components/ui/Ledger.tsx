import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

import { Text } from "./Text";

/** A dotted-leader key/value line, like an entry on a weigh-slip. */
export function LedgerRow({ label, value, mono = true }: { label: string; value: ReactNode; mono?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.row} accessible accessibilityLabel={typeof value === "string" ? `${label}: ${value}` : label}>
      <Text variant="small" tone="muted">
        {label}
      </Text>
      <View style={[styles.leader, { borderColor: colors.ruleStrong }]} />
      {typeof value === "string" || typeof value === "number" ? (
        <Text variant={mono ? "data" : "smallStrong"} align="right" style={styles.value}>
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  );
}

export function Rule({ spacing = space.md }: { spacing?: number }) {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.rule, marginVertical: spacing }} />;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space.sm,
    minHeight: 28,
  },
  // Long values (an email, an address) wrap instead of pushing past the card edge.
  value: { flexShrink: 1 },
  leader: {
    flex: 1,
    minWidth: space.lg,
    borderBottomWidth: 1,
    borderStyle: "dotted",
    marginBottom: 5,
  },
});
