import { Pressable, ScrollView, StyleSheet } from "react-native";

import { Text } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

const DAYS_AHEAD = 10;
const DHAKA_DATE = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }); // yyyy-mm-dd

/** Calendar days (yyyy-mm-dd, Dhaka) from today forward. */
function upcomingDays(): string[] {
  const now = Date.now();
  return Array.from({ length: DAYS_AHEAD }, (_, i) => DHAKA_DATE.format(new Date(now + i * 86_400_000)));
}

/** Midday Dhaka time on the chosen day, as the ISO datetime the server expects. */
export function toPickupDate(day: string): string {
  return new Date(`${day}T12:00:00+06:00`).toISOString();
}

export function DatePicker({ value, onChange }: { value: string | null; onChange: (day: string) => void }) {
  const { colors, accent } = useTheme();
  const t = useT();
  const format = useFormat();

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {upcomingDays().map((day, index) => {
        const date = new Date(`${day}T12:00:00+06:00`);
        const selected = day === value;
        const weekday = index === 0 ? t.time.today : index === 1 ? t.time.tomorrow : format.datePart(date, "weekday");
        const dayOfMonth = String(Number(format.datePart(date, "day")));
        const month = format.datePart(date, "month");
        return (
          <Pressable
            key={day}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={`${weekday} ${dayOfMonth} ${month}`}
            onPress={() => onChange(day)}
            style={[
              styles.chip,
              { borderColor: selected ? accent.fill : colors.rule, backgroundColor: selected ? accent.fill : colors.surface },
            ]}
          >
            <Text variant="label" style={{ color: selected ? colors.onAccent : colors.inkMuted }}>
              {weekday}
            </Text>
            <Text variant="figure" style={[styles.day, { color: selected ? colors.onAccent : colors.ink }]}>
              {dayOfMonth}
            </Text>
            <Text variant="small" style={{ color: selected ? colors.onAccent : colors.inkMuted }}>
              {month}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: space.sm, paddingRight: space.lg },
  chip: {
    width: 68,
    paddingVertical: space.md,
    borderWidth: 1.5,
    borderRadius: radius.lg,
    alignItems: "center",
    gap: 2,
  },
  day: { fontSize: 22, lineHeight: 26 },
});
