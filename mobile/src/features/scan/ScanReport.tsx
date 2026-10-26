import { Leaf, Lightbulb } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import type { WasteAnalysisReport } from "@/api/wasteAnalysis";
import { Card, LedgerRow, Stamp, Text } from "@/components/ui";
import { categoryLabel } from "@/features/pickups/meta";
import { useT } from "@/i18n/I18nProvider";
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
  const t = useT();
  const category = report.suggestedCategory ? categoryLabel(report.suggestedCategory, t) : null;
  const value = valueRange(report);

  return (
    <View style={styles.wrap}>
      <Card style={styles.card}>
        <View style={styles.verdict}>
          <Stamp label={report.isRecyclable ? t.scan.recyclable : t.scan.notRecyclable} tone={report.isRecyclable ? "success" : "danger"} />
          <Text variant="data" tone="faint">
            {t.scan.confidence(Math.round(report.confidence * 100))}
          </Text>
        </View>
        <Text variant="h2">{report.objectType ?? category ?? t.scan.unidentified}</Text>
        {report.aiSummary && (
          <Text variant="small" tone="muted">
            {report.aiSummary}
          </Text>
        )}
        <View>
          {category && <LedgerRow label={t.scan.category} value={category} mono={false} />}
          {report.visualCondition && <LedgerRow label={t.scan.condition} value={report.visualCondition} mono={false} />}
          {report.recyclabilityLevel && <LedgerRow label={t.scan.recyclability} value={report.recyclabilityLevel} mono={false} />}
        </View>
      </Card>

      {value && (
        <Card tone="accent" style={styles.card}>
          <Text variant="label" tone="accent">
            {t.scan.value}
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
            <Text variant="smallStrong">{t.scan.beforePickup}</Text>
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
            <Text variant="smallStrong">{t.scan.impact}</Text>
            {report.environmentalImpactStatement && (
              <Text variant="small" tone="muted">
                {report.environmentalImpactStatement}
              </Text>
            )}
            {report.estimatedLandfillDiversionKg != null && (
              <LedgerRow label={t.scan.landfill} value={t.common.kg(String(report.estimatedLandfillDiversionKg))} />
            )}
            {report.estimatedCo2BenefitKg != null && <LedgerRow label={t.scan.co2} value={t.common.kg(String(report.estimatedCo2BenefitKg))} />}
          </View>
        </Card>
      )}

      {report.needsAdminReview && (
        <Text variant="small" tone="faint">
          {t.scan.review}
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
