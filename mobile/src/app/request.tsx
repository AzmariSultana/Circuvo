import { Image } from "expo-image";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { BadgeCheck, ScanSearch, X } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import type { UploadFile } from "@/api/client";
import type { CreatePickupInput, WasteCategory } from "@/api/pickups";
import { uploadWastePhotos } from "@/api/uploads";
import { Button, Card, ErrorState, Field, IconButton, Screen, Stamp, Text } from "@/components/ui";
import { MAX_PREFERRED, preferredCollectors, usePreferredCollectors } from "@/features/collectors/selection";
import { useCreatePickup } from "@/features/pickups/hooks";
import { AddressPicker, type PickupAddress } from "@/features/pickups/request/AddressPicker";
import { CategoryPicker, type CategorySelection } from "@/features/pickups/request/CategoryPicker";
import { DatePicker, toPickupDate } from "@/features/pickups/request/DatePicker";
import { MAX_PHOTOS, PhotoPicker } from "@/features/pickups/request/PhotoPicker";
import { useScan } from "@/features/scan/hooks";
import { errorMessage } from "@/lib/errors";
import { resolveImageUrl } from "@/lib/media";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, radius, space } from "@/theme/tokens";

function Section({ number, title, hint, children }: { number: string; title: string; hint?: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.section, { borderTopColor: colors.rule }]}>
      <View style={styles.sectionHead}>
        <Text variant="data" tone="faint">
          {number}
        </Text>
        <View style={styles.sectionTitles}>
          <Text variant="h3">{title}</Text>
          {hint && (
            <Text variant="small" tone="muted">
              {hint}
            </Text>
          )}
        </View>
      </View>
      {children}
    </View>
  );
}

