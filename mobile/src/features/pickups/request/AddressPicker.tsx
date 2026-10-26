import * as Location from "expo-location";
import { House, LocateFixed, PenLine } from "lucide-react-native";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from "react-native";

import { Button, Field, Text } from "@/components/ui";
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

type Mode = "saved" | "current" | "typed";

type Coords = { latitude: number; longitude: number };

function formatGeocode(place: Location.LocationGeocodedAddress): string {
  return [place.name, place.street, place.district, place.city]
    .filter((part, index, all): part is string => Boolean(part) && all.indexOf(part) === index)
    .join(", ");
}

/**
 * Saved profile address, the device's GPS fix, or an address the household types.
 * The server trusts formattedAddress + lat/lng, so GPS and typed addresses use a
 * synthetic `geo:` placeId (MOBILE_APP_PLAN.md §12.5). Typed addresses are placed
 * on the map with the phone's geocoder.
 */
export function AddressPicker({ onChange, onError }: { onChange: (address: PickupAddress | null) => void; onError: (message: string) => void }) {
  const t = useT();
  const { data: profile, isPending } = useProfile();
  const hasSaved = profile?.placeId != null && profile.latitude != null && profile.longitude != null && profile.formattedAddress != null;

  const [mode, setMode] = useState<Mode | null>(null);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [label, setLabel] = useState("");
  const [locating, setLocating] = useState(false);
  const [lookupFailed, setLookupFailed] = useState(false);
  const autoLocated = useRef(false);
  const [typed, setTyped] = useState("");
  const [typedCoords, setTypedCoords] = useState<Coords | null>(null);
  const [finding, setFinding] = useState(false);
  const [findError, setFindError] = useState<string | null>(null);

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
    } else if (activeMode === "typed" && typedCoords && typed.trim()) {
      onChange({ placeId: `geo:${typedCoords.latitude},${typedCoords.longitude}`, formattedAddress: typed.trim(), ...typedCoords });
    } else {
      onChange(null);
    }
  }, [activeMode, hasSaved, profile, coords, label, typed, typedCoords, onChange]);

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

  async function findTyped() {
    // Browsers have no geocoder (expo-location's web lookup finds nothing).
    if (Platform.OS === "web") return setFindError(t.request.addressLookupUnavailable);
    setFinding(true);
    setFindError(null);
    try {
      // Android's geocoder refuses to run without location permission, even for a typed address.
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) return setFindError(t.request.typedNeedsLocation);
      // Pickups are in Bangladesh; saying so stops the geocoder matching a same-named place abroad.
      const [match] = await Location.geocodeAsync(`${typed.trim()}, Bangladesh`);
      if (match) setTypedCoords({ latitude: match.latitude, longitude: match.longitude });
      else setFindError(t.request.addressNotFound);
    } catch {
      // No geocoder on this phone, or it couldn't be reached.
      setFindError(t.request.addressLookupUnavailable);
    } finally {
      setFinding(false);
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
      <Option
        icon={PenLine}
        title={t.request.enterAddress}
        body={typedCoords ? typed : t.request.enterAddressBody}
        selected={activeMode === "typed"}
        onPress={() => setMode("typed")}
      />
      {activeMode === "typed" && (
        <View style={styles.typed}>
          <Field
            label={t.request.typedAddress}
            value={typed}
            onChangeText={(text) => {
              setTyped(text);
              setTypedCoords(null);
              setFindError(null);
            }}
            placeholder={t.request.typedPlaceholder}
            error={findError}
            hint={typedCoords ? t.request.addressFound : t.request.typedHint}
            multiline
            maxLength={300}
          />
          {!typedCoords && (
            <Button
              label={t.request.findAddress}
              variant="secondary"
              loading={finding}
              disabled={typed.trim().length < 5}
              onPress={() => void findTyped()}
            />
          )}
        </View>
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
  typed: { gap: space.sm },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
});
