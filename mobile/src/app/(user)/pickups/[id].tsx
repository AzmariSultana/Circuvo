import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { HandCoins } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import type { PickupDetail } from "@/api/pickups";
import { Button, Card, EmptyState, ErrorState, Field, LedgerRow, LoadingState, Screen, Stamp, Text } from "@/components/ui";
import { OfferCard } from "@/features/pickups/components/OfferCard";
import { RatingInput } from "@/features/pickups/components/RatingInput";
import { StatusTimeline } from "@/features/pickups/components/StatusTimeline";
import { TrackingCard } from "@/features/pickups/components/TrackingCard";
import { WeightsCard } from "@/features/pickups/components/WeightsCard";
import {
  useAcceptOffer,
  useCancelPickup,
  usePickup,
  usePickupOffers,
  usePickupRoom,
  useRatePickup,
} from "@/features/pickups/hooks";
import { CATEGORY_BY_VALUE, describeWeight, PICKUP_STATUS, STOP_REASONS, summarizeCategories } from "@/features/pickups/meta";
import { confirm } from "@/lib/confirm";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatShortDate } from "@/lib/format";
import { resolveImageUrl } from "@/lib/media";
import { radius, space } from "@/theme/tokens";

export default function PickupDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: pickup, isPending, error, refetch, isRefetching } = usePickup(id);
  usePickupRoom(id);

  if (isPending) return <LoadingState />;
  if (error || !pickup) {
    return (
      <Screen edges={[]}>
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      </Screen>
    );
  }

  const status = PICKUP_STATUS[pickup.status];
  const assigned = ["ASSIGNED", "EN_ROUTE", "ARRIVED"].includes(pickup.status);

  return (
    <Screen edges={[]} refreshing={isRefetching} onRefresh={() => void refetch()}>
      <View style={styles.title}>
        <Stamp label={status.label} tone={status.tone} />
        <Text variant="h1">{summarizeCategories(pickup.items, 3)}</Text>
        <Text tone="muted">{formatShortDate(pickup.pickupDate)}</Text>
      </View>

      {pickup.latestStopReason && pickup.stoppedAt && (
        <ErrorState
          message={`Your collector paused this pickup: ${STOP_REASONS[pickup.latestStopReason.reason]}${
            pickup.latestStopReason.customReason ? ` — ${pickup.latestStopReason.customReason}` : ""
          }`}
        />
      )}

      {pickup.status === "VERIFYING_WEIGHTS" && <WeightsCard pickup={pickup} />}
      {pickup.status === "PENDING" && <OffersSection pickupId={pickup.id} />}
      {assigned && <TrackingCard pickup={pickup} />}
      {pickup.status === "COMPLETED" && !pickup.hasRating && <RateSection pickupId={pickup.id} />}
      {pickup.status === "COMPLETED" && pickup.pointsEarned != null && (
        <Card tone="accent">
          <LedgerRow label="Green points earned" value={`+${pickup.pointsEarned}`} />
          {pickup.hasPayment !== undefined && (
            <LedgerRow
              label="Payment"
              value={<Stamp label={pickup.hasPayment ? "Received" : "Awaiting collector"} tone={pickup.hasPayment ? "success" : "warning"} />}
            />
          )}
        </Card>
      )}

      {pickup.status !== "CANCELLED" && (
        <Card>
          <Text variant="label" tone="muted" style={styles.sectionLabel}>
            Progress
          </Text>
          <StatusTimeline status={pickup.status} />
        </Card>
      )}

      <DetailsSection pickup={pickup} />
      <CancelSection pickup={pickup} />
      <Button
        label="Report a problem"
        variant="ghost"
        onPress={() => router.push({ pathname: "/complaints/new", params: { pickupId: pickup.id } })}
      />
    </Screen>
  );
}

