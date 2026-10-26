import { router } from "expo-router";
import { Archive, Banknote, MessageSquareWarning } from "lucide-react-native";
import { StyleSheet } from "react-native";

import { MenuRow } from "@/components/MenuRow";
import { Card, LedgerRow, Stamp, type StampTone } from "@/components/ui";
import { VEHICLE_LABELS } from "@/features/pickups/meta";
import { AccountScreen } from "@/features/profile/AccountScreen";
import { useProfile } from "@/features/profile/hooks";
import { space } from "@/theme/tokens";

const VERIFICATION: Record<string, { label: string; tone: StampTone }> = {
  APPROVED: { label: "Verified", tone: "success" },
  PENDING: { label: "Pending", tone: "warning" },
  REJECTED: { label: "Rejected", tone: "danger" },
};

export default function CollectorAccount() {
  const { data } = useProfile();
  const profile = data?.collectorProfile;

  return (
    <AccountScreen>
      {profile && (
        <Card style={styles.card}>
          <LedgerRow label="Verification" value={<Stamp {...VERIFICATION[profile.verificationStatus]} />} />
          <LedgerRow
            label="Rating"
            value={profile.averageRating != null ? `${profile.averageRating.toFixed(1)} ★ (${profile.totalRatings})` : "No ratings yet"}
          />
          <LedgerRow label="Vehicle" value={VEHICLE_LABELS[profile.vehicleType]} mono={false} />
          {profile.vehicleNumber ? <LedgerRow label="Vehicle no." value={profile.vehicleNumber} /> : null}
          {profile.serviceArea ? <LedgerRow label="Service area" value={profile.serviceArea} mono={false} /> : null}
        </Card>
      )}
      <MenuRow icon={Archive} label="Stock" hint="What you hold, and handovers to the city" onPress={() => router.push("/stock")} />
      <MenuRow icon={Banknote} label="Payments" hint="What you have paid households" onPress={() => router.push("/payments")} />
      <MenuRow icon={MessageSquareWarning} label="Complaints" hint="Report a problem with a pickup" onPress={() => router.push("/complaints")} />
    </AccountScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.xs },
});
