import { router } from "expo-router";
import { BadgeCheck, Banknote, Gift, MessageSquareWarning } from "lucide-react-native";

import { MenuRow } from "@/components/MenuRow";
import { AccountScreen } from "@/features/profile/AccountScreen";

export default function UserAccount() {
  return (
    <AccountScreen>
      <MenuRow icon={Banknote} label="Payments" hint="Money received for your pickups" onPress={() => router.push("/payments")} />
      <MenuRow icon={Gift} label="Invite friends" hint="Your referral code and rewards" onPress={() => router.push("/referrals")} />
      <MenuRow icon={MessageSquareWarning} label="Complaints" hint="Report a problem with a pickup" onPress={() => router.push("/complaints")} />
      <MenuRow icon={BadgeCheck} label="Collectors" hint="Browse verified collectors near you" onPress={() => router.push("/collectors")} />
    </AccountScreen>
  );
}
