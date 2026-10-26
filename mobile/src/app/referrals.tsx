import { useQuery } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import { Check, Copy, Gift, Share2 } from "lucide-react-native";
import { useState } from "react";
import { Share, StyleSheet, View } from "react-native";

import { getReferralDashboard } from "@/api/referrals";
import { Button, Card, EmptyState, ErrorState, LedgerRow, LoadingState, Rule, Screen, Stamp, Text } from "@/components/ui";
import { queryKeys } from "@/features/queryKeys";
import { env } from "@/lib/env";
import { errorMessage } from "@/lib/errors";
import { formatDate, formatPoints } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

/** Successful-referral milestones — mirrors web/app/(user)/referrals/page.tsx. */
const MILESTONES = [
  { count: 10, reward: "100 green points" },
  { count: 20, reward: "300 green points" },
  { count: 30, reward: "Eco tote bag" },
  { count: 50, reward: "Tree sapling" },
];

export default function Referrals() {
  const { colors, accent } = useTheme();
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
  const message = `Join me on Circuvo — sell your recyclables from home. Use my code ${data.referralCode} to get 50 green points: ${link}`;

  async function copyCode() {
    await Clipboard.setStringAsync(data!.referralCode);
    setCopied(true);
  }

  return (
    <Screen edges={[]} refreshing={isRefetching} onRefresh={() => void refetch()}>
      <Card tone="accent" style={styles.hero}>
        <Gift size={28} color={accent.text} strokeWidth={1.75} aria-hidden />
        <Text variant="h2">Invite neighbours, earn points</Text>
        <Text variant="small" tone="muted">
          Friends get 50 green points when they join. You earn when their first pickup of 5 kg or more is completed.
        </Text>
        <View style={[styles.code, { borderColor: accent.fill, backgroundColor: colors.surface }]}>
          <Text variant="figure" selectable style={styles.codeText}>
            {data.referralCode}
          </Text>
        </View>
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button label={copied ? "Copied" : "Copy"} variant="secondary" icon={copied ? Check : Copy} onPress={() => void copyCode()} />
          </View>
          <View style={styles.action}>
            <Button label="Share" icon={Share2} onPress={() => void Share.share({ message, url: link })} />
          </View>
        </View>
      </Card>

      <Card style={styles.stats}>
        <LedgerRow label="Friends invited" value={String(data.friendsInvited)} />
        <LedgerRow label="Successful referrals" value={String(data.successfulReferrals)} />
        <LedgerRow label="Points earned" value={formatPoints(data.referralPointsEarned)} />
      </Card>

      <Text variant="h2">Milestones</Text>
      <Card padded={false}>
        {MILESTONES.map((milestone, index) => {
          const claimed = data.milestonesClaimed.includes(milestone.count);
          const reached = data.successfulReferrals >= milestone.count;
          const progress = Math.min(1, data.successfulReferrals / milestone.count);
          return (
            <View key={milestone.count}>
              {index > 0 && <Rule spacing={0} />}
              <View style={styles.milestone}>
                <View style={styles.milestoneText}>
                  <Text variant="bodyStrong">{milestone.reward}</Text>
                  <Text variant="small" tone="muted">
                    {milestone.count} successful referrals
                  </Text>
                  {!reached && (
                    <View style={[styles.track, { backgroundColor: colors.surfaceSunken }]}>
                      <View style={[styles.fill, { width: `${progress * 100}%`, backgroundColor: accent.fill }]} />
                    </View>
                  )}
                </View>
                {claimed ? (
                  <Stamp label="Claimed" tone="success" />
                ) : reached ? (
                  <Stamp label="Reached" tone="accent" />
                ) : (
                  <Text variant="data" tone="muted">
                    {milestone.count - data.successfulReferrals} to go
                  </Text>
                )}
              </View>
            </View>
          );
        })}
      </Card>

      <Text variant="h2">Your invites</Text>
      {data.history.length === 0 ? (
        <EmptyState icon={Gift} title="No one yet" body="Share your code — friends who join show up here." />
      ) : (
        <Card padded={false}>
          {data.history.map((friend, index) => (
            <View key={friend.id}>
              {index > 0 && <Rule spacing={0} />}
              <View style={styles.friend}>
                <View style={styles.milestoneText}>
                  <Text variant="smallStrong">{friend.friendName}</Text>
                  <Text variant="small" tone="faint">
                    Joined {formatDate(friend.registrationDate)} · {friend.firstPickupStatus}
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
