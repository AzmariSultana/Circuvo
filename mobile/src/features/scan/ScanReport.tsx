import { Leaf, Lightbulb } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import type { WasteAnalysisReport } from "@/api/wasteAnalysis";
import { Card, LedgerRow, Stamp, Text } from "@/components/ui";
import { CATEGORY_BY_VALUE } from "@/features/pickups/meta";
import { formatBdt } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, space } from "@/theme/tokens";

function valueRange(report: WasteAnalysisReport): string | null {
  const { estimatedValueMin: min, estimatedValueMax: max } = report;
  if (min == null && max == null) return null;
  if (min != null && max != null && min !== max) return `${formatBdt(min)} – ${formatBdt(max)}`;
  return formatBdt((min ?? max)!);
}

/** The analysis result laid out as a grading slip: verdict, value, then advice. */
export function ScanReport({ report }: { report: WasteAnalysisReport }) {
  const { accent, colors } = useTheme();
  const category = report.suggestedCategory ? CATEGORY_BY_VALUE[report.suggestedCategory] : null;
  const value = valueRange(report);

  return (
    <View style={styles.wrap}>
      <Card style={styles.card}>
        <View style={styles.verdict}>
          <Stamp label={report.isRecyclable ? "Recyclable" : "Not recyclable"} tone={report.isRecyclable ? "success" : "danger"} />
          <Text variant="data" tone="faint">
            {Math.round(report.confidence * 100)}% confidence
          </Text>
        </View>
        <Text variant="h2">{report.objectType ?? category?.label ?? "Unidentified item"}</Text>
        {report.aiSummary && (
          <Text variant="small" tone="muted">
            {report.aiSummary}
          </Text>
        )}
        <View>
          {category && <LedgerRow label="Category" value={category.label} mono={false} />}
          {report.visualCondition && <LedgerRow label="Condition" value={report.visualCondition} mono={false} />}
          {report.recyclabilityLevel && <LedgerRow label="Recyclability" value={report.recyclabilityLevel} mono={false} />}
        </View>
      </Card>

      {value && (
        <Card tone="accent" style={styles.card}>
          <Text variant="label" tone="accent">
            Estimated scrap value
          </Text>
          <Text variant="figure">{value}</Text>
          {report.estimatedValueBasis && (
            <Text variant="small" tone="muted">
              {report.estimatedValueBasis}
            </Text>
          )}
        </Card>
      )}

      {report.preparationTip && (
        <Card style={styles.tip}>
          <Lightbulb size={20} color={accent.text} strokeWidth={iconStroke} aria-hidden />
          <View style={styles.tipText}>
            <Text variant="smallStrong">Before pickup</Text>
            <Text variant="small" tone="muted">
              {report.preparationTip}
            </Text>
          </View>
        </Card>
      )}

      {(report.environmentalImpactStatement || report.estimatedCo2BenefitKg != null) && (
        <Card style={styles.tip}>
          <Leaf size={20} color={colors.success} strokeWidth={iconStroke} aria-hidden />
          <View style={styles.tipText}>
            <Text variant="smallStrong">Impact</Text>
            {report.environmentalImpactStatement && (
              <Text variant="small" tone="muted">
                {report.environmentalImpactStatement}
              </Text>
            )}
            {report.estimatedLandfillDiversionKg != null && (
              <LedgerRow label="Kept from landfill" value={`${report.estimatedLandfillDiversionKg} kg`} />
            )}
            {report.estimatedCo2BenefitKg != null && <LedgerRow label="CO₂ avoided" value={`${report.estimatedCo2BenefitKg} kg`} />}
          </View>
        </Card>
      )}

      {report.needsAdminReview && (
        <Text variant="small" tone="faint">
          Our team will double-check this result.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  card: { gap: space.sm },
  verdict: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tip: { flexDirection: "row", gap: space.md },
  tipText: { flex: 1, gap: space.xs },
});