export default function RequestPickup() {
  const { accent } = useTheme();
  const { analysisId } = useLocalSearchParams<{ analysisId?: string }>();
  const scan = useScan(analysisId);
  const preferred = usePreferredCollectors();
  const create = useCreatePickup();
  const [categories, setCategories] = useState<CategorySelection>({});
  const [photos, setPhotos] = useState<UploadFile[]>([]);
  const [address, setAddress] = useState<PickupAddress | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // Prefill once from a Vision AI scan: its category, and its already-uploaded photos.
  const [prefilledFrom, setPrefilledFrom] = useState<string | null>(null);
  if (scan.data && prefilledFrom !== scan.data.id) {
    setPrefilledFrom(scan.data.id);
    if (scan.data.suggestedCategory) setCategories({ [scan.data.suggestedCategory]: "" });
    if (scan.data.objectType) setNotes(scan.data.objectType);
  }
  const scanPhotos = scan.data?.photoUrls.slice(0, MAX_PHOTOS) ?? [];

  const selected = Object.keys(categories) as WasteCategory[];
  const missing = [
    selected.length === 0 && "a category",
    photos.length + scanPhotos.length === 0 && "a photo",
    !address && "an address",
    !day && "a date",
  ].filter(Boolean);

  async function submit() {
    if (!address || !day) return;
    setError(null);
    setUploading(true);
    try {
      const uploaded = photos.length > 0 ? await uploadWastePhotos(photos) : [];
      const input: CreatePickupInput = {
        items: selected.map((category) => {
          const kg = Number(categories[category]);
          return kg > 0 ? { category, quantity: kg, quantityUnit: "kg" } : { category };
        }),
        pickupDate: toPickupDate(day),
        ...address,
        photoUrls: [...scanPhotos, ...uploaded],
        wasteDescription: notes.trim() || undefined,
        wasteAnalysisId: scan.data?.id,
        preferredCollectorIds: preferred.length > 0 ? preferred.map((c) => c.id) : undefined,
      };
      const { pickup } = await create.mutateAsync(input);
      preferredCollectors.clear();
      router.dismiss();
      router.push({ pathname: "/pickups/[id]", params: { id: pickup.id } });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen
        keyboard
        footer={
          <>
            {missing.length > 0 && (
              <Text variant="small" tone="muted" align="center">
                Add {missing.join(", ")} to continue
              </Text>
            )}
            <Button
              label="Request pickup"
              size="lg"
              haptic
              disabled={missing.length > 0}
              loading={uploading}
              onPress={() => void submit()}
            />
          </>
        }
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text variant="label" tone="accent">
              New pickup
            </Text>
            <Text variant="h1" accessibilityRole="header">
              What are you recycling?
            </Text>
          </View>
          <IconButton icon={X} label="Close" onPress={() => router.back()} />
        </View>

        {error && <ErrorState message={error} />}

        {!analysisId && (
          <Card onPress={() => router.push("/scan")} style={styles.scanPrompt} accessibilityLabel="Not sure what it is? Scan it with Vision AI">
            <ScanSearch size={22} color={accent.text} strokeWidth={iconStroke} aria-hidden />
            <View style={styles.headerText}>
              <Text variant="smallStrong">Not sure what it is?</Text>
              <Text variant="small" tone="muted">
                Scan it with Vision AI for the category and an estimated value.
              </Text>
            </View>
          </Card>
        )}

        <Section number="01" title="Materials" hint="Pick everything you have. Weight is optional — collectors confirm it on a scale.">
          <CategoryPicker value={categories} onChange={setCategories} />
        </Section>

        <Section number="02" title="Photos" hint={`Up to ${MAX_PHOTOS}. Clear photos get better offers.`}>
          {scanPhotos.length > 0 && (
            <View style={styles.scanPhotos}>
              {scanPhotos.map((url, index) => (
                <Image
                  key={url}
                  source={resolveImageUrl(url)}
                  style={styles.scanPhoto}
                  contentFit="cover"
                  accessibilityLabel={`Scan photo ${index + 1}`}
                />
              ))}
              <Text variant="small" tone="muted" style={styles.headerText}>
                From your Vision AI scan
              </Text>
            </View>
          )}
          <PhotoPicker value={photos} onChange={setPhotos} onError={setError} max={MAX_PHOTOS - scanPhotos.length} />
        </Section>

        <Section number="03" title="Pickup address">
          <AddressPicker onChange={setAddress} onError={setError} />
        </Section>

        <Section number="04" title="Pickup day">
          <DatePicker value={day} onChange={setDay} />
        </Section>

        <Section number="05" title="Notes" hint="Optional — gate code, floor, best time to call.">
          <Field label="Notes for the collector" value={notes} onChangeText={setNotes} multiline maxLength={500} style={styles.notes} />
        </Section>

        <Section
          number="06"
          title="Preferred collectors"
          hint={`Optional — offer it to up to ${MAX_PREFERRED} collectors you trust first. Otherwise everyone nearby sees it.`}
        >
          {preferred.length > 0 && (
            <View style={styles.chips}>
              {preferred.map((collector) => (
                <Stamp key={collector.id} label={collector.fullName} tone="accent" />
              ))}
            </View>
          )}
          <Button
            label={preferred.length > 0 ? "Change collectors" : "Choose collectors"}
            variant="secondary"
            icon={BadgeCheck}
            onPress={() => router.push({ pathname: "/collectors", params: { from: "request" } })}
          />
        </Section>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
  headerText: { flex: 1, gap: space.xs },
  section: { borderTopWidth: 1, paddingTop: space.lg, gap: space.md },
  sectionHead: { flexDirection: "row", gap: space.md },
  sectionTitles: { flex: 1, gap: 2 },
  notes: { minHeight: 88, paddingTop: space.md, textAlignVertical: "top" },
  scanPrompt: { flexDirection: "row", alignItems: "center", gap: space.md },
  scanPhotos: { flexDirection: "row", alignItems: "center", gap: space.sm },
  scanPhoto: { width: 56, height: 56, borderRadius: radius.md },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
});
