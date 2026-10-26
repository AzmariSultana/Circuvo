import type { LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, View, type PressableProps } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { hitTarget, iconSize, iconStroke, radius } from "@/theme/tokens";

export interface IconButtonProps extends Omit<PressableProps, "children" | "style"> {
  icon: LucideIcon;
  /** Required: icon-only controls must have an accessible name. */
  label: string;
  badge?: boolean;
}

export function IconButton({ icon: Icon, label, badge = false, ...rest }: IconButtonProps) {
  const { colors, accent } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [styles.base, { backgroundColor: pressed ? colors.surfaceSunken : "transparent" }]}
      {...rest}
    >
      <Icon size={iconSize.lg} color={colors.ink} strokeWidth={iconStroke} />
      {badge && <View style={[styles.badge, { backgroundColor: accent.fill, borderColor: colors.bg }]} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: hitTarget,
    height: hitTarget,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 11,
    right: 11,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
});
