import { Link } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import { StyleSheet, View, type TextInput } from "react-native";

import { Button, ErrorState, Field, Screen, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { loginSchema } from "@/features/auth/schemas";
import { useT } from "@/i18n/I18nProvider";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { space } from "@/theme/tokens";

export default function Login() {
  const t = useT();
  const { signIn } = useAuth();
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [form, setForm] = useState({ identifier: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    const invalid = fieldErrors(loginSchema(t), form);
    setErrors(invalid ?? {});
    if (invalid) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      // The root layout's guards route the new session to its home screen.
      await signIn({ identifier: form.identifier.trim().toLowerCase(), password: form.password });
    } catch (err) {
      setSubmitError(errorMessage(err));
      setSubmitting(false);
    }
  }

  return (
    <Screen edges={[]} keyboard footer={<Button label={t.auth.signIn} size="lg" haptic loading={submitting} onPress={submit} />}>
      <View style={styles.header}>
        <Text variant="h1" accessibilityRole="header">
          {t.auth.welcomeBack}
        </Text>
        <Text tone="muted">{t.auth.signInHint}</Text>
      </View>

      {submitError && <ErrorState message={submitError} />}

      <Field
        label={t.auth.emailOrPhone}
        value={form.identifier}
        onChangeText={(identifier) => setForm((f) => ({ ...f, identifier }))}
        error={errors.identifier}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        keyboardType="email-address"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <Field
        ref={passwordRef}
        label={t.auth.password}
        value={form.password}
        onChangeText={(password) => setForm((f) => ({ ...f, password }))}
        error={errors.password}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />

      <Link href="/forgot-password" style={styles.link}>
        <Text variant="smallStrong" tone="accent">
          {t.auth.forgot}
        </Text>
      </Link>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.sm, marginBottom: space.sm },
  link: { alignSelf: "flex-start", paddingVertical: space.md },
});
