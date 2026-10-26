import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Camera, ImagePlus, X } from "lucide-react-native";
import { Platform, Pressable, StyleSheet, View } from "react-native";

import type { UploadFile } from "@/api/client";
import { Text } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, radius, space } from "@/theme/tokens";

export const MAX_PHOTOS = 4;

// Waste photos are capped at 5 MB server-side; 0.6 keeps phone photos well under that.
const DEFAULT_QUALITY = 0.6;

function toUploadFile(asset: ImagePicker.ImagePickerAsset, index: number): UploadFile {
  return {
    uri: asset.uri,
    name: asset.fileName ?? `waste-${Date.now()}-${index}.jpg`,
    type: asset.mimeType ?? "image/jpeg",
  };
}

export function PhotoPicker({
  value,
  onChange,
  onError,
  max = MAX_PHOTOS,
  quality = DEFAULT_QUALITY,
}: {
  value: UploadFile[];
  onChange: (next: UploadFile[]) => void;
  onError: (message: string) => void;
  /** Lower than MAX_PHOTOS when some photo slots are already taken. */
  max?: number;
  /** JPEG quality 0–1; lower it for endpoints with smaller upload limits. */
  quality?: number;
}) {
  const { colors, accent } = useTheme();
  const t = useT();
  const remaining = max - value.length;

  async function pick(source: "camera" | "library") {
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality };
    const permission =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      onError(t.request.photoPermission(source === "camera"));
      return;
    }

    const result =
      source === "camera"
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync({ ...options, allowsMultipleSelection: true, selectionLimit: remaining });
    if (result.canceled) return;
    onChange([...value, ...result.assets.map(toUploadFile)].slice(0, max));
  }

  const actions = [
    // Browsers can't open the camera directly; the library picker offers it on phones.
    ...(Platform.OS === "web" ? [] : [{ key: "camera" as const, label: t.request.takePhoto, icon: Camera }]),
    { key: "library" as const, label: t.request.choosePhoto, icon: ImagePlus },
  ];

  return (
    <View style={styles.row}>
      {value.map((file, index) => (
        <View key={file.uri} style={styles.thumb}>
          <Image source={file.uri} style={styles.image} contentFit="cover" accessibilityLabel={t.common.photo(index + 1)} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.common.removePhoto(index + 1)}
            hitSlop={10}
            onPress={() => onChange(value.filter((_, i) => i !== index))}
            style={[styles.remove, { backgroundColor: colors.ink }]}
          >
            <X size={14} color={colors.bg} strokeWidth={2.5} aria-hidden />
          </Pressable>
        </View>
      ))}
      {remaining > 0 &&
        actions.map(({ key, label, icon: Icon }) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={() => void pick(key)}
            style={({ pressed }) => [
              styles.thumb,
              styles.add,
              { borderColor: accent.fill, backgroundColor: pressed ? accent.soft : colors.surface },
            ]}
          >
            <Icon size={24} color={accent.text} strokeWidth={iconStroke} aria-hidden />
            <Text variant="small" tone="accent">
              {label}
            </Text>
          </Pressable>
        ))}
    </View>
  );
}

const SIZE = 92;

const styles = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  thumb: { width: SIZE, height: SIZE, borderRadius: radius.md },
  image: { width: SIZE, height: SIZE, borderRadius: radius.md },
  remove: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  add: { borderWidth: 1.5, borderStyle: "dashed", alignItems: "center", justifyContent: "center", gap: space.xs },
});
