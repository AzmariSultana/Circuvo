import { router, Stack } from "expo-router";
import { ScanSearch, X } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import type { UploadFile } from "@/api/client";
import type { WasteAnalysisReport } from "@/api/wasteAnalysis";
import { Button, Card, ErrorState, Field, IconButton, Screen, Stamp, Text } from "@/components/ui";
import { PhotoPicker } from "@/features/pickups/request/PhotoPicker";
import { useEstimateScan, useRecentScans, useRunScan } from "@/features/scan/hooks";
import { ScanReport } from "@/features/scan/ScanReport";
import { errorMessage } from "@/lib/errors";
import { formatRelative } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, space } from "@/theme/tokens";

/** Vision AI: photograph an item, answer any follow-ups, get value and recycling advice. */
export default function Scan() {
  const { accent } = useTheme();
  const run = useRunScan();
  const estimate = useEstimateScan();
  const recent = useRecentScans();

  const [photos, setPhotos] = useState<UploadFile[]>([]);
  const [description, setDescription] = useState("");
  const [report, setReport] = useState<WasteAnalysisReport | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const questions = report?.additionalQuestions ?? [];
  // Questions are pending until the estimate step has stored the answers.
  const awaitingAnswers = report !== null && questions.length > 0 && !report.userAnswers;
  const allAnswered = questions.every((q) => answers[q]?.trim());

  function analyse() {
    setError(null);
    run.mutate(
      { files: photos, description: description.trim() || undefined },
      { onSuccess: setReport, onError: (err) => setError(errorMessage(err)) },
    );
  }

  function submitAnswers() {
    if (!report) return;
    setError(null);
    estimate.mutate(
      { reportId: report.id, answers },
      { onSuccess: setReport, onError: (err) => setError(errorMessage(err)) },
    );
  }

  function reset() {
    setReport(null);
    setPhotos([]);
    setDescription("");
    setAnswers({});
    setError(null);
  }

  const footer = !report ? (
    <Button label="Analyse" size="lg" haptic disabled={photos.length === 0} loading={run.isPending} onPress={analyse} />
  ) : awaitingAnswers ? (
    <Button label="Get my estimate" size="lg" disabled={!allAnswered} loading={estimate.isPending} onPress={submitAnswers} />
  ) : (
    <>
      <Button
        label="Request a pickup for this"
        size="lg"
        haptic
        onPress={() => router.replace({ pathname: "/request", params: { analysisId: report.id } })}
      />
      <Button label="Scan something else" variant="ghost" onPress={reset} />
    </>
  );

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Screen keyboard footer={footer}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text variant="label" tone="accent">
              Vision AI
            </Text>
            <Text variant="h1" accessibilityRole="header">
              {report ? (awaitingAnswers ? "A few questions" : "Here's what we found") : "What is it worth?"}
            </Text>
          </View>
          <IconButton icon={X} label="Close" onPress={() => router.back()} />
        </View>

        {error && <ErrorState message={error} />}

        {!report && (
          <>
            <Text tone="muted">
              Photograph an item or a pile. We&apos;ll identify the material, tell you how to prepare it and estimate its scrap
              value.
            </Text>
            <PhotoPicker value={photos} onChange={setPhotos} onError={setError} />
            <Field
              label="Anything we should know? (optional)"
              value={description}
              onChangeText={setDescription}
              placeholder="e.g. old laptop, doesn't power on"
              multiline
              maxLength={500}
            />
            {run.isPending && (
              <Card style={styles.scanning} accessibilityLiveRegion="polite">
                <ActivityIndicator color={accent.fill} />
                <Text variant="small" tone="muted">
                  Analysing your photos — this takes a few seconds.
                </Text>
              </Card>
            )}
            <RecentScans scans={recent.data ?? []} onOpen={setReport} />
          </>
        )}

        {report && awaitingAnswers && (
          <View style={styles.questions}>
            <Text tone="muted">Answer these so we can price it accurately.</Text>
            {questions.map((question) => (
              <Field
                key={question}
                label={question}
                value={answers[question] ?? ""}
                onChangeText={(text) => setAnswers((a) => ({ ...a, [question]: text }))}
              />
            ))}
          </View>
        )}

        {report && !awaitingAnswers && <ScanReport report={report} />}
      </Screen>
    </>
  );
}

function RecentScans({ scans, onOpen }: { scans: WasteAnalysisReport[]; onOpen: (report: WasteAnalysisReport) => void }) {
  const { accent } = useTheme();
  if (scans.length === 0) return null;
  return (
    <View style={styles.recent}>
      <Text variant="h3">Recent scans</Text>
      {scans.map((scan) => (
        <Card key={scan.id} onPress={() => onOpen(scan)} accessibilityLabel={`Open scan: ${scan.objectType ?? "item"}`} style={styles.recentRow}>
          <ScanSearch size={20} color={accent.text} strokeWidth={iconStroke} aria-hidden />
          <View style={styles.recentText}>
            <Text variant="smallStrong" numberOfLines={1}>
              {scan.objectType ?? "Unidentified item"}
            </Text>
            <Text variant="small" tone="faint">
              {formatRelative(scan.createdAt)}
            </Text>
          </View>
          <Stamp label={scan.isRecyclable ? "Recyclable" : "No"} tone={scan.isRecyclable ? "success" : "neutral"} />
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
  headerText: { flex: 1, gap: space.xs },
  scanning: { flexDirection: "row", alignItems: "center", gap: space.md },
  questions: { gap: space.md },
  recent: { gap: space.sm, marginTop: space.md },
  recentRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  recentText: { flex: 1, gap: 2 },
});
