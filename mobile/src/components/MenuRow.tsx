import { ChevronRight, type LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, radius, space } from "@/theme/tokens";

/** A full-width navigation row for settings-style lists. */
export function MenuRow({ icon: Icon, label, hint, onPress }: { icon: LucideIcon; label: string; hint?: string; onPress: () => void }) {
  const { colors, accent } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint ? `${label}. ${hint}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderColor: colors.rule, backgroundColor: pressed ? colors.surfaceSunken : colors.surface }]}
    >
      <View style={[styles.icon, { backgroundColor: accent.soft }]}>
        <Icon size={20} color={accent.text} strokeWidth={iconStroke} aria-hidden />
      </View>
      <View style={styles.text}>
        <Text variant="bodyStrong">{label}</Text>
        {hint && (
          <Text variant="small" tone="muted">
            {hint}
          </Text>
        )}
      </View>
      <ChevronRight size={20} color={colors.inkFaint} strokeWidth={iconStroke} aria-hidden />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radius.lg,
    minHeight: 64,
  },
  icon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 2 },
});
