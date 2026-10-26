import { Pressable, ScrollView, StyleSheet } from "react-native";

import { Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { radius, space } from "@/theme/tokens";

const DAYS_AHEAD = 10;
const DHAKA_DATE = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }); // yyyy-mm-dd
const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "Asia/Dhaka" });
const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "Asia/Dhaka" });
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "Asia/Dhaka" });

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

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {upcomingDays().map((day, index) => {
        const date = new Date(`${day}T12:00:00+06:00`);
        const selected = day === value;
        const weekday = index === 0 ? "Today" : index === 1 ? "Tmrw" : WEEKDAY.format(date);
        return (
          <Pressable
            key={day}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={`${weekday} ${DAY.format(date)} ${MONTH.format(date)}`}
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
              {DAY.format(date)}
            </Text>
            <Text variant="small" style={{ color: selected ? colors.onAccent : colors.inkMuted }}>
              {MONTH.format(date)}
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
