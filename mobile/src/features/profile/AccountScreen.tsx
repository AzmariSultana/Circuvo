import { router } from "expo-router";
import { LogOut, Pencil } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Alert, Platform, StyleSheet, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { Button, Card, ErrorState, LedgerRow, Screen, ScreenHeader, Segmented, Stamp, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { useProfile } from "@/features/profile/hooks";
import { useI18n } from "@/i18n/I18nProvider";
import { LOCALES } from "@/i18n/locale";
import { useFormat } from "@/i18n/useFormat";
import { errorMessage } from "@/lib/errors";
import { space } from "@/theme/tokens";

/** Shared account screen; each role passes its own extra sections. */
export function AccountScreen({ children }: { children?: ReactNode }) {
  const { user, signOut } = useAuth();
  const { data: profile } = useProfile();
  const { t, locale, setLocale } = useI18n();
  const format = useFormat();
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  if (!user) return null;

  async function doSignOut() {
    setSigningOut(true);
    setError(null);
    try {
      await signOut();
    } catch (err) {
      setError(errorMessage(err));
      setSigningOut(false);
    }
  }

  function confirmSignOut() {
    if (Platform.OS === "web") return void doSignOut();
    Alert.alert(t.account.signOutTitle, t.account.signOutBody, [
      { text: t.common.cancel, style: "cancel" },
      { text: t.auth.signOut, style: "destructive", onPress: () => void doSignOut() },
    ]);
  }

  return (
    <Screen>
      <ScreenHeader eyebrow={t.account.eyebrow} title={t.account.title} />

      <Card style={styles.identityCard}>
        <View style={styles.identity}>
          <Avatar name={user.fullName} uri={user.avatarUrl} size={56} />
          <View style={styles.identityText}>
            <Text variant="h3">{user.fullName}</Text>
            <Text variant="small" tone="muted" numberOfLines={1}>
              {user.email}
            </Text>
          </View>
        </View>
        <Button label={t.account.edit} variant="secondary" icon={Pencil} onPress={() => router.push("/profile")} />
      </Card>

      {children}

      <Card style={styles.ledger}>
        <LedgerRow label={t.account.phone} value={user.phone ?? t.account.notSet} />
        <LedgerRow label={t.account.email} value={user.email} mono={false} />
        <LedgerRow
          label={t.account.emailStatus}
          value={
            <Stamp
              label={user.isEmailVerified ? t.account.verified : t.account.unverified}
              tone={user.isEmailVerified ? "success" : "warning"}
            />
          }
        />
        {user.role !== "COLLECTOR" && (
          <LedgerRow label={t.account.address} value={profile?.formattedAddress ?? t.account.notSet} mono={false} />
        )}
        <LedgerRow label={t.account.memberSince} value={format.date(user.createdAt)} />
      </Card>

      <View style={styles.language}>
        <Text variant="label" tone="muted">
          {t.language.title}
        </Text>
        <Segmented value={locale} onChange={setLocale} options={LOCALES} />
      </View>

      {error && <ErrorState message={error} />}

      <Button label={t.auth.signOut} variant="danger" icon={LogOut} loading={signingOut} onPress={confirmSignOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  identityCard: { gap: space.lg },
  identity: { flexDirection: "row", alignItems: "center", gap: space.lg },
  identityText: { flex: 1, gap: 2 },
  ledger: { gap: space.xs },
  language: { gap: space.sm },
});
