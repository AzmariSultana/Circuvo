import { router } from "expo-router";
import { useState } from "react";
import { Alert, Platform, StyleSheet, View } from "react-native";

import { forgotPassword, resetPassword } from "@/api/auth";
import { Button, ErrorState, Field, Screen, Text } from "@/components/ui";
import { forgotSchema, resetSchema } from "@/features/auth/schemas";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { space } from "@/theme/tokens";

export default function ForgotPassword() {
  const [step, setStep] = useState<"request" | "reset">("request");
  const [form, setForm] = useState({ email: "", code: "", newPassword: "" });
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  async function submit() {
    const schema = step === "request" ? forgotSchema : resetSchema;
    const invalid = fieldErrors(schema, form);
    setErrors(invalid ?? {});
    if (invalid) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const email = form.email.trim().toLowerCase();
      if (step === "request") {
        await forgotPassword(email);
        setStep("reset");
      } else {
        await resetPassword({ email, code: form.code.trim(), newPassword: form.newPassword });
        const done = () => router.replace("/login");
        if (Platform.OS === "web") done();
        else Alert.alert("Password updated", "Sign in with your new password.", [{ text: "OK", onPress: done }]);
      }
    } catch (err) {
      setSubmitError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen
      edges={[]}
      keyboard
      footer={
        <Button
          label={step === "request" ? "Send reset code" : "Set new password"}
          size="lg"
          loading={submitting}
          onPress={submit}
        />
      }
    >
      <View style={styles.header}>
        <Text variant="h1" accessibilityRole="header">
          {step === "request" ? "Reset password" : "Check your email"}
        </Text>
        <Text tone="muted">
          {step === "request"
            ? "We'll email you a 6-digit code."
            : `Enter the code sent to ${form.email.trim()} and choose a new password.`}
        </Text>
      </View>

      {submitError && <ErrorState message={submitError} />}

      {step === "request" ? (
        <Field
          label="Email"
          value={form.email}
          onChangeText={(email) => update({ email })}
          error={errors.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
      ) : (
        <>
          <Field
            label="6-digit code"
            value={form.code}
            onChangeText={(code) => update({ code: code.replace(/\D/g, "") })}
            error={errors.code}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            maxLength={6}
          />
          <Field
            label="New password"
            value={form.newPassword}
            onChangeText={(newPassword) => update({ newPassword })}
            error={errors.newPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.sm },
});
