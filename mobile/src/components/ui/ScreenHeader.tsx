import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { space } from "@/theme/tokens";

import { Text } from "./Text";

/** Large in-content title used on tab roots (tabs hide the native header). */
export function ScreenHeader({ eyebrow, title, trailing }: { eyebrow?: string; title: string; trailing?: ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={styles.titles}>
        {eyebrow && (
          <Text variant="label" tone="muted">
            {eyebrow}
          </Text>
        )}
        <Text variant="h1" accessibilityRole="header">
          {title}
        </Text>
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md },
  titles: { flex: 1, gap: space.xs },
});
