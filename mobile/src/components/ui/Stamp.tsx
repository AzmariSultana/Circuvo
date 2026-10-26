import { StyleSheet, View } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

import { Text } from "./Text";

export type StampTone = "warning" | "info" | "success" | "danger" | "neutral" | "accent";

/** Compact status marker, styled like an ink stamp on a weigh-slip. */
export function Stamp({ label, tone = "neutral" }: { label: string; tone?: StampTone }) {
  const { colors, accent } = useTheme();
  const map: Record<StampTone, { fg: string; bg: string }> = {
    warning: { fg: colors.warning, bg: colors.warningSoft },
    info: { fg: colors.info, bg: colors.infoSoft },
    success: { fg: colors.success, bg: colors.successSoft },
    danger: { fg: colors.danger, bg: colors.dangerSoft },
    neutral: { fg: colors.inkMuted, bg: colors.surfaceSunken },
    accent: { fg: accent.text, bg: accent.soft },
  };
  const { fg, bg } = map[tone];

  return (
    <View style={[styles.stamp, { borderColor: fg, backgroundColor: bg }]}>
      <Text variant="label" style={{ color: fg, letterSpacing: 0.6 }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stamp: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: 3,
  },
});
