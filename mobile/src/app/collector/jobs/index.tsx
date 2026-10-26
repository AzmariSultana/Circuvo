import { router } from "expo-router";
import { Inbox } from "lucide-react-native";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";

import { EmptyState, ErrorState, Screen, ScreenHeader, Skeleton } from "@/components/ui";
import { useIsVerifiedCollector, VerificationBanner } from "@/features/jobs/components/VerificationBanner";
import { useOpenJobs } from "@/features/jobs/hooks";
import { PickupRow } from "@/features/pickups/components/PickupRow";
import { useT } from "@/i18n/I18nProvider";
import { errorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

export default function JobsBoard() {
  const { accent } = useTheme();
  const t = useT();
  const verified = useIsVerifiedCollector();
  const { data, isPending, error, refetch, isRefetching } = useOpenJobs(verified === true);
  const loading = verified === undefined || (verified && isPending);

  return (
    <Screen scroll={false}>
      <FlatList
        data={verified ? (data ?? []) : []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <ScreenHeader eyebrow={t.jobs.eyebrow} title={t.jobs.title} />
            <VerificationBanner />
            {error && <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />}
            {loading && [0, 1, 2].map((i) => <Skeleton key={i} height={104} />)}
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <PickupRow
            pickup={item}
            stamp={item.hasSubmittedOffer ? { label: t.jobs.offerSent, tone: "accent" } : { label: t.jobs.open, tone: "warning" }}
            onPress={() => router.push({ pathname: "/collector/jobs/[id]", params: { id: item.id } })}
          />
        )}
        ListEmptyComponent={
          loading || error || !verified ? undefined : (
            <EmptyState icon={Inbox} title={t.jobs.emptyTitle} body={t.jobs.emptyBody} />
          )
        }
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={accent.fill} colors={[accent.fill]} />
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: space.xxxl, width: "100%", maxWidth: 640, alignSelf: "center" },
  header: { gap: space.lg, marginBottom: space.lg },
  separator: { height: space.md },
});
