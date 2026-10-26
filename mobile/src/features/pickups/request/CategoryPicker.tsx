import { Check } from "lucide-react-native";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import type { WasteCategory } from "@/api/pickups";
import { Text } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, iconStroke, radius, space } from "@/theme/tokens";

import { WASTE_CATEGORIES } from "../meta";

/** Selected categories mapped to an optional kg estimate (as typed). */
export type CategorySelection = Partial<Record<WasteCategory, string>>;

export function CategoryPicker({ value, onChange }: { value: CategorySelection; onChange: (next: CategorySelection) => void }) {
  const { colors, accent } = useTheme();
  const t = useT();

  function toggle(category: WasteCategory) {
    const next = { ...value };
    if (category in next) delete next[category];
    else next[category] = "";
    onChange(next);
  }

  return (
    <View style={styles.grid}>
      {WASTE_CATEGORIES.map(({ value: category, icon: Icon }) => {
        const { label, hint } = t.categories[category];
        const selected = category in value;
        return (
          <View
            key={category}
            style={[
              styles.tile,
              {
                backgroundColor: selected ? accent.soft : colors.surface,
                borderColor: selected ? accent.fill : colors.rule,
              },
            ]}
          >
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${label}, ${hint}`}
              onPress={() => toggle(category)}
              style={styles.toggle}
            >
              <View style={styles.tileTop}>
                <Icon size={22} color={selected ? accent.text : colors.inkMuted} strokeWidth={iconStroke} aria-hidden />
                <View
                  style={[
                    styles.check,
                    { borderColor: selected ? accent.fill : colors.ruleStrong, backgroundColor: selected ? accent.fill : "transparent" },
                  ]}
                >
                  {selected && <Check size={12} color={colors.onAccent} strokeWidth={3} aria-hidden />}
                </View>
              </View>
              <Text variant="bodyStrong">{label}</Text>
              <Text variant="small" tone="muted" numberOfLines={1}>
                {hint}
              </Text>
            </Pressable>
            {selected && (
              <View style={[styles.qty, { borderTopColor: colors.rule }]}>
                <TextInput
                  value={value[category]}
                  onChangeText={(text) => onChange({ ...value, [category]: text.replace(/[^0-9.]/g, "") })}
                  keyboardType="decimal-pad"
                  placeholder="0"
                  placeholderTextColor={colors.inkFaint}
                  accessibilityLabel={t.request.estimatedKg(label)}
                  style={[styles.qtyInput, { color: colors.ink }]}
                />
                <Text variant="data" tone="muted">
                  {t.common.kgUnit}
                </Text>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  tile: { flexBasis: "48%", flexGrow: 1, borderWidth: 1.5, borderRadius: radius.lg, overflow: "hidden" },
  toggle: { padding: space.md, gap: 2, minHeight: 96 },
  tileTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: space.sm },
  check: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  qty: {
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: 1,
    borderStyle: "dashed",
    paddingHorizontal: space.md,
    minHeight: 44,
  },
  // minWidth 0 lets the input shrink on web, where inputs have an intrinsic width.
  qtyInput: { flex: 1, minWidth: 0, fontFamily: fonts.monoBold, fontSize: 16, paddingVertical: space.sm },
});
