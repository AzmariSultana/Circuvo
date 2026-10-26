import { router } from "expo-router";
import { ClipboardList } from "lucide-react-native";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from "react-native";

import { EmptyState, ErrorState, Screen, ScreenHeader, Segmented, Skeleton } from "@/components/ui";
import { PickupRow } from "@/features/pickups/components/PickupRow";
import { usePickups } from "@/features/pickups/hooks";
import { ACTIVE_STATUSES } from "@/features/pickups/meta";
import { errorMessage } from "@/lib/errors";
import { useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

type Filter = "active" | "history";

export default function Pickups() {
  const { accent } = useTheme();
  const [filter, setFilter] = useState<Filter>("active");
  const { data, isPending, error, refetch, isRefetching, fetchNextPage, hasNextPage, isFetchingNextPage } = usePickups();

  const pickups = useMemo(() => {
    const all = data?.pages.flatMap((page) => page.items) ?? [];
    return all.filter((p) => ACTIVE_STATUSES.includes(p.status) === (filter === "active"));
  }, [data, filter]);

  const header = (
    <View style={styles.header}>
      <ScreenHeader eyebrow="Your pickups" title="Pickups" />
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: "active", label: "Active" },
          { value: "history", label: "History" },
        ]}
      />
      {error && <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />}
      {isPending && [0, 1, 2].map((i) => <Skeleton key={i} height={104} />)}
    </View>
  );

  return (
    <Screen scroll={false}>
      <FlatList
        data={pickups}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <PickupRow pickup={item} onPress={() => router.push({ pathname: "/pickups/[id]", params: { id: item.id } })} />
        )}
        ListEmptyComponent={
          isPending || error ? undefined : (
            <EmptyState
              icon={ClipboardList}
              title={filter === "active" ? "No active pickups" : "No past pickups yet"}
              body={filter === "active" ? "Requests waiting for offers or a collector show up here." : "Completed and cancelled pickups are kept here."}
              actionLabel={filter === "active" ? "Request a pickup" : undefined}
              onAction={() => router.push("/request")}
            />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
        }}
        ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={accent.fill} style={styles.footer} /> : undefined}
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
  footer: { marginVertical: space.lg },
});
