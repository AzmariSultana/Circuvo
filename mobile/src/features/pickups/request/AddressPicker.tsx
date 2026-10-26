import * as Location from "expo-location";
import { House, LocateFixed } from "lucide-react-native";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Field, Text } from "@/components/ui";
import { useProfile } from "@/features/profile/hooks";
import { useT } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, radius, space } from "@/theme/tokens";

export interface PickupAddress {
  placeId: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
}

type Mode = "saved" | "current";

function formatGeocode(place: Location.LocationGeocodedAddress): string {
  return [place.name, place.street, place.district, place.city]
    .filter((part, index, all): part is string => Boolean(part) && all.indexOf(part) === index)
    .join(", ");
}

/**
 * Saved profile address or the device's GPS fix. The pickup endpoint trusts
 * formattedAddress + lat/lng, so GPS pickups use a synthetic `geo:` placeId
 * (MOBILE_APP_PLAN.md §12.5).
 */
export function AddressPicker({ onChange, onError }: { onChange: (address: PickupAddress | null) => void; onError: (message: string) => void }) {
  const t = useT();
  const { data: profile, isPending } = useProfile();
  const hasSaved = profile?.placeId != null && profile.latitude != null && profile.longitude != null && profile.formattedAddress != null;

  const [mode, setMode] = useState<Mode | null>(null);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [label, setLabel] = useState("");
  const [locating, setLocating] = useState(false);
  const [lookupFailed, setLookupFailed] = useState(false);
  const autoLocated = useRef(false);

  const activeMode: Mode = mode ?? (hasSaved ? "saved" : "current");

  useEffect(() => {
    if (activeMode === "saved" && hasSaved && profile) {
      onChange({
        placeId: profile.placeId!,
        formattedAddress: profile.formattedAddress!,
        latitude: profile.latitude!,
        longitude: profile.longitude!,
      });
    } else if (activeMode === "current" && coords && label.trim()) {
      onChange({ placeId: `geo:${coords.latitude},${coords.longitude}`, formattedAddress: label.trim(), ...coords });
    } else {
      onChange(null);
    }
  }, [activeMode, hasSaved, profile, coords, label, onChange]);

  async function locate() {
    setMode("current");
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        onError(t.request.locationDenied);
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const { latitude, longitude } = position.coords;
      setCoords({ latitude, longitude });
      // Browsers have no reverse geocoder; the household types a label instead.
      const [place] = await Location.reverseGeocodeAsync({ latitude, longitude }).catch(() => []);
      if (place) setLabel(formatGeocode(place));
      else setLookupFailed(true);
    } catch {
      onError(t.request.locationFailed);
    } finally {
      setLocating(false);
    }
  }

  // With no saved address, GPS is the only option, so start it without waiting for a tap.
  const autoLocate = useEffectEvent(() => void locate());
  useEffect(() => {
    if (isPending || hasSaved || autoLocated.current) return;
    autoLocated.current = true;
    autoLocate();
  }, [isPending, hasSaved]);

  if (isPending) return <ActivityIndicator />;

  return (
    <View style={styles.wrap}>
      {hasSaved && (
        <Option
          icon={House}
          title={t.request.savedAddress}
          body={profile?.formattedAddress ?? ""}
          selected={activeMode === "saved"}
          onPress={() => setMode("saved")}
        />
      )}
      <Option
        icon={LocateFixed}
        title={t.request.currentLocation}
        body={coords ? `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}` : t.request.useGps}
        selected={activeMode === "current"}
        loading={locating}
        onPress={() => void locate()}
      />
      {activeMode === "current" && coords && (
        <Field
          label={t.request.landmark}
          value={label}
          onChangeText={setLabel}
          hint={lookupFailed && !label ? t.request.landmarkLookupFailed : t.request.landmarkHint}
        />
      )}
    </View>
  );
}

function Option({
  icon: Icon,
  title,
  body,
  selected,
  loading = false,
  onPress,
}: {
  icon: typeof House;
  title: string;
  body: string;
  selected: boolean;
  loading?: boolean;
  onPress: () => void;
}) {
  const { colors, accent } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={[styles.option, { borderColor: selected ? accent.fill : colors.rule, backgroundColor: selected ? accent.soft : colors.surface }]}
    >
      {loading ? (
        <ActivityIndicator color={accent.fill} />
      ) : (
        <Icon size={22} color={selected ? accent.text : colors.inkMuted} strokeWidth={iconStroke} aria-hidden />
      )}
      <View style={styles.optionText}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="small" tone="muted" numberOfLines={2}>
          {body}
        </Text>
      </View>
      <View style={[styles.radio, { borderColor: selected ? accent.fill : colors.ruleStrong }]}>
        {selected && <View style={[styles.radioDot, { backgroundColor: accent.fill }]} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderWidth: 1.5,
    borderRadius: radius.lg,
    minHeight: 64,
  },
  optionText: { flex: 1, gap: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
});
