import { router, type Href } from "expo-router";
import { Bell, CheckCheck, X } from "lucide-react-native";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";

import type { AppNotification } from "@/api/notifications";
import { EmptyState, ErrorState, IconButton, Rule, Screen, Skeleton, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { useMarkAllRead, useMarkRead, useNotifications } from "@/features/notifications/hooks";
import { errorMessage } from "@/lib/errors";
import { formatRelative } from "@/lib/format";
import { RoleAccentProvider, useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

function NotificationsList() {
  const { user } = useAuth();
  const { colors, accent } = useTheme();
  const notifications = useNotifications();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const items = notifications.data?.pages.flatMap((page) => page.items) ?? [];
  const hasUnread = items.some((n) => !n.isRead);

  function open(notification: AppNotification) {
    if (!notification.isRead) markRead.mutate(notification.id);
    const pickupId = notification.relatedPickupRequestId;
    if (!pickupId) return;
    const href: Href =
      user?.role === "COLLECTOR"
        ? { pathname: "/collector/jobs/[id]", params: { id: pickupId } }
        : { pathname: "/pickups/[id]", params: { id: pickupId } };
    router.back();
    router.push(href);
  }

  return (
    <Screen scroll={false}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text variant="h1" accessibilityRole="header" style={styles.title}>
                Notifications
              </Text>
              {hasUnread && <IconButton icon={CheckCheck} label="Mark all as read" onPress={() => markAll.mutate()} />}
              <IconButton icon={X} label="Close" onPress={() => router.back()} />
            </View>
            {notifications.error && (
              <ErrorState message={errorMessage(notifications.error)} onRetry={() => void notifications.refetch()} />
            )}
            {notifications.isPending && <Skeleton height={180} />}
          </View>
        }
        ItemSeparatorComponent={() => <Rule spacing={0} />}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.isRead ? "" : "Unread. "}${item.title}. ${item.message}`}
            onPress={() => open(item)}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceSunken }]}
          >
            <View style={[styles.unread, { backgroundColor: item.isRead ? "transparent" : accent.fill }]} />
            <View style={styles.rowText}>
              <Text variant={item.isRead ? "smallStrong" : "bodyStrong"}>{item.title}</Text>
              <Text variant="small" tone="muted">
                {item.message}
              </Text>
              <Text variant="small" tone="faint">
                {formatRelative(item.createdAt)}
              </Text>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          notifications.isPending || notifications.error ? undefined : (
            <EmptyState icon={Bell} title="All caught up" body="Offers, pickup updates and reminders show up here." />
          )
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (notifications.hasNextPage && !notifications.isFetchingNextPage) void notifications.fetchNextPage();
        }}
        ListFooterComponent={notifications.isFetchingNextPage ? <ActivityIndicator color={accent.fill} style={styles.footer} /> : undefined}
        refreshControl={
          <RefreshControl
            refreshing={notifications.isRefetching}
            onRefresh={() => void notifications.refetch()}
            tintColor={accent.fill}
            colors={[accent.fill]}
          />
        }
      />
    </Screen>
  );
}

export default function Notifications() {
  const { user } = useAuth();
  return (
    <RoleAccentProvider role={user?.role === "COLLECTOR" ? "collector" : "user"}>
      <NotificationsList />
    </RoleAccentProvider>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: space.xxxl, width: "100%", maxWidth: 640, alignSelf: "center" },
  header: { gap: space.lg, marginBottom: space.sm },
  titleRow: { flexDirection: "row", alignItems: "center" },
  title: { flex: 1 },
  row: { flexDirection: "row", gap: space.md, paddingVertical: space.md },
  unread: { width: 8, height: 8, borderRadius: 4, marginTop: 8 },
  rowText: { flex: 1, gap: 2 },
  footer: { marginVertical: space.lg },
});
