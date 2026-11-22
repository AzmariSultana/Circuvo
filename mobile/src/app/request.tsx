import { Image } from "expo-image";
import { useProfile } from "@/features/profile/hooks";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { BadgeCheck, PhoneCall, ScanSearch, X } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Linking, StyleSheet, View } from "react-native";

import type { UploadFile } from "@/api/client";
import type { CreatePickupInput, WasteCategory } from "@/api/pickups";
import { uploadWastePhotos } from "@/api/uploads";
import { Button, Card, ErrorState, Field, IconButton, Screen, Segmented, Stamp, Text } from "@/components/ui";
import { MAX_PREFERRED, preferredCollectors, usePreferredCollectors } from "@/features/collectors/selection";
import { useCreatePickup } from "@/features/pickups/hooks";
import { AddressPicker, type PickupAddress } from "@/features/pickups/request/AddressPicker";
import { CategoryPicker, type CategorySelection } from "@/features/pickups/request/CategoryPicker";
import { aiPicks, useSellTiles } from "@/features/catalog/hooks";
import { DatePicker, toPickupDate } from "@/features/pickups/request/DatePicker";
import { MAX_PHOTOS, PhotoPicker } from "@/features/pickups/request/PhotoPicker";
import { useScan } from "@/features/scan/hooks";
import { useT } from "@/i18n/I18nProvider";
import { env } from "@/lib/env";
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
  const t = useT();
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
  // Asked once, only while the profile has none; government reports group pickups by it.
  const profile = useProfile();
  const [city, setCity] = useState<"DNCC" | "DSCC" | "UNSURE">("UNSURE");

  const tiles = useSellTiles();
  // Prefill once from a Vision AI scan: its category, and its already-uploaded photos.
  const [prefilledFrom, setPrefilledFrom] = useState<string | null>(null);
  if (scan.data && prefilledFrom !== scan.data.id) {
    setPrefilledFrom(scan.data.id);
    const picks = aiPicks(scan.data, tiles.map((x) => x.key));
    if (picks.length > 0) setCategories(Object.fromEntries(picks.map((k) => [k, ""])));
    if (scan.data.objectType) setNotes(scan.data.objectType);
  }
  const scanPhotos = scan.data?.photoUrls.slice(0, MAX_PHOTOS) ?? [];

  const selected = Object.keys(categories);
  const missing = [
    selected.length === 0 && t.request.missingCategory,
    photos.length + scanPhotos.length === 0 && t.request.missingPhoto,
    !address && t.request.missingAddress,
    !day && t.request.missingDate,
  ].filter(Boolean);

  async function submit() {
    if (!address || !day) return;
    setError(null);
    setUploading(true);
    try {
      const uploaded = photos.length > 0 ? await uploadWastePhotos(photos) : [];
      const input: CreatePickupInput = {
        items: selected.map((key) => {
          const category = tiles.find((x) => x.key === key)?.category ?? (key.split("_")[0] as WasteCategory);
          const item = key === category ? { category } : { category, materialKey: key };
          const kg = Number(categories[key]);
          return kg > 0 ? { ...item, quantity: kg, quantityUnit: "kg" } : item;
        }),
        pickupDate: toPickupDate(day),
        ...address,
        photoUrls: [...scanPhotos, ...uploaded],
        wasteDescription: notes.trim() || undefined,
        wasteAnalysisId: scan.data?.id,
        ...(city !== "UNSURE" ? { cityCorporation: city } : {}),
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
                {t.request.missing(missing.join(", "))}
              </Text>
            )}
            <Button
              label={t.request.submit}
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
              {t.request.eyebrow}
            </Text>
            <Text variant="h1" accessibilityRole="header">
              {t.request.title}
            </Text>
          </View>
          <IconButton icon={X} label={t.common.close} onPress={() => router.back()} />
        </View>

        {error && <ErrorState message={error} />}

        {!analysisId && (
          <Card
            onPress={() => router.push("/scan")}
            style={styles.scanPrompt}
            accessibilityLabel={`${t.request.scanPrompt} ${t.request.scanPromptBody}`}
          >
            <ScanSearch size={22} color={accent.text} strokeWidth={iconStroke} aria-hidden />
            <View style={styles.headerText}>
              <Text variant="smallStrong">{t.request.scanPrompt}</Text>
              <Text variant="small" tone="muted">
                {t.request.scanPromptBody}
              </Text>
            </View>
          </Card>
        )}

        {/* The call center answers this helpline and can book the pickup for the household. */}
        <Card
          onPress={() => void Linking.openURL(`tel:${env.supportHotline.replace(/[^\d+]/g, "")}`)}
          style={styles.scanPrompt}
          accessibilityRole="link"
          accessibilityLabel={`${t.request.byPhone} ${t.request.byPhoneBody(env.supportHotline)}`}
        >
          <PhoneCall size={22} color={accent.text} strokeWidth={iconStroke} aria-hidden />
          <View style={styles.headerText}>
            <Text variant="smallStrong">{t.request.byPhone}</Text>
            <Text variant="small" tone="muted">
              {t.request.byPhoneBody(env.supportHotline)}
            </Text>
          </View>
        </Card>

        <Section number="01" title={t.request.materials} hint={t.request.materialsHint}>
          <CategoryPicker value={categories} onChange={setCategories} />
        </Section>

        <Section number="02" title={t.request.photos} hint={t.request.photosHint(MAX_PHOTOS)}>
          {scanPhotos.length > 0 && (
            <View style={styles.scanPhotos}>
              {scanPhotos.map((url, index) => (
                <Image
                  key={url}
                  source={resolveImageUrl(url)}
                  style={styles.scanPhoto}
                  contentFit="cover"
                  accessibilityLabel={t.request.scanPhoto(index + 1)}
                />
              ))}
              <Text variant="small" tone="muted" style={styles.headerText}>
                {t.request.fromScan}
              </Text>
            </View>
          )}
          <PhotoPicker value={photos} onChange={setPhotos} onError={setError} max={MAX_PHOTOS - scanPhotos.length} />
        </Section>

        <Section number="03" title={t.request.address}>
          <AddressPicker onChange={setAddress} onError={setError} />
          {profile.data && !profile.data.cityCorporation && (
            <View style={{ gap: space.xs }}>
              <Text variant="smallStrong">{t.request.cityTitle}</Text>
              <Segmented
                options={[
                  { value: "DNCC", label: t.request.cityDNCC },
                  { value: "DSCC", label: t.request.cityDSCC },
                  { value: "UNSURE", label: t.request.cityUnsure },
                ]}
                value={city}
                onChange={setCity}
              />
            </View>
          )}
        </Section>

        <Section number="04" title={t.request.day}>
          <DatePicker value={day} onChange={setDay} />
        </Section>

        <Section number="05" title={t.request.notes} hint={t.request.notesHint}>
          <Field label={t.request.notesLabel} value={notes} onChangeText={setNotes} multiline maxLength={500} style={styles.notes} />
        </Section>

        <Section number="06" title={t.request.preferred} hint={t.request.preferredHint(MAX_PREFERRED)}>
          {preferred.length > 0 && (
            <View style={styles.chips}>
              {preferred.map((collector) => (
                <Stamp key={collector.id} label={collector.fullName} tone="accent" />
              ))}
            </View>
          )}
          <Button
            label={preferred.length > 0 ? t.request.changeCollectors : t.request.chooseCollectors}
            variant="secondary"
            icon={BadgeCheck}
            onPress={() =>
              router.push({
                pathname: "/collectors",
                // Rank collectors by distance from this pickup's address, not the saved one.
                params: address
                  ? { from: "request", lat: String(address.latitude), lng: String(address.longitude) }
                  : { from: "request" },
              })
            }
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
