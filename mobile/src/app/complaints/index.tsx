import { Image } from "expo-image";
import { router } from "expo-router";
import { MessageSquareWarning, Plus } from "lucide-react-native";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";

import type { Complaint, ComplaintStatus } from "@/api/complaints";
import { Button, Card, EmptyState, ErrorState, Screen, Skeleton, Stamp, Text, type StampTone } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { useComplaints } from "@/features/complaints/hooks";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { resolveImageUrl } from "@/lib/media";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

const STATUS: Record<ComplaintStatus, { label: string; tone: StampTone }> = {
  OPEN: { label: "Open", tone: "warning" },
  IN_REVIEW: { label: "In review", tone: "info" },
  RESOLVED: { label: "Resolved", tone: "success" },
  DISMISSED: { label: "Dismissed", tone: "neutral" },
};

export default function Complaints() {
  const { accent } = useTheme();
  const { data, isPending, error, refetch, isRefetching } = useComplaints();

  return (
    <Screen
      scroll={false}
      edges={[]}
      footer={<Button label="Report a problem" icon={Plus} onPress={() => router.push("/complaints/new")} />}
    >
      <FlatList
        data={data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text variant="small" tone="muted">
              Complaints you raised, and any raised about you. Our team reviews each one.
            </Text>
            {error && <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />}
            {isPending && <Skeleton height={140} />}
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => <ComplaintCard complaint={item} />}
        ListEmptyComponent={
          isPending || error ? undefined : (
            <EmptyState icon={MessageSquareWarning} title="No complaints" body="If something goes wrong with a pickup, report it here." />
          )
        }
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={accent.fill} colors={[accent.fill]} />
        }
      />
    </Screen>
  );
}

function ComplaintCard({ complaint }: { complaint: Complaint }) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const status = STATUS[complaint.status];
  const aboutMe = complaint.againstUserId === user?.id;

  return (
    <Card style={styles.card}>
      <View style={styles.cardTop}>
        <Text variant="label" tone={aboutMe ? "danger" : "muted"}>
          {aboutMe ? `From ${complaint.complainant?.fullName ?? "a user"}` : complaint.againstUser ? `About ${complaint.againstUser.fullName}` : "Your report"}
        </Text>
        <Stamp label={status.label} tone={status.tone} />
      </View>
      <Text variant="body">{complaint.description}</Text>
      {complaint.photos.length > 0 && (
        <View style={styles.photos}>
          {complaint.photos.map((photo, index) => (
            <Image
              key={photo}
              source={resolveImageUrl(photo)}
              style={styles.photo}
              contentFit="cover"
              accessibilityLabel={`Complaint photo ${index + 1}`}
            />
          ))}
        </View>
      )}
      <Text variant="small" tone="faint">
        {formatDate(complaint.createdAt)}
        {complaint.pickupRequest?.pickupFormattedAddress ? ` · ${complaint.pickupRequest.pickupFormattedAddress}` : ""}
      </Text>
      {complaint.resolutionNotes && (
        <View style={[styles.resolution, { borderLeftColor: colors.success }]}>
          <Text variant="smallStrong">Resolution</Text>
          <Text variant="small" tone="muted">
            {complaint.resolutionNotes}
          </Text>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, paddingBottom: space.xxxl, width: "100%", maxWidth: 640, alignSelf: "center" },
  header: { gap: space.md, marginBottom: space.lg },
  separator: { height: space.md },
  card: { gap: space.sm },
  cardTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md },
  photos: { flexDirection: "row", gap: space.sm },
  photo: { width: 72, height: 72, borderRadius: radius.md },
  resolution: { borderLeftWidth: 3, paddingLeft: space.md, gap: 2, marginTop: space.xs },
});
