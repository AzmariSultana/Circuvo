import { useQuery } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { Check, Copy, Gift, Share2 } from "lucide-react-native";
import { useState } from "react";
import { Share, StyleSheet, View } from "react-native";

import { getReferralDashboard } from "@/api/referrals";
import { Button, Card, EmptyState, ErrorState, LedgerRow, LoadingState, Rule, Screen, Stamp, Text } from "@/components/ui";
import { queryKeys } from "@/features/queryKeys";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { env } from "@/lib/env";
import { errorMessage } from "@/lib/errors";
import { formatPoints } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

/** Successful-referral milestones — mirrors web/app/(user)/referrals/page.tsx; rewards are `t.referrals.milestoneRewards`. */
const MILESTONES = [10, 20, 30, 50];

export default function Referrals() {
  const { colors, accent } = useTheme();
  const t = useT();
  const format = useFormat();
  const { data, isPending, error, refetch, isRefetching } = useQuery({
    queryKey: queryKeys.referrals,
    queryFn: getReferralDashboard,
  });
  const [copied, setCopied] = useState(false);

  if (isPending) return <LoadingState />;
  if (error || !data) {
    return (
      <Screen edges={[]}>
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      </Screen>
    );
  }

  const link = `${env.appOrigin}/signup?ref=${encodeURIComponent(data.referralCode)}`;
  const message = t.referrals.shareMessage(data.referralCode, link);

  async function copyCode() {
    await Clipboard.setStringAsync(data!.referralCode);
    setCopied(true);
  }

  return (
    <Screen edges={[]} refreshing={isRefetching} onRefresh={() => void refetch()}>
      <Card tone="accent" style={styles.hero}>
        <Gift size={28} color={accent.text} strokeWidth={1.75} aria-hidden />
        <Text variant="h2">{t.referrals.heroTitle}</Text>
        <Text variant="small" tone="muted">
          {t.referrals.heroBody}
        </Text>
        <View style={[styles.code, { borderColor: accent.fill, backgroundColor: colors.surface }]}>
          <Text variant="figure" selectable style={styles.codeText}>
            {data.referralCode}
          </Text>
        </View>
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button label={copied ? t.referrals.copied : t.referrals.copy} variant="secondary" icon={copied ? Check : Copy} onPress={() => void copyCode()} />
          </View>
          <View style={styles.action}>
            <Button label={t.referrals.share} icon={Share2} onPress={() => void Share.share({ message, url: link })} />
          </View>
        </View>
      </Card>

      <Card style={styles.stats}>
        <LedgerRow label={t.referrals.invited} value={String(data.friendsInvited)} />
        <LedgerRow label={t.referrals.successful} value={String(data.successfulReferrals)} />
        <LedgerRow label={t.referrals.earned} value={formatPoints(data.referralPointsEarned)} />
      </Card>

      <Text variant="h2">{t.referrals.milestones}</Text>
      <Card padded={false}>
        {MILESTONES.map((count, index) => {
          const claimed = data.milestonesClaimed.includes(count);
          const reached = data.successfulReferrals >= count;
          const progress = Math.min(1, data.successfulReferrals / count);
          return (
            <View key={count}>
              {index > 0 && <Rule spacing={0} />}
              <View style={styles.milestone}>
                <View style={styles.milestoneText}>
                  <Text variant="bodyStrong">{t.referrals.milestoneRewards[index]}</Text>
                  <Text variant="small" tone="muted">
                    {t.referrals.milestoneTarget(count)}
                  </Text>
                  {!reached && (
                    <View style={[styles.track, { backgroundColor: colors.surfaceSunken }]}>
                      <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: accent.fill }]} />
                    </View>
                  )}
                </View>
                {claimed ? (
                  <Stamp label={t.referrals.claimed} tone="success" />
                ) : reached ? (
                  <Stamp label={t.referrals.reached} tone="accent" />
                ) : (
                  <Text variant="data" tone="muted">
                    {t.referrals.toGo(count - data.successfulReferrals)}
                  </Text>
                )}
              </View>
            </View>
          );
        })}
      </Card>

      <Text variant="h2">{t.referrals.yourInvites}</Text>
      {data.history.length === 0 ? (
        <EmptyState icon={Gift} title={t.referrals.emptyTitle} body={t.referrals.emptyBody} />
      ) : (
        <Card padded={false}>
          {data.history.map((friend, index) => (
            <View key={friend.id}>
              {index > 0 && <Rule spacing={0} />}
              <View style={styles.friend}>
                <View style={styles.milestoneText}>
                  <Text variant="smallStrong">{friend.friendName}</Text>
                  <Text variant="small" tone="faint">
                    {t.referrals.joined(format.date(friend.registrationDate), friend.firstPickupStatus)}
                  </Text>
                </View>
                <Text variant="data" tone="accent">
                  {friend.greenPointsEarned}
                </Text>
              </View>
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.md },
  code: { borderWidth: 1.5, borderStyle: "dashed", borderRadius: radius.md, paddingVertical: space.md, alignItems: "center" },
  codeText: { letterSpacing: 4 },
  actions: { flexDirection: "row", gap: space.md },
  action: { flex: 1 },
  stats: { gap: space.xs },
  milestone: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg },
  milestoneText: { flex: 1, gap: 2 },
  track: { height: 6, borderRadius: radius.pill, overflow: "hidden", marginTop: space.xs },
  fill: { height: "100%" },
  friend: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg },
});
