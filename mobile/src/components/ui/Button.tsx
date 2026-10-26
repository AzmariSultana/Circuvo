import * as Haptics from "expo-haptics";
import type { LucideIcon } from "lucide-react-native";
import { ActivityIndicator, Platform, Pressable, StyleSheet, View, type PressableProps } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { hitTarget, iconSize, iconStroke, radius, space } from "@/theme/tokens";

import { Text } from "./Text";

type Variant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends Omit<PressableProps, "children" | "style"> {
  label: string;
  variant?: Variant;
  icon?: LucideIcon;
  loading?: boolean;
  /** Fire a light haptic on press — use for commit actions. */
  haptic?: boolean;
  fullWidth?: boolean;
  /** Where a button that isn't full width sits in its column. */
  align?: "start" | "center";
  size?: "md" | "lg";
}

export function Button({
  label,
  variant = "primary",
  icon: Icon,
  loading = false,
  haptic = false,
  fullWidth = true,
  align = "start",
  size = "md",
  disabled,
  onPress,
  ...rest
}: ButtonProps) {
  const { colors, accent } = useTheme();
  const isDisabled = disabled || loading;

  const fills: Record<Variant, { bg: string; fg: string; border: string }> = {
    primary: { bg: accent.fill, fg: colors.onAccent, border: accent.fill },
    secondary: { bg: colors.surface, fg: colors.ink, border: colors.ruleStrong },
    ghost: { bg: "transparent", fg: accent.text, border: "transparent" },
    danger: { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerSoft },
  };
  const { bg, fg, border } = fills[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={(event) => {
        if (haptic && Platform.OS !== "web") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress?.(event);
      }}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: size === "lg" ? 56 : hitTarget,
          backgroundColor: bg,
          borderColor: border,
          opacity: isDisabled ? 0.45 : pressed ? 0.82 : 1,
          alignSelf: fullWidth ? "stretch" : align === "center" ? "center" : "flex-start",
        },
      ]}
      {...rest}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          Icon && <Icon size={iconSize.md} color={fg} strokeWidth={iconStroke} style={styles.icon} aria-hidden />
        )}
        <Text variant="bodyStrong" align="center" style={[styles.label, { color: fg }]}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: space.lg,
    justifyContent: "center",
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  // Long labels (Bangla especially) wrap inside the button instead of running past it.
  label: { flexShrink: 1 },
  // The label gives way first; the icon keeps its size in half-width buttons.
  icon: { flexShrink: 0 },
});
