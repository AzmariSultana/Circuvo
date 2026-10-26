import type { LucideIcon } from "lucide-react-native";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";

import { Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, radius, space } from "@/theme/tokens";

export interface TabItem {
  name: string;
  label: string;
  icon: LucideIcon;
  /** Rendered as the raised centre action instead of a plain tab. */
  primary?: boolean;
}

interface TabBarProps {
  items: TabItem[];
  activeName: string;
  onSelect: (name: string) => void;
}

/** Ruled bottom bar with an optional raised primary action. Kept to ≤5 destinations. */
export function TabBar({ items, activeName, onSelect }: TabBarProps) {
  const { colors, accent } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        { backgroundColor: colors.surface, borderTopColor: colors.rule, paddingBottom: Math.max(insets.bottom, space.sm) },
      ]}
    >
      {items.map(({ name, label, icon: Icon, primary }) => {
        const active = name === activeName;
        const press = () => {
          if (Platform.OS !== "web") void Haptics.selectionAsync();
          onSelect(name);
        };

        if (primary) {
          return (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={press}
              style={styles.item}
            >
              {({ pressed }) => (
                <View style={[styles.primary, { backgroundColor: accent.fill, opacity: pressed ? 0.85 : 1 }]}>
                  <Icon size={24} color={colors.onAccent} strokeWidth={2} aria-hidden />
                </View>
              )}
            </Pressable>
          );
        }

        return (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: active }}
            onPress={press}
            style={styles.item}
          >
            <View style={[styles.indicator, { backgroundColor: active ? accent.fill : "transparent" }]} />
            <Icon size={22} color={active ? accent.text : colors.inkFaint} strokeWidth={active ? 2 : iconStroke} aria-hidden />
            <Text variant="small" style={[styles.label, { color: active ? accent.text : colors.inkMuted }]} numberOfLines={1}>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth * 2,
    paddingTop: space.xs,
  },
  item: {
    flex: 1,
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  indicator: { position: "absolute", top: -space.xs, width: 28, height: 3, borderRadius: 2 },
  label: { fontSize: 11, lineHeight: 14 },
  primary: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    transform: [{ translateY: -10 }],
  },
});
