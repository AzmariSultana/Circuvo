import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { ImagePlus, Pencil } from "lucide-react-native";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";

import type { UploadFile } from "@/api/client";
import type { UpdateProfileInput, UserProfile } from "@/api/users";
import { Avatar } from "@/components/Avatar";
import { Button, Card, ErrorState, Field, LedgerRow, LoadingState, Screen, Segmented, Stamp, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { useProfile, useUpdateProfile } from "@/features/profile/hooks";
import { AddressPicker, type PickupAddress } from "@/features/pickups/request/AddressPicker";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { errorMessage } from "@/lib/errors";
import { space } from "@/theme/tokens";

/** Same rule as the server's updateProfileSchema. */
const PHONE = /^\+?[0-9]{7,15}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** The server stores avatars at 512 px and rejects files over 2 MB; phone photos are far bigger. */
const AVATAR_SIZE = 512;

export default function ProfileScreen() {
  const { data: profile, isPending, error, refetch } = useProfile();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  if (isPending) return <LoadingState />;
  if (!profile) {
    return (
      <Screen edges={[]}>
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      </Screen>
    );
  }

  return editing ? (
    <ProfileForm
      profile={profile}
      onDone={(didSave) => {
        setEditing(false);
        setSaved(didSave);
      }}
    />
  ) : (
    <ProfileDetails
      profile={profile}
      saved={saved}
      onEdit={() => {
        setSaved(false);
        setEditing(true);
      }}
    />
  );
}

function ProfileDetails({ profile, saved, onEdit }: { profile: UserProfile; saved: boolean; onEdit: () => void }) {
  const t = useT();
  const format = useFormat();
  const { user } = useAuth();
  const isCollector = profile.role === "COLLECTOR";
  const verified = user?.isEmailVerified ?? false;

  return (
    <Screen edges={[]}>
      <View style={styles.identity}>
        <Avatar name={profile.fullName} uri={profile.avatarUrl} size={88} />
        <Text variant="h2" align="center">
          {profile.fullName}
        </Text>
      </View>

      {saved && (
        <Text variant="smallStrong" tone="success" align="center" accessibilityLiveRegion="polite">
          {t.profile.saved}
        </Text>
      )}

      <Card style={styles.ledger}>
        <LedgerRow label={t.account.phone} value={profile.phone ?? t.account.notSet} />
        <LedgerRow label={t.account.email} value={profile.email} mono={false} />
        <LedgerRow
          label={t.account.emailStatus}
          value={<Stamp label={verified ? t.account.verified : t.account.unverified} tone={verified ? "success" : "warning"} />}
        />
        {!isCollector && <LedgerRow label={t.account.address} value={profile.formattedAddress ?? t.account.notSet} mono={false} />}
        {!isCollector && (
          <LedgerRow
            label={t.request.cityLabel}
            value={profile.cityCorporation === "DNCC" ? t.request.cityDNCC : profile.cityCorporation === "DSCC" ? t.request.cityDSCC : t.account.notSet}
            mono={false}
          />
        )}
        {user && <LedgerRow label={t.account.memberSince} value={format.date(user.createdAt)} />}
      </Card>

      <Button label={t.profile.edit} variant="secondary" icon={Pencil} onPress={onEdit} />
    </Screen>
  );
}

function ProfileForm({ profile, onDone }: { profile: UserProfile; onDone: (saved: boolean) => void }) {
  const t = useT();
  const save = useUpdateProfile();
  const isCollector = profile.role === "COLLECTOR";

  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [email, setEmail] = useState(profile.email);
  const [avatar, setAvatar] = useState<UploadFile | null>(null);
  const [address, setAddress] = useState<PickupAddress | null>(null);
  const [city, setCity] = useState<"DNCC" | "DSCC" | "NONE">(profile.cityCorporation ?? "NONE");
  const [error, setError] = useState<string | null>(null);
  const onAddress = useCallback((next: PickupAddress | null) => setAddress(next), []);

  const name = fullName.trim();
  const phoneValue = phone.replace(/[\s-]/g, "");
  const emailValue = email.trim();

  const nameError = name ? null : t.validation.nameRequired;
  const phoneError =
    phoneValue === "" ? (isCollector ? t.profile.phoneRequired : null) : PHONE.test(phoneValue) ? null : t.validation.phone;
  const emailError = EMAIL.test(emailValue) ? null : t.validation.email;

  const changes: UpdateProfileInput = {
    ...(name !== profile.fullName && { fullName: name }),
    ...(phoneValue !== (profile.phone ?? "") && { phone: phoneValue === "" ? null : phoneValue }),
    ...(emailValue !== profile.email && { email: emailValue }),
    ...(address && address.placeId !== profile.placeId && address),
    ...(city !== (profile.cityCorporation ?? "NONE") && { cityCorporation: city === "NONE" ? null : city }),
  };
  const dirty = Object.keys(changes).length > 0 || avatar !== null;
  const valid = !nameError && !phoneError && !emailError;

  async function pickPhoto() {
    setError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return setError(t.request.photoPermission(false));
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 1 });
    if (result.canceled) return;
    try {
      const context = ImageManipulator.manipulate(result.assets[0].uri);
      context.resize({ width: AVATAR_SIZE, height: null });
      const image = await context.renderAsync();
      const small = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
      setAvatar({ uri: small.uri, name: `avatar-${Date.now()}.jpg`, type: "image/jpeg" });
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  function submit() {
    setError(null);
    save.mutate({ changes, avatar: avatar ?? undefined }, { onSuccess: () => onDone(true) });
  }

  const problem = error ?? (save.error ? errorMessage(save.error) : null);

  const footer = (
    <View style={styles.actions}>
      <View style={styles.action}>
        <Button label={t.common.cancel} variant="secondary" size="lg" disabled={save.isPending} onPress={() => onDone(false)} />
      </View>
      <View style={styles.action}>
        <Button label={t.profile.save} size="lg" haptic disabled={!dirty || !valid} loading={save.isPending} onPress={submit} />
      </View>
    </View>
  );

  return (
    <Screen edges={[]} keyboard footer={footer}>
      <View style={styles.identity}>
        <Avatar name={name || profile.fullName} uri={avatar?.uri ?? profile.avatarUrl} size={88} />
        <Button label={t.profile.changePhoto} variant="secondary" icon={ImagePlus} fullWidth={false} align="center" onPress={() => void pickPhoto()} />
      </View>

      {/* Shown at the top: a failed photo upload is the most likely error and the form is long. */}
      {problem && <ErrorState message={problem} />}

      <Field label={t.profile.name} value={fullName} onChangeText={setFullName} error={nameError} autoComplete="name" maxLength={120} />
      <Field
        label={t.account.phone}
        value={phone}
        onChangeText={setPhone}
        error={phone ? phoneError : null}
        hint={t.profile.phoneHint}
        keyboardType="phone-pad"
        autoComplete="tel"
      />
      <Field
        label={t.account.email}
        value={email}
        onChangeText={setEmail}
        error={emailValue ? emailError : null}
        hint={emailValue !== profile.email ? t.profile.emailHint : undefined}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />

      {!isCollector && (
        <View style={styles.address}>
          <Text variant="h3">{t.profile.address}</Text>
          <Text variant="small" tone="muted">
            {t.profile.addressHint}
          </Text>
          <AddressPicker onChange={onAddress} onError={setError} />
          <Text variant="smallStrong">{t.request.cityTitle}</Text>
          <Segmented
            options={[
              { value: "DNCC", label: t.request.cityDNCC },
              { value: "DSCC", label: t.request.cityDSCC },
              { value: "NONE", label: t.request.cityUnsure },
            ]}
            value={city}
            onChange={setCity}
          />
        </View>
      )}

      {isCollector && (
        <Text variant="small" tone="muted">
          {t.profile.collectorDetails}
        </Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { alignItems: "center", gap: space.md, paddingVertical: space.sm },
  ledger: { gap: space.xs },
  address: { gap: space.sm },
  actions: { flexDirection: "row", gap: space.md },
  action: { flex: 1 },
});
