import { Check, ChevronDown, ChevronUp } from "lucide-react-native";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import type { WasteCategory } from "@/api/pickups";

import { Text } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { fonts, iconStroke, radius, space } from "@/theme/tokens";

import { WASTE_CATEGORIES } from "../meta";
import { useSellTiles, type SellTile } from "@/features/catalog/hooks";

/** Selected material keys ("PAPER", "PAPER_CARTON") mapped to an optional kg estimate (as typed). */
export type CategorySelection = Partial<Record<string, string>>;

export function CategoryPicker({ value, onChange }: { value: CategorySelection; onChange: (next: CategorySelection) => void }) {
  const { colors, accent } = useTheme();
  const t = useT();
  const tiles = useSellTiles();
  const [open, setOpen] = useState<WasteCategory | null>(null);

  function toggle(category: string) {
    const next = { ...value };
    if (category in next) delete next[category];
    else next[category] = "";
    onChange(next);
  }

  function renderTile(tile: SellTile, wide = false) {
    const { key: category, category: family, label, hint, price } = tile;
    const Icon = iconFor(family);
    const selected = category in value;
    return (
      <View
        key={category}
        style={[
          styles.tile,
          wide && styles.wide,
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
          {price && (
            <Text variant="data" tone="muted">
              ৳{price.min}–{price.max}/{t.common.kgUnit}
            </Text>
          )}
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
  }

  // One tile per family (same as web); Metal, Paper and Plastic open a "which kind?" list.
  const groups = tiles.reduce<{ family: WasteCategory; tiles: SellTile[] }[]>((acc, tile) => {
    const g = acc.find((x) => x.family === tile.category);
    if (g) g.tiles.push(tile);
    else acc.push({ family: tile.category, tiles: [tile] });
    return acc;
  }, []);
  const openGroup = groups.find((g) => g.family === open && g.tiles.length > 1);

  return (
    <View style={styles.grid}>
      {groups.map(({ family, tiles: kinds }) => {
        if (kinds.length === 1) return renderTile(kinds[0]);
        const Icon = iconFor(family);
        const selected = kinds.some((k) => k.key in value);
        const isOpen = open === family;
        const min = Math.min(...kinds.map((k) => k.price?.min ?? Infinity));
        const max = Math.max(...kinds.map((k) => k.price?.max ?? 0));
        return (
          <View
            key={family}
            style={[
              styles.tile,
              {
                backgroundColor: selected || isOpen ? accent.soft : colors.surface,
                borderColor: selected || isOpen ? accent.fill : colors.rule,
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              accessibilityLabel={`${t.request.groups[family]}, ${t.request.kinds(kinds.length)}`}
              onPress={() => setOpen(isOpen ? null : family)}
              style={styles.toggle}
            >
              <View style={styles.tileTop}>
                <Icon size={22} color={selected ? accent.text : colors.inkMuted} strokeWidth={iconStroke} aria-hidden />
                {isOpen ? <ChevronUp size={18} color={accent.text} aria-hidden /> : <ChevronDown size={18} color={colors.inkMuted} aria-hidden />}
              </View>
              <Text variant="bodyStrong">{t.request.groups[family]}</Text>
              <Text variant="small" tone="muted" numberOfLines={1}>
                {t.request.kinds(kinds.length)}
              </Text>
              {Number.isFinite(min) && max > 0 && (
                <Text variant="data" tone="muted">
                  ৳{min}–{max}/{t.common.kgUnit}
                </Text>
              )}
            </Pressable>
          </View>
        );
      })}
      {openGroup && (
        <View style={styles.kinds}>
          <Text variant="bodyStrong">{t.request.whichKind(t.request.groups[openGroup.family])}</Text>
          <Text variant="small" tone="muted">
            {t.request.whichKindHint}
          </Text>
          <View style={styles.grid}>{openGroup.tiles.map((k) => renderTile(k, true))}</View>
        </View>
      )}
    </View>
  );
}

function iconFor(family: string) {
  return WASTE_CATEGORIES.find((c) => c.value === family)?.icon ?? WASTE_CATEGORIES[WASTE_CATEGORIES.length - 1].icon;
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  tile: { flexBasis: "48%", flexGrow: 1, borderWidth: 1.5, borderRadius: radius.lg, overflow: "hidden" },
  wide: { flexBasis: "100%" },
  kinds: { flexBasis: "100%", gap: space.xs, marginTop: space.xs },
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
