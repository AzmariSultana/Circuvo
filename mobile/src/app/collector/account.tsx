import { router } from "expo-router";
import { Archive, Banknote, MessageSquareWarning } from "lucide-react-native";
import { StyleSheet } from "react-native";

import type { VerificationStatus } from "@/api/users";
import { MenuRow } from "@/components/MenuRow";
import { Card, LedgerRow, Stamp, type StampTone } from "@/components/ui";
import { AccountScreen } from "@/features/profile/AccountScreen";
import { useProfile } from "@/features/profile/hooks";
import { useT } from "@/i18n/I18nProvider";
import { space } from "@/theme/tokens";

const VERIFICATION_TONE: Record<VerificationStatus, StampTone> = {
  APPROVED: "success",
  PENDING: "warning",
  REJECTED: "danger",
};

export default function CollectorAccount() {
  const t = useT();
  const { data } = useProfile();
  const profile = data?.collectorProfile;

  return (
    <AccountScreen>
      {profile && (
        <Card style={styles.card}>
          <LedgerRow
            label={t.account.verification}
            value={
              <Stamp
                label={t.account.verificationStatus[profile.verificationStatus]}
                tone={VERIFICATION_TONE[profile.verificationStatus]}
              />
            }
          />
          <LedgerRow
            label={t.account.rating}
            value={profile.averageRating != null ? `${profile.averageRating.toFixed(1)} ★ (${profile.totalRatings})` : t.account.noRatings}
          />
          <LedgerRow label={t.account.vehicle} value={t.vehicles[profile.vehicleType]} mono={false} />
          {profile.vehicleNumber ? <LedgerRow label={t.account.vehicleNumber} value={profile.vehicleNumber} /> : null}
          {profile.serviceArea ? <LedgerRow label={t.account.serviceArea} value={profile.serviceArea} mono={false} /> : null}
        </Card>
      )}
      <MenuRow icon={Archive} label={t.account.stock} hint={t.account.stockHint} onPress={() => router.push("/stock")} />
      <MenuRow icon={Banknote} label={t.account.payments} hint={t.account.paymentsCollector} onPress={() => router.push("/payments")} />
      <MenuRow
        icon={MessageSquareWarning}
        label={t.account.complaints}
        hint={t.account.complaintsHint}
        onPress={() => router.push("/complaints")}
      />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs },
});
