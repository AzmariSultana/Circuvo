import { router } from "expo-router";
import { Bell, Inbox } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { EmptyState, ErrorState, IconButton, Screen, Skeleton, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { ActiveJobCard } from "@/features/jobs/components/ActiveJobCard";
import { VerificationBanner } from "@/features/jobs/components/VerificationBanner";
import { useAssignedJobs } from "@/features/jobs/hooks";
import { useHasUnread } from "@/features/notifications/hooks";
import { PickupRow } from "@/features/pickups/components/PickupRow";
import { useT } from "@/i18n/I18nProvider";
import { errorMessage } from "@/lib/errors";
import { space } from "@/theme/tokens";

const IN_MOTION = ["EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];

export default function Today() {
  const t = useT();
  const { user } = useAuth();
  const hasUnread = useHasUnread();
  const { data: jobs, isPending, error, refetch, isRefetching } = useAssignedJobs();

  // A job already under way always comes first; otherwise the earliest scheduled one.
  const sorted = [...(jobs ?? [])].sort((a, b) => a.pickupDate.localeCompare(b.pickupDate));
  const current = sorted.find((job) => IN_MOTION.includes(job.status)) ?? sorted[0];
  const upcoming = sorted.filter((job) => job.id !== current?.id);

  return (
    <Screen refreshing={isRefetching} onRefresh={() => void refetch()}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="label" tone="muted">
            {t.collector.eyebrow}
          </Text>
          <Text variant="h1" accessibilityRole="header">
            {t.collector.route(user?.fullName.split(" ")[0] ?? "")}
          </Text>
        </View>
        <IconButton
          icon={Bell}
          label={hasUnread ? t.common.notificationsUnread : t.common.notifications}
          badge={hasUnread}
          onPress={() => router.push("/notifications")}
        />
      </View>

      <VerificationBanner />

      {isPending ? (
        <Skeleton height={320} />
      ) : error ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : !current ? (
        <EmptyState
          icon={Inbox}
          title={t.collector.noJobs}
          body={t.collector.noJobsBody}
          actionLabel={t.collector.browseJobs}
          onAction={() => router.push("/collector/jobs")}
        />
      ) : (
        <ActiveJobCard key={current.id} job={current} />
      )}

      {upcoming.length > 0 && (
        <>
          <Text variant="h2" style={styles.sectionTitle}>
            {t.collector.upNext}
          </Text>
          {upcoming.map((job) => (
            <PickupRow
              key={job.id}
              pickup={job}
              onPress={() => router.push({ pathname: "/collector/jobs/[id]", params: { id: job.id } })}
            />
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerText: { gap: space.xs, flex: 1 },
  sectionTitle: { marginTop: space.sm },
});
