import { useState, type ComponentRef, type Ref } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { useLocalizedFont } from "@/theme/useLocalizedFont";
import { fonts, hitTarget, radius, space } from "@/theme/tokens";

import { Text } from "./Text";

export interface FieldProps extends TextInputProps {
  label: string;
  error?: string | null;
  hint?: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

/** Labelled text input. `ref` is forwarded as a regular prop (React 19). */
export function Field({ label, error, hint, style, onFocus, onBlur, ...rest }: FieldProps) {
  const { colors, accent } = useTheme();
  const font = useLocalizedFont();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? accent.fill : colors.ruleStrong;

  return (
    <View style={styles.wrapper}>
      <Text variant="smallStrong" tone="muted">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        placeholderTextColor={colors.inkFaint}
        selectionColor={accent.fill}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          { borderColor, color: colors.ink, backgroundColor: colors.surface, borderWidth: focused ? 2 : 1, fontFamily: font(fonts.body) },
          style,
        ]}
        {...rest}
      />
      {error ? (
        <Text variant="small" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" tone="faint">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: space.xs + 2 },
  input: {
    minHeight: hitTarget + 4,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    fontFamily: fonts.body,
    fontSize: 16,
  },
});
