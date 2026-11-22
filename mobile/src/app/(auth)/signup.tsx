import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";

import type { SelectableRole } from "@/api/types";
import { Button, ErrorState, Field, Screen, Segmented, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { signupSchema } from "@/features/auth/schemas";
import { useT } from "@/i18n/I18nProvider";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { env } from "@/lib/env";
import { space } from "@/theme/tokens";

export default function Signup() {
  const t = useT();
  const { signUp } = useAuth();
  // Invite links are /signup?ref=CODE (see app/referrals.tsx).
  const { ref } = useLocalSearchParams<{ ref?: string }>();
  const [form, setForm] = useState({
    role: "USER" as SelectableRole,
    fullName: "",
    email: "",
    phone: "",
    password: "",
    referralCode: ref ?? "",
  });
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  async function submit() {
    const invalid = fieldErrors(signupSchema(t), form);
    setErrors(invalid ?? {});
    if (invalid) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      await signUp({
        role: form.role,
        accountType: form.role === "USER" ? "HOUSEHOLD" : undefined,
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || undefined,
        password: form.password,
        // Referral codes are for households only.
        referralCode: form.role === "USER" ? form.referralCode.trim() || undefined : undefined,
        acceptTerms: true,
      });
    } catch (err) {
      setSubmitError(errorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <Screen
      edges={[]}
      keyboard
      footer={<Button label={t.auth.createAccount} size="lg" haptic loading={submitting} onPress={submit} />}
    >
      <View style={styles.header}>
        <Text variant="h1" accessibilityRole="header">
          {t.auth.join}
        </Text>
        <Text tone="muted">{form.role === "USER" ? t.auth.householdPitch : t.auth.collectorPitch}</Text>
      </View>

      <Segmented
        value={form.role}
        onChange={(role) => update({ role })}
        options={[
          { value: "USER", label: t.common.household },
          { value: "COLLECTOR", label: t.common.collector },
        ]}
      />

      {submitError && <ErrorState message={submitError} />}

      <Field
        label={t.auth.fullName}
        value={form.fullName}
        onChangeText={(fullName) => update({ fullName })}
        error={errors.fullName}
        autoComplete="name"
        textContentType="name"
      />
      <Field
        label={t.auth.email}
        value={form.email}
        onChangeText={(email) => update({ email })}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
      />
      <Field
        label={form.role === "COLLECTOR" ? t.auth.phone : t.auth.phoneOptional}
        value={form.phone}
        onChangeText={(phone) => update({ phone })}
        error={errors.phone}
        autoComplete="tel"
        textContentType="telephoneNumber"
        keyboardType="phone-pad"
        hint={t.auth.phoneHint}
      />
      <Field
        label={t.auth.password}
        value={form.password}
        onChangeText={(password) => update({ password })}
        error={errors.password}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        hint={t.auth.passwordHint}
      />
      {form.role === "USER" && (
        <Field
          label={t.auth.referralOptional}
          value={form.referralCode}
          onChangeText={(referralCode) => update({ referralCode })}
          autoCapitalize="characters"
          autoCorrect={false}
        />
      )}
      <Text tone="muted">
        {t.auth.agreePrefix}{" "}
        <Text accessibilityRole="link" onPress={() => void Linking.openURL(`${env.appOrigin}/terms`)} style={styles.link}>
          {t.auth.terms}
        </Text>{" "}
        {t.auth.and}{" "}
        <Text accessibilityRole="link" onPress={() => void Linking.openURL(`${env.appOrigin}/privacy`)} style={styles.link}>
          {t.auth.privacy}
        </Text>
        {t.auth.agreeSuffix}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.sm },
  link: { textDecorationLine: "underline" },
});
