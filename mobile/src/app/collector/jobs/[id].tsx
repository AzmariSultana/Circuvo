import { Image } from "expo-image";
import { formatItemAmount } from "@/features/pickups/amount";
import { useItemLabel } from "@/features/catalog/hooks";
import { router, useLocalSearchParams } from "expo-router";
import { EyeOff } from "lucide-react-native";
import { ScrollView, StyleSheet, View } from "react-native";

import { Button, Card, ErrorState, LedgerRow, LoadingState, Screen, Stamp, Text } from "@/components/ui";
import { ActiveJobCard } from "@/features/jobs/components/ActiveJobCard";
import { OfferForm } from "@/features/jobs/components/OfferForm";
import { useIgnoreJob, useJob } from "@/features/jobs/hooks";
import { describeWeight, summarizeCategories } from "@/features/pickups/meta";
import { useI18n, useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { confirm } from "@/lib/confirm";
import { errorMessage } from "@/lib/errors";
import { resolveImageUrl } from "@/lib/media";
import { radius, space } from "@/theme/tokens";

export default function JobDetail() {
  const { locale } = useI18n();
  const t = useT();
  const itemLabel = useItemLabel();
  const format = useFormat();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { job, isAssigned, isPending, error } = useJob(id);
  const ignore = useIgnoreJob();

  if (isPending) return <LoadingState />;
  if (!job) {
    return (
      <Screen edges={[]}>
        <ErrorState message={error ? errorMessage(error) : t.jobs.gone} onRetry={() => router.back()} />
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
  const weight = describeWeight(job.items, job.estimatedMinKg, job.estimatedMaxKg, t);

  async function onIgnore() {
    const ok = await confirm({
      title: t.jobs.hideTitle,
      message: t.jobs.hideBody,
      confirmLabel: t.jobs.hide,
      cancelLabel: t.common.cancel,
      destructive: true,
    });
    if (ok) ignore.mutate(id, { onSuccess: () => router.back() });
  }

  return (
    <Screen edges={[]} keyboard>
      <View style={styles.title}>
        <Stamp label={job.hasSubmittedOffer ? t.jobs.offerSent : t.jobs.open} tone={job.hasSubmittedOffer ? "accent" : "warning"} />
        <Text variant="h1">{summarizeCategories(job.items, itemLabel, 3)}</Text>
        <Text tone="muted">{job.pickupFormattedAddress}</Text>
      </View>

      {photos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
          {photos.map((uri, index) => (
            <Image key={uri} source={uri} style={styles.photo} contentFit="cover" accessibilityLabel={t.common.photo(index + 1)} />
          ))}
        </ScrollView>
      )}

      <Card style={styles.details}>
        <LedgerRow label={t.jobs.pickupDay} value={format.shortDate(job.pickupDate)} />
        {weight && <LedgerRow label={t.jobs.estimate} value={weight} />}
        {job.items.map((item) => (
          <LedgerRow
            key={item.id}
            label={itemLabel(item)}
            value={formatItemAmount(item, locale === "bn") ?? "-"}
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
          <Text variant="bodyStrong">{t.jobs.offerSent}</Text>
          <Text variant="small" tone="muted">
            {t.jobs.offerSentBody}
          </Text>
        </Card>
      ) : (
        <OfferForm job={job} onSubmitted={() => router.back()} />
      )}

      {ignore.error && <ErrorState message={errorMessage(ignore.error)} />}
      <Button label={t.jobs.notInterested} variant="ghost" icon={EyeOff} loading={ignore.isPending} onPress={() => void onIgnore()} />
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
