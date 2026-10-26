import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { ImagePlus } from "lucide-react-native";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";

import type { UploadFile } from "@/api/client";
import type { UpdateProfileInput, UserProfile } from "@/api/users";
import { Avatar } from "@/components/Avatar";
import { Button, ErrorState, Field, LoadingState, Screen, Text } from "@/components/ui";
import { useProfile, useUpdateProfile } from "@/features/profile/hooks";
import { AddressPicker, type PickupAddress } from "@/features/pickups/request/AddressPicker";
import { useT } from "@/i18n/I18nProvider";
import { errorMessage } from "@/lib/errors";
import { space } from "@/theme/tokens";

/** Same rule as the server's updateProfileSchema. */
const PHONE = /^\+?[0-9]{7,15}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EditProfile() {
  const { data: profile, isPending, error, refetch } = useProfile();
  if (isPending) return <LoadingState />;
  if (!profile) {
    return (
      <Screen edges={[]}>
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      </Screen>
    );
  }
  return <ProfileForm profile={profile} />;
}

function ProfileForm({ profile }: { profile: UserProfile }) {
  const t = useT();
  const save = useUpdateProfile();
  const isCollector = profile.role === "COLLECTOR";

  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [email, setEmail] = useState(profile.email);
  const [avatar, setAvatar] = useState<UploadFile | null>(null);
  const [address, setAddress] = useState<PickupAddress | null>(null);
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
  };
  const dirty = Object.keys(changes).length > 0 || avatar !== null;
  const valid = !nameError && !phoneError && !emailError;

  async function pickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) return setError(t.request.photoPermission(false));
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.6 });
    if (result.canceled) return;
    const asset = result.assets[0];
    setAvatar({ uri: asset.uri, name: asset.fileName ?? `avatar-${Date.now()}.jpg`, type: asset.mimeType ?? "image/jpeg" });
  }

  function submit() {
    setError(null);
    save.mutate({ changes, avatar: avatar ?? undefined }, { onSuccess: () => router.back() });
  }

  const footer = (
    <Button label={t.profile.save} size="lg" haptic disabled={!dirty || !valid} loading={save.isPending} onPress={submit} />
  );

  return (
    <Screen edges={[]} keyboard footer={footer}>
      <View style={styles.photo}>
        <Avatar name={name || profile.fullName} uri={avatar?.uri ?? profile.avatarUrl} size={88} />
        <Button label={t.profile.changePhoto} variant="secondary" icon={ImagePlus} fullWidth={false} align="center" onPress={() => void pickPhoto()} />
      </View>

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
        </View>
      )}

      {isCollector && (
        <Text variant="small" tone="muted">
          {t.profile.collectorDetails}
        </Text>
      )}

      {(error || save.error) && <ErrorState message={error ?? errorMessage(save.error)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { alignItems: "center", gap: space.md, paddingVertical: space.sm },
  address: { gap: space.sm },
});
