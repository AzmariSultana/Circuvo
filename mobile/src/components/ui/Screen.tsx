import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets, type Edge } from "react-native-safe-area-context";

import { useKeyboardVisible } from "@/lib/useKeyboardVisible";
import { useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

export interface ScreenProps {
  children: ReactNode;
  /** Scrollable content (default). Pass false when the screen owns a FlatList. */
  scroll?: boolean;
  /** Rendered pinned to the bottom, above the safe area — for primary CTAs. */
  footer?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  edges?: Edge[];
  keyboard?: boolean;
}

const MAX_CONTENT_WIDTH = 640;

export function Screen({
  children,
  scroll = true,
  footer,
  refreshing = false,
  onRefresh,
  edges = ["top"],
  keyboard = false,
}: ScreenProps) {
  const { colors, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboardUp = useKeyboardVisible();

  const body = scroll ? (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accent.fill} colors={[accent.fill]} />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View style={styles.fill}>{children}</View>
  );

  const inner = (
    <>
      {body}
      {footer && (
        // Footers sit on the screen edge, so they clear the home indicator themselves.
        <View style={[styles.footer, { borderTopColor: colors.rule, backgroundColor: colors.bg, paddingBottom: keyboardUp ? space.md : Math.max(insets.bottom, space.md) }]}>
          {footer}
        </View>
      )}
    </>
  );

  return (
    <SafeAreaView edges={edges} style={[styles.fill, { backgroundColor: colors.bg }]}>
      {keyboard ? (
        // Edge-to-edge Android doesn't resize the window for the keyboard, so pad there too.
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "web" ? undefined : "padding"}>
          {inner}
        </KeyboardAvoidingView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: {
    padding: space.lg,
    paddingBottom: space.xxxl,
    gap: space.lg,
    width: "100%",
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: "center",
  },
  footer: {
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    paddingBottom: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: space.sm,
  },
});
