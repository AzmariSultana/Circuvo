import { LogOut } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import { Alert, Platform, StyleSheet, View } from "react-native";

import { Avatar } from "@/components/Avatar";
import { Button, Card, ErrorState, LedgerRow, Screen, ScreenHeader, Stamp, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { space } from "@/theme/tokens";

/** Shared account screen; each role passes its own extra sections. */
export function AccountScreen({ children }: { children?: ReactNode }) {
  const { user, signOut } = useAuth();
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
    Alert.alert("Sign out?", "You'll need your password to sign back in.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void doSignOut() },
    ]);
  }

  return (
    <Screen>
      <ScreenHeader eyebrow="Account" title="Profile" />

      <Card>
        <View style={styles.identity}>
          <Avatar name={user.fullName} uri={user.avatarUrl} size={56} />
          <View style={styles.identityText}>
            <Text variant="h3">{user.fullName}</Text>
            <Text variant="small" tone="muted">
              {user.email}
            </Text>
          </View>
        </View>
      </Card>

      {children}

      <Card style={styles.ledger}>
        <LedgerRow label="Phone" value={user.phone ?? "—"} />
        <LedgerRow label="Member since" value={formatDate(user.createdAt)} />
        <LedgerRow label="Email" value={<Stamp label={user.isEmailVerified ? "Verified" : "Unverified"} tone={user.isEmailVerified ? "success" : "warning"} />} />
      </Card>

      {error && <ErrorState message={error} />}

      <Button label="Sign out" variant="danger" icon={LogOut} loading={signingOut} onPress={confirmSignOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: space.lg },
  identityText: { flex: 1, gap: 2 },
  ledger: { gap: space.xs },
});
