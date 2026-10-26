import { Screen, ScreenHeader, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";

export default function Today() {
  const { user } = useAuth();
  return (
    <Screen>
      <ScreenHeader eyebrow="Collector" title={`Hi, ${user?.fullName.split(" ")[0] ?? ""}`} />
      <Text tone="muted">Your assigned jobs will appear here.</Text>
    </Screen>
  );
}
