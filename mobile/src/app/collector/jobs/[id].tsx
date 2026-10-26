import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { EyeOff } from "lucide-react-native";
import { ScrollView, StyleSheet, View } from "react-native";

import { Button, Card, ErrorState, LedgerRow, LoadingState, Screen, Stamp, Text } from "@/components/ui";
import { ActiveJobCard } from "@/features/jobs/components/ActiveJobCard";
import { OfferForm } from "@/features/jobs/components/OfferForm";
import { useIgnoreJob, useJob } from "@/features/jobs/hooks";
import { CATEGORY_BY_VALUE, describeWeight, summarizeCategories } from "@/features/pickups/meta";
import { confirm } from "@/lib/confirm";
import { errorMessage } from "@/lib/errors";
import { formatShortDate } from "@/lib/format";
import { resolveImageUrl } from "@/lib/media";
import { radius, space } from "@/theme/tokens";

export default function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { job, isAssigned, isPending, error } = useJob(id);
  const ignore = useIgnoreJob();

  if (isPending) return <LoadingState />;
  if (!job) {
    return (
      <Screen edges={[]}>
        <ErrorState message={error ? errorMessage(error) : "This job is no longer available."} onRetry={() => router.back()} />
      </Screen>
    );
  }

  if (isAssigned) {
    return (
      <Screen edges={[]}>
        <ActiveJobCard job={job} />
      </Screen>
    );
  }

  const photos = job.photoUrls.map((url) => resolveImageUrl(url)).filter((url): url is string => url !== null);
  const weight = describeWeight(job.items, job.estimatedMinKg, job.estimatedMaxKg);

  async function onIgnore() {
    const ok = await confirm({
      title: "Hide this job?",
      message: "It won't appear on your board again.",
      confirmLabel: "Hide",
      destructive: true,
    });
    if (ok) ignore.mutate(id, { onSuccess: () => router.back() });
  }

  return (
    <Screen edges={[]} keyboard>
      <View style={styles.title}>
        <Stamp label={job.hasSubmittedOffer ? "Offer sent" : "Open"} tone={job.hasSubmittedOffer ? "accent" : "warning"} />
        <Text variant="h1">{summarizeCategories(job.items, 3)}</Text>
        <Text tone="muted">{job.pickupFormattedAddress}</Text>
      </View>

      {photos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
          {photos.map((uri, index) => (
            <Image key={uri} source={uri} style={styles.photo} contentFit="cover" accessibilityLabel={`Photo ${index + 1}`} />
          ))}
        </ScrollView>
      )}

      <Card style={styles.details}>
        <LedgerRow label="Pickup day" value={formatShortDate(job.pickupDate)} />
        {weight && <LedgerRow label="Household estimate" value={weight} />}
        {job.items.map((item) => (
          <LedgerRow
            key={item.id}
            label={CATEGORY_BY_VALUE[item.category]?.label ?? item.category}
            value={item.quantity ? `${item.quantity} ${item.quantityUnit ?? ""}`.trim() : "—"}
          />
        ))}
        {job.wasteDescription && (
          <Text variant="small" tone="muted" style={styles.description}>
            {job.wasteDescription}
          </Text>
        )}
      </Card>

      {job.hasSubmittedOffer ? (
        <Card tone="accent">
          <Text variant="bodyStrong">Offer sent</Text>
          <Text variant="small" tone="muted">
            You&apos;ll be notified if the household accepts it.
          </Text>
        </Card>
      ) : (
        <OfferForm job={job} onSubmitted={() => router.back()} />
      )}

      {ignore.error && <ErrorState message={errorMessage(ignore.error)} />}
      <Button label="Not interested" variant="ghost" icon={EyeOff} loading={ignore.isPending} onPress={() => void onIgnore()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { gap: space.sm },
  photos: { gap: space.sm },
  photo: { width: 140, height: 140, borderRadius: radius.md },
  details: { gap: space.xs },
  description: { marginTop: space.sm },
});
