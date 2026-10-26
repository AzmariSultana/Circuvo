import { Text as RNText, type TextProps as RNTextProps } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { typeScale, type TypeVariant } from "@/theme/tokens";

type Tone = "ink" | "muted" | "faint" | "accent" | "onAccent" | "danger" | "success";

export interface TextProps extends RNTextProps {
  variant?: TypeVariant;
  tone?: Tone;
  align?: "left" | "center" | "right";
}

export function Text({ variant = "body", tone = "ink", align, style, ...rest }: TextProps) {
  const { colors, accent } = useTheme();
  const color = {
    ink: colors.ink,
    muted: colors.inkMuted,
    faint: colors.inkFaint,
    accent: accent.text,
    onAccent: colors.onAccent,
    danger: colors.danger,
    success: colors.success,
  }[tone];

  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[typeScale[variant], { color, textAlign: align }, style]}
    />
  );
}
