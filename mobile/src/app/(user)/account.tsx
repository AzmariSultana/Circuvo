import { router } from "expo-router";
import { BadgeCheck, Banknote, Gift, MessageSquareWarning } from "lucide-react-native";

import { MenuRow } from "@/components/MenuRow";
import { AccountScreen } from "@/features/profile/AccountScreen";
import { useT } from "@/i18n/I18nProvider";

export default function UserAccount() {
  const t = useT();
  return (
    <AccountScreen>
      <MenuRow icon={Banknote} label={t.account.payments} hint={t.account.paymentsHousehold} onPress={() => router.push("/payments")} />
      <MenuRow icon={Gift} label={t.account.invite} hint={t.account.inviteHint} onPress={() => router.push("/referrals")} />
      <MenuRow
        icon={MessageSquareWarning}
        label={t.account.complaints}
        hint={t.account.complaintsHint}
        onPress={() => router.push("/complaints")}
      />
      <MenuRow icon={BadgeCheck} label={t.account.collectors} hint={t.account.collectorsHint} onPress={() => router.push("/collectors")} />
    </AccountScreen>
  );
}
