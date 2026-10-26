import { Platform, Text as RNText, type TextProps as RNTextProps } from "react-native";

import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { bengaliFonts, typeScale, type TypeVariant } from "@/theme/tokens";

type Tone = "ink" | "muted" | "faint" | "accent" | "onAccent" | "danger" | "success";

export interface TextProps extends RNTextProps {
  variant?: TypeVariant;
  tone?: Tone;
  align?: "left" | "center" | "right";
}

/** Bengali conjuncts and vowel signs need extra vertical room. */
const BENGALI_LINE_HEIGHT = 1.18;

/**
 * Android sizes a label to its measured width and then rounds that down to whole
 * pixels; when the text needs a fraction more, the last word (or the last letter of
 * a single word) moves to a second line that's cut off — "সাইন আউট" showed as
 * "সাইন", "ইমেইল" as "ইমেই". A trailing hair space adds a pixel or two of slack to
 * the measurement and is never drawn, since trailing spaces don't take up line width.
 */
const ANDROID_SLACK = Platform.OS === "android" ? " " : "";

export function Text({ variant = "body", tone = "ink", align, style, children, ...rest }: TextProps) {
  const { colors, accent } = useTheme();
  const { locale } = useI18n();
  const color = {
    ink: colors.ink,
    muted: colors.inkMuted,
    faint: colors.inkFaint,
    accent: accent.text,
    onAccent: colors.onAccent,
    danger: colors.danger,
    success: colors.success,
  }[tone];

  const base = typeScale[variant];
  const bengali = locale === "bn" ? bengaliFonts[base.fontFamily] : undefined;
  const localized = bengali
    ? { fontFamily: bengali, lineHeight: Math.round(base.lineHeight * BENGALI_LINE_HEIGHT), letterSpacing: 0 }
    : undefined;

  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      // Android's default "highQuality" line breaking can lay text out wider than React Native
      // measured it, dropping the last word (seen with Bengali labels on buttons).
      textBreakStrategy="simple"
      {...rest}
      style={[base, localized, { color, textAlign: align }, style]}
    >
      {typeof children === "string" || typeof children === "number" ? `${children}${ANDROID_SLACK}` : children}
    </RNText>
  );
}
