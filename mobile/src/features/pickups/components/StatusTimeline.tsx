import { Check } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import type { PickupStatus } from "@/api/pickups";
import { Text } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { space } from "@/theme/tokens";

import { PROGRESS_STEPS } from "../meta";

/** Vertical progress rail. Cancelled pickups don't render it. */
export function StatusTimeline({ status }: { status: PickupStatus }) {
  const { colors, accent } = useTheme();
  const t = useT();
  const current = PROGRESS_STEPS.findIndex((step) => step === status);

  return (
    <View accessibilityRole="list">
      {PROGRESS_STEPS.map((step, index) => {
        // Reached stages are ticked; the next one is highlighted as what's coming.
        const done = index <= current;
        const active = index === current + 1;
        const last = index === PROGRESS_STEPS.length - 1;
        const dotColor = done || active ? accent.fill : colors.ruleStrong;

        return (
          <View
            key={step}
            style={styles.step}
            accessible
            accessibilityLabel={`${t.progress[step]}${done ? `, ${t.progress.done}` : active ? `, ${t.progress.next}` : ""}`}
          >
            <View style={styles.rail}>
              <View
                style={[
                  styles.dot,
                  { borderColor: dotColor, backgroundColor: done ? accent.fill : active ? accent.soft : colors.surface },
                ]}
              >
                {done && <Check size={11} color={colors.onAccent} strokeWidth={3} aria-hidden />}
              </View>
              {!last && <View style={[styles.line, { backgroundColor: done ? accent.fill : colors.rule }]} />}
            </View>
            <Text
              variant={active ? "bodyStrong" : "small"}
              tone={done || active ? "ink" : "faint"}
              style={styles.label}
            >
              {t.progress[step]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: "row", gap: space.md, minHeight: 36 },
  rail: { alignItems: "center", width: 20 },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  line: { width: 2, flex: 1, marginVertical: 2 },
  label: { paddingTop: 0, flex: 1 },
});
