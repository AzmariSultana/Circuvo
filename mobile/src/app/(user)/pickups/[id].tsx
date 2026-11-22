import { Image } from "expo-image";
import { formatItemAmount } from "@/features/pickups/amount";
import { useItemLabel } from "@/features/catalog/hooks";
import { router, useLocalSearchParams } from "expo-router";
import { HandCoins } from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import type { PickupDetail, PickupStatus } from "@/api/pickups";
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
import { describeWeight, pickupStatus, summarizeCategories } from "@/features/pickups/meta";
import { useI18n, useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { confirm } from "@/lib/confirm";
import { errorMessage } from "@/lib/errors";
import { resolveImageUrl } from "@/lib/media";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

export default function PickupDetailScreen() {
  const t = useT();
  const itemLabel = useItemLabel();
  const format = useFormat();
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

  const status = pickupStatus(pickup.status, t);
  const assigned = ["ASSIGNED", "EN_ROUTE", "ARRIVED"].includes(pickup.status);
  const stop = pickup.latestStopReason;

  return (
    <Screen edges={[]} refreshing={isRefetching} onRefresh={() => void refetch()}>
      <View style={styles.title}>
        <Stamp label={status.label} tone={status.tone} />
        <Text variant="h1">{summarizeCategories(pickup.items, itemLabel, 3)}</Text>
        <Text tone="muted">{format.shortDate(pickup.pickupDate)}</Text>
      </View>

      {stop && pickup.stoppedAt && (
        <ErrorState
          message={t.pickups.paused(`${t.stopReasons[stop.reason]}${stop.customReason ? `, ${stop.customReason}` : ""}`)}
        />
      )}

      {pickup.status === "VERIFYING_WEIGHTS" && <WeightsCard pickup={pickup} />}
      {pickup.status === "PENDING" && <OffersSection pickupId={pickup.id} />}
      {pickup.status === "ARRIVED" && (pickup.handoverVerified || pickup.handoverCode) && (
        <Card tone="accent">
          {pickup.handoverVerified ? (
            <Text variant="bodyStrong">{t.pickups.codeVerified}</Text>
          ) : (
            <>
              <Text variant="bodyStrong">{t.pickups.codeTitle}</Text>
              <Text variant="small" tone="muted">
                {t.pickups.codeHint}
              </Text>
              <Text variant="h1" style={styles.code} accessibilityLabel={`${t.pickups.codeTitle} ${pickup.handoverCode?.split("").join(" ")}`}>
                {pickup.handoverCode}
              </Text>
            </>
          )}
        </Card>
      )}
      {assigned && <TrackingCard pickup={pickup} />}
      {pickup.status === "COMPLETED" && !pickup.hasRating && <RateSection pickupId={pickup.id} />}
      {pickup.status === "COMPLETED" && pickup.pointsEarned != null && (
        <Card tone="accent">
          <LedgerRow label={t.pickups.pointsEarned} value={`+${pickup.pointsEarned}`} />
          {pickup.hasPayment !== undefined && (
            <LedgerRow
              label={t.pickups.payment}
              value={
                <Stamp
                  label={pickup.hasPayment ? t.pickups.paymentReceived : t.pickups.paymentAwaiting}
                  tone={pickup.hasPayment ? "success" : "warning"}
                />
              }
            />
          )}
        </Card>
      )}

      {pickup.status !== "CANCELLED" && (
        <Card>
          <Text variant="label" tone="muted" style={styles.sectionLabel}>
            {t.pickups.progress}
          </Text>
          <StatusTimeline status={pickup.status} />
        </Card>
      )}

      <DetailsSection pickup={pickup} />
      <CancelSection pickup={pickup} />
      <Button
        label={t.pickups.report}
        variant="ghost"
        onPress={() => router.push({ pathname: "/complaints/new", params: { pickupId: pickup.id } })}
      />
    </Screen>
  );
}

function OffersSection({ pickupId }: { pickupId: string }) {
  const t = useT();
  const offers = usePickupOffers(pickupId, true);
  const accept = useAcceptOffer(pickupId);

  async function onAccept(offerId: string, collectorName: string) {
    const ok = await confirm({
      title: t.pickups.acceptTitle,
      message: t.pickups.acceptBody(collectorName),
      confirmLabel: t.pickups.accept,
      cancelLabel: t.common.cancel,
    });
    if (ok) accept.mutate(offerId);
  }

  return (
    <View style={styles.section}>
      <Text variant="h2">{t.pickups.offers}</Text>
      {accept.error && <ErrorState message={errorMessage(accept.error)} />}
      {offers.isPending ? (
        <LoadingState />
      ) : offers.error ? (
        <ErrorState message={errorMessage(offers.error)} onRetry={() => void offers.refetch()} />
      ) : offers.data.length === 0 ? (
        <Card>
          <EmptyState icon={HandCoins} title={t.pickups.waitingOffers} body={t.pickups.waitingOffersBody} />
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
  const t = useT();
  const rate = useRatePickup(pickupId);
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");

  return (
    <Card style={styles.section}>
      <Text variant="h3">{t.pickups.rateTitle}</Text>
      <RatingInput value={score} onChange={setScore} />
      {score > 0 && <Field label={t.pickups.comment} value={comment} onChangeText={setComment} multiline maxLength={500} />}
      {rate.error && <ErrorState message={errorMessage(rate.error)} />}
      <Button
        label={t.pickups.submitRating}
        disabled={score === 0}
        loading={rate.isPending}
        onPress={() => rate.mutate({ score, comment: comment.trim() || undefined })}
      />
    </Card>
  );
}

function DetailsSection({ pickup }: { pickup: PickupDetail }) {
  const itemLabel = useItemLabel();
  const { locale } = useI18n();
  const t = useT();
  const { colors } = useTheme();
  const format = useFormat();
  const weight = describeWeight(pickup.items, pickup.estimatedMinKg, pickup.estimatedMaxKg, t);
  const photos = pickup.photoUrls.map((url) => resolveImageUrl(url)).filter((url): url is string => url !== null);

  return (
    <Card style={styles.section}>
      <Text variant="label" tone="muted">
        {t.pickups.details}
      </Text>
      <Text variant="small">{pickup.pickupFormattedAddress}</Text>
      <View>
        {pickup.items.map((item) => (
          <LedgerRow
            key={item.id}
            label={itemLabel(item)}
            value={formatItemAmount(item, locale === "bn") ?? "-"}
          />
        ))}
        {weight && <LedgerRow label={t.pickups.weight} value={weight} />}
        <LedgerRow label={t.pickups.requested} value={format.date(pickup.createdAt)} />
      </View>
      {pickup.wasteDescription && (
        <Text variant="small" tone="muted">
          {pickup.wasteDescription}
        </Text>
      )}
      {photos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
          {photos.map((uri, index) => (
            <Image
              key={uri}
              source={uri}
              style={[styles.photo, { backgroundColor: colors.surfaceSunken }]}
              contentFit="cover"
              accessibilityLabel={t.common.photo(index + 1)}
            />
          ))}
        </ScrollView>
      )}
    </Card>
  );
}

/** Once the collector is at the door the pickup can only be finished or reported, not cancelled. */
const CANCELLABLE: PickupStatus[] = ["PENDING", "ASSIGNED", "EN_ROUTE"];

function CancelSection({ pickup }: { pickup: PickupDetail }) {
  const t = useT();
  const cancel = useCancelPickup(pickup.id);
  if (!CANCELLABLE.includes(pickup.status)) return null;

  async function onCancel() {
    const ok = await confirm({
      title: t.pickups.cancelTitle,
      message: t.pickups.cancelBody,
      confirmLabel: t.pickups.cancel,
      cancelLabel: t.common.notNow,
      destructive: true,
    });
    if (ok) cancel.mutate();
  }

  return (
    <View style={styles.section}>
      {cancel.error && <ErrorState message={errorMessage(cancel.error)} />}
      <Button label={t.pickups.cancel} variant="danger" loading={cancel.isPending} onPress={() => void onCancel()} />
    </View>
  );
}

const styles = StyleSheet.create({
  code: { textAlign: "center", letterSpacing: 12 },
  title: { gap: space.sm },
  section: { gap: space.md },
  sectionLabel: { marginBottom: space.md },
  photos: { gap: space.sm },
  photo: { width: 120, height: 120, borderRadius: radius.md },
});
