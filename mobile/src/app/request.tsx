import { router, Stack } from "expo-router";
import { X } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import type { UploadFile } from "@/api/client";
import type { CreatePickupInput, WasteCategory } from "@/api/pickups";
import { uploadWastePhotos } from "@/api/uploads";
import { Button, ErrorState, Field, IconButton, Screen, Text } from "@/components/ui";
import { useCreatePickup } from "@/features/pickups/hooks";
import { AddressPicker, type PickupAddress } from "@/features/pickups/request/AddressPicker";
import { CategoryPicker, type CategorySelection } from "@/features/pickups/request/CategoryPicker";
import { DatePicker, toPickupDate } from "@/features/pickups/request/DatePicker";
import { MAX_PHOTOS, PhotoPicker } from "@/features/pickups/request/PhotoPicker";
import { errorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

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
  const create = useCreatePickup();
  const [categories, setCategories] = useState<CategorySelection>({});
  const [photos, setPhotos] = useState<UploadFile[]>([]);
  const [address, setAddress] = useState<PickupAddress | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const selected = Object.keys(categories) as WasteCategory[];
  const missing = [
    selected.length === 0 && "a category",
    photos.length === 0 && "a photo",
    !address && "an address",
    !day && "a date",
  ].filter(Boolean);

  async function submit() {
    if (!address || !day) return;
    setError(null);
    setUploading(true);
    try {
      const photoUrls = await uploadWastePhotos(photos);
      const input: CreatePickupInput = {
        items: selected.map((category) => {
          const kg = Number(categories[category]);
          return kg > 0 ? { category, quantity: kg, quantityUnit: "kg" } : { category };
        }),
        pickupDate: toPickupDate(day),
        ...address,
        photoUrls,
        wasteDescription: notes.trim() || undefined,
      };
      const { pickup } = await create.mutateAsync(input);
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

        <Section number="01" title="Materials" hint="Pick everything you have. Weight is optional — collectors confirm it on a scale.">
          <CategoryPicker value={categories} onChange={setCategories} />
        </Section>

        <Section number="02" title="Photos" hint={`Up to ${MAX_PHOTOS}. Clear photos get better offers.`}>
          <PhotoPicker value={photos} onChange={setPhotos} onError={setError} />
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
});
