import { MailCheck } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { resendVerificationEmail, verifyEmail } from "@/api/auth";
import { Button, ErrorState, Field, Screen, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { verifySchema } from "@/features/auth/schemas";
import { useT } from "@/i18n/I18nProvider";
import { errorMessage, fieldErrors } from "@/lib/errors";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, iconStroke, radius, space } from "@/theme/tokens";

export default function VerifyEmail() {
  const t = useT();
  const { user, setUser, signOut } = useAuth();
  const { accent } = useTheme();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<"verify" | "resend" | null>(null);

  async function verify() {
    const invalid = fieldErrors(verifySchema(t), { code });
    if (invalid) return setError(invalid.code ?? null);
    setBusy("verify");
    setError(null);
    try {
      const { user: verified } = await verifyEmail(code);
      setUser(verified);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(null);
    }
  }

  async function resend() {
    setBusy("resend");
    setError(null);
    try {
      await resendVerificationEmail();
      setNotice(t.auth.resent);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen
      keyboard
      footer={
        <>
          <Button label={t.auth.verify} size="lg" haptic loading={busy === "verify"} onPress={verify} />
          <Button label={t.auth.differentAccount} variant="ghost" onPress={() => void signOut()} />
        </>
      }
    >
      <View style={[styles.icon, { backgroundColor: accent.soft }]}>
        <MailCheck size={28} color={accent.text} strokeWidth={iconStroke} aria-hidden />
      </View>
      <View style={styles.header}>
        <Text variant="h1" accessibilityRole="header">
          {t.auth.verifyTitle}
        </Text>
        <Text tone="muted">{t.auth.verifyIntro(user?.email ?? "")}</Text>
      </View>

      {error && <ErrorState message={error} />}

      <Field
        label={t.auth.verificationCode}
        value={code}
        onChangeText={(value) => setCode(value.replace(/\D/g, ""))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        onSubmitEditing={verify}
        style={styles.code}
      />

      <Button
        label={notice ?? t.auth.resend}
        variant="secondary"
        fullWidth={false}
        loading={busy === "resend"}
        disabled={notice !== null}
        onPress={resend}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 56,
    height: 56,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    marginTop: space.xl,
  },
  header: { gap: space.sm },
  code: { fontSize: 24, letterSpacing: 8, fontFamily: fonts.monoBold },
});
