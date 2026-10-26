import { Pressable, StyleSheet, View, type ViewProps } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

export interface CardProps extends ViewProps {
  /** Makes the whole card a single touch target. */
  onPress?: () => void;
  accessibilityLabel?: string;
  tone?: "surface" | "accent";
  padded?: boolean;
}

/** Hairline-ruled sheet — the app's base container. No drop shadows by design. */
export function Card({ onPress, tone = "surface", padded = true, style, children, ...rest }: CardProps) {
  const { colors, accent } = useTheme();
  const surface = {
    backgroundColor: tone === "accent" ? accent.soft : colors.surface,
    borderColor: tone === "accent" ? accent.soft : colors.rule,
    padding: padded ? space.lg : 0,
  };

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.base, surface, pressed && { borderColor: colors.ruleStrong, opacity: 0.9 }, style]}
        {...rest}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View style={[styles.base, surface, style]} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth * 2,
    overflow: "hidden",
  },
});
