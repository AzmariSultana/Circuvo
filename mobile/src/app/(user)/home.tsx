import { Screen, ScreenHeader, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";

export default function Home() {
  const { user } = useAuth();
  return (
    <Screen>
      <ScreenHeader eyebrow="Household" title={`Hi, ${user?.fullName.split(" ")[0] ?? ""}`} />
      <Text tone="muted">Your pickups will appear here.</Text>
    </Screen>
  );
}
