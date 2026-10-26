import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import type { SelectableRole } from "@/api/types";
import { Button, ErrorState, Field, Screen, Segmented, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { signupSchema } from "@/features/auth/schemas";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { space } from "@/theme/tokens";

const ROLE_COPY: Record<SelectableRole, string> = {
  USER: "Sell recyclables from home and earn green points.",
  COLLECTOR: "Bid on pickups near you. Your profile is verified before you can take jobs.",
};

export default function Signup() {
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
    const invalid = fieldErrors(signupSchema, form);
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
        referralCode: form.referralCode.trim() || undefined,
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
      footer={<Button label="Create account" size="lg" haptic loading={submitting} onPress={submit} />}
    >
      <View style={styles.header}>
        <Text variant="h1" accessibilityRole="header">
          Join Circuvo
        </Text>
        <Text tone="muted">{ROLE_COPY[form.role]}</Text>
      </View>

      <Segmented
        value={form.role}
        onChange={(role) => update({ role })}
        options={[
          { value: "USER", label: "Household" },
          { value: "COLLECTOR", label: "Collector" },
        ]}
      />

      {submitError && <ErrorState message={submitError} />}

      <Field
        label="Full name"
        value={form.fullName}
        onChangeText={(fullName) => update({ fullName })}
        error={errors.fullName}
        autoComplete="name"
        textContentType="name"
      />
      <Field
        label="Email"
        value={form.email}
        onChangeText={(email) => update({ email })}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
      />
      <Field
        label={form.role === "COLLECTOR" ? "Phone" : "Phone (optional)"}
        value={form.phone}
        onChangeText={(phone) => update({ phone })}
        error={errors.phone}
        autoComplete="tel"
        textContentType="telephoneNumber"
        keyboardType="phone-pad"
        hint="Households and collectors use it to coordinate pickups."
      />
      <Field
        label="Password"
        value={form.password}
        onChangeText={(password) => update({ password })}
        error={errors.password}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        hint="At least 8 characters."
      />
      {form.role === "USER" && (
        <Field
          label="Referral code (optional)"
          value={form.referralCode}
          onChangeText={(referralCode) => update({ referralCode })}
          autoCapitalize="characters"
          autoCorrect={false}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.sm },
});