function OffersSection({ pickupId }: { pickupId: string }) {
  const offers = usePickupOffers(pickupId, true);
  const accept = useAcceptOffer(pickupId);

  async function onAccept(offerId: string, collectorName: string) {
    const ok = await confirm({
      title: "Accept this offer?",
      message: `${collectorName} will be assigned and other offers will be declined.`,
      confirmLabel: "Accept",
    });
    if (ok) accept.mutate(offerId);
  }

  return (
    <View style={styles.section}>
      <Text variant="h2">Offers</Text>
      {accept.error && <ErrorState message={errorMessage(accept.error)} />}
      {offers.isPending ? (
        <LoadingState />
      ) : offers.error ? (
        <ErrorState message={errorMessage(offers.error)} onRetry={() => void offers.refetch()} />
      ) : offers.data.length === 0 ? (
        <Card>
          <EmptyState
            icon={HandCoins}
            title="Waiting for offers"
            body="Collectors near you are notified. New offers appear here as they arrive."
          />
        </Card>
      ) : (
        offers.data.map((offer) => (
          <OfferCard
            key={offer.id}
            offer={offer}
            accepting={accept.isPending && accept.variables === offer.id}
            disabled={accept.isPending}
            onAccept={() => void onAccept(offer.id, offer.collector.fullName)}
          />
        ))
      )}
    </View>
  );
}

function RateSection({ pickupId }: { pickupId: string }) {
  const rate = useRatePickup(pickupId);
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");

  return (
    <Card style={styles.section}>
      <Text variant="h3">How was your collector?</Text>
      <RatingInput value={score} onChange={setScore} />
      {score > 0 && (
        <Field label="Comment (optional)" value={comment} onChangeText={setComment} multiline maxLength={500} />
      )}
      {rate.error && <ErrorState message={errorMessage(rate.error)} />}
      <Button
        label="Submit rating"
        disabled={score === 0}
        loading={rate.isPending}
        onPress={() => rate.mutate({ score, comment: comment.trim() || undefined })}
      />
    </Card>
  );
}

function DetailsSection({ pickup }: { pickup: PickupDetail }) {
  const weight = describeWeight(pickup.items, pickup.estimatedMinKg, pickup.estimatedMaxKg);
  const photos = pickup.photoUrls.map((url) => resolveImageUrl(url)).filter((url): url is string => url !== null);

  return (
    <Card style={styles.section}>
      <Text variant="label" tone="muted">
        Details
      </Text>
      <Text variant="small">{pickup.pickupFormattedAddress}</Text>
      <View>
        {pickup.items.map((item) => (
          <LedgerRow
            key={item.id}
            label={CATEGORY_BY_VALUE[item.category]?.label ?? item.category}
            value={
              item.exactWeightKg != null
                ? `${item.exactWeightKg} kg`
                : item.quantity
                  ? `${item.quantity} ${item.quantityUnit ?? ""}`.trim()
                  : "—"
            }
          />
        ))}
        {weight && <LedgerRow label="Weight" value={weight} />}
        <LedgerRow label="Requested" value={formatDate(pickup.createdAt)} />
      </View>
      {pickup.wasteDescription && (
        <Text variant="small" tone="muted">
          {pickup.wasteDescription}
        </Text>
      )}
      {photos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
          {photos.map((uri, index) => (
            <Image key={uri} source={uri} style={styles.photo} contentFit="cover" accessibilityLabel={`Photo ${index + 1}`} />
          ))}
        </ScrollView>
      )}
    </Card>
  );
}

function CancelSection({ pickup }: { pickup: PickupDetail }) {
  const cancel = useCancelPickup(pickup.id);
  if (pickup.status === "COMPLETED" || pickup.status === "CANCELLED") return null;

  async function onCancel() {
    const ok = await confirm({
      title: "Cancel this pickup?",
      message: "Collectors will no longer see it. This can't be undone.",
      confirmLabel: "Cancel pickup",
      destructive: true,
    });
    if (ok) cancel.mutate();
  }

  return (
    <View style={styles.section}>
      {cancel.error && <ErrorState message={errorMessage(cancel.error)} />}
      <Button label="Cancel pickup" variant="danger" loading={cancel.isPending} onPress={() => void onCancel()} />
    </View>
  );
}

const styles = StyleSheet.create({
  title: { gap: space.sm },
  section: { gap: space.md },
  sectionLabel: { marginBottom: space.md },
  photos: { gap: space.sm },
  photo: { width: 120, height: 120, borderRadius: radius.md },
});
