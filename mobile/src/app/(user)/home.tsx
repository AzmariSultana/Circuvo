import { router } from "expo-router";
import { BadgeCheck, Bell, CalendarClock, Plus, ScanSearch, type LucideIcon } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { Button, Card, ErrorState, IconButton, Screen, Skeleton, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { useHasUnread } from "@/features/notifications/hooks";
import { PickupRow } from "@/features/pickups/components/PickupRow";
import { usePickupReminder, usePickups } from "@/features/pickups/hooks";
import { ACTIVE_STATUSES } from "@/features/pickups/meta";
import { PointsCard } from "@/features/rewards/PointsCard";
import { useT } from "@/i18n/I18nProvider";
import type { Dictionary } from "@/i18n/en";
import { errorMessage } from "@/lib/errors";
import { TIME_ZONE } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, space } from "@/theme/tokens";

function greeting(t: Dictionary): string {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: TIME_ZONE }).format(new Date()));
  if (hour < 12) return t.time.morning;
  if (hour < 17) return t.time.afternoon;
  return t.time.evening;
}

export default function Home() {
  const t = useT();
  const { user } = useAuth();
  const { accent } = useTheme();
  const hasUnread = useHasUnread();
  const pickups = usePickups();
  const reminder = usePickupReminder();

  const active = pickups.data?.pages.flatMap((p) => p.items).filter((p) => ACTIVE_STATUSES.includes(p.status)) ?? [];

  return (
    <Screen
      refreshing={pickups.isRefetching}
      onRefresh={() => {
        void pickups.refetch();
        void reminder.refetch();
      }}
    >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="label" tone="muted">
            {greeting(t)}
          </Text>
          <Text variant="h1" accessibilityRole="header">
            {user?.fullName.split(" ")[0]}
          </Text>
        </View>
        <IconButton
          icon={Bell}
          label={hasUnread ? t.common.notificationsUnread : t.common.notifications}
          badge={hasUnread}
          onPress={() => router.push("/notifications")}
        />
      </View>

      <PointsCard onPress={() => router.push("/rewards")} />

      <View style={styles.shortcuts}>
        <Shortcut icon={ScanSearch} title={t.home.visionTitle} body={t.home.visionBody} onPress={() => router.push("/scan")} />
        <Shortcut icon={BadgeCheck} title={t.home.collectorsTitle} body={t.home.collectorsBody} onPress={() => router.push("/collectors")} />
      </View>

      {reminder.data?.isDue && reminder.data.message && (
        <Card style={styles.reminder}>
          <CalendarClock size={22} color={accent.text} strokeWidth={iconStroke} aria-hidden />
          <Text variant="small" style={styles.reminderText}>
            {reminder.data.message}
          </Text>
        </Card>
      )}

      <View style={styles.sectionHeader}>
        <Text variant="h2">{t.home.inProgress}</Text>
        {active.length > 0 && (
          <Text variant="data" tone="muted">
            {active.length}
          </Text>
        )}
      </View>

      {pickups.isPending ? (
        <Skeleton height={104} />
      ) : pickups.error ? (
        <ErrorState message={errorMessage(pickups.error)} onRetry={() => void pickups.refetch()} />
      ) : active.length === 0 ? (
        <Card style={styles.empty}>
          <Text variant="bodyStrong">{t.home.nothingScheduled}</Text>
          <Text variant="small" tone="muted">
            {t.home.nothingScheduledBody}
          </Text>
          <Button label={t.tabs.request} icon={Plus} onPress={() => router.push("/request")} />
        </Card>
      ) : (
        active.map((pickup) => (
          <PickupRow
            key={pickup.id}
            pickup={pickup}
            onPress={() => router.push({ pathname: "/pickups/[id]", params: { id: pickup.id } })}
          />
        ))
      )}
    </Screen>
  );
}

function Shortcut({ icon: Icon, title, body, onPress }: { icon: LucideIcon; title: string; body: string; onPress: () => void }) {
  const { accent } = useTheme();
  return (
    <Card onPress={onPress} accessibilityLabel={`${title}. ${body}`} style={styles.shortcut}>
      <Icon size={22} color={accent.text} strokeWidth={iconStroke} aria-hidden />
      <Text variant="bodyStrong">{title}</Text>
      <Text variant="small" tone="muted">
        {body}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  shortcuts: { flexDirection: "row", gap: space.md },
  shortcut: { flex: 1, gap: space.xs },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerText: { gap: space.xs },
  reminder: { flexDirection: "row", alignItems: "center", gap: space.md },
  reminderText: { flex: 1 },
  sectionHeader: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginTop: space.sm },
  empty: { gap: space.md },
});
