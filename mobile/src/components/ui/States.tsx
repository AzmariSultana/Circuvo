import type { LucideIcon } from "lucide-react-native";
import { useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Animated, Platform, StyleSheet, View, type DimensionValue } from "react-native";

import { useT } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, radius, space } from "@/theme/tokens";

import { Button } from "./Button";
import { Text } from "./Text";

export function EmptyState({
  icon: Icon,
  title,
  body,
  actionLabel,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors, accent } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: accent.soft, borderColor: colors.rule }]}>
        <Icon size={28} color={accent.text} strokeWidth={iconStroke} aria-hidden />
      </View>
      <Text variant="h3" align="center">
        {title}
      </Text>
      {body && (
        <Text variant="small" tone="muted" align="center" style={styles.emptyBody}>
          {body}
        </Text>
      )}
      {actionLabel && onAction && <Button label={actionLabel} onPress={onAction} fullWidth={false} align="center" />}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { colors } = useTheme();
  const t = useT();
  return (
    <View style={[styles.error, { backgroundColor: colors.dangerSoft }]} accessibilityRole="alert">
      <Text variant="smallStrong" tone="danger">
        {message}
      </Text>
      {onRetry && <Button label={t.common.tryAgain} variant="secondary" onPress={onRetry} fullWidth={false} />}
    </View>
  );
}

export function LoadingState() {
  const { accent } = useTheme();
  const t = useT();
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={accent.fill} accessibilityLabel={t.common.loading} />
    </View>
  );
}

// The web build has no native animated module; it falls back to JS animation with a warning.
const NATIVE_DRIVER = Platform.OS !== "web";

/** Placeholder block sized to the final layout; pulses unless reduced motion is on. */
export function Skeleton({ height, width = "100%" }: { height: number; width?: DimensionValue }) {
  const { colors } = useTheme();
  const [opacity] = useState(() => new Animated.Value(0.6));

  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (reduced) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: NATIVE_DRIVER }),
          Animated.timing(opacity, { toValue: 0.6, duration: 700, useNativeDriver: NATIVE_DRIVER }),
        ]),
      );
      loop.start();
    });
    return () => loop?.stop();
  }, [opacity]);

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height, width, borderRadius: radius.md, backgroundColor: colors.surfaceSunken, opacity }}
    />
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: "center", gap: space.md, paddingVertical: space.xxxl, paddingHorizontal: space.xl },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.xl,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space.xs,
  },
  emptyBody: { maxWidth: 300 },
  error: { borderRadius: radius.md, padding: space.lg, gap: space.md },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.xxxl },
});
