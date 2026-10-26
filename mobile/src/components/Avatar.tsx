import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import { Text } from "@/components/ui";
import { resolveImageUrl } from "@/lib/media";
import { useTheme } from "@/theme/ThemeProvider";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function Avatar({ name, uri, size = 44 }: { name: string; uri: string | null | undefined; size?: number }) {
  const { accent, colors } = useTheme();
  const source = resolveImageUrl(uri, "avatar");
  const shape = { width: size, height: size, borderRadius: size / 2 };

  if (source) {
    return <Image source={source} style={shape} contentFit="cover" accessibilityLabel={name} />;
  }
  return (
    <View style={[styles.fallback, shape, { backgroundColor: accent.soft, borderColor: colors.rule }]} accessibilityLabel={name}>
      <Text variant="smallStrong" tone="accent" style={{ fontSize: size * 0.36 }}>
        {initials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // The hairline keeps initials visible on accent-tinted rows.
  fallback: { alignItems: "center", justifyContent: "center", borderWidth: 1 },
});
