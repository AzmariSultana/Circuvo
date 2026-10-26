import { Star } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { useTheme } from "@/theme/ThemeProvider";
import { hitTarget } from "@/theme/tokens";

export function RatingInput({ value, onChange }: { value: number; onChange: (score: number) => void }) {
  const { colors, accent } = useTheme();
  return (
    <View style={styles.row} accessibilityRole="adjustable" accessibilityLabel={`Rating, ${value} of 5`}>
      {[1, 2, 3, 4, 5].map((score) => {
        const filled = score <= value;
        return (
          <Pressable
            key={score}
            accessibilityRole="button"
            accessibilityLabel={`${score} star${score > 1 ? "s" : ""}`}
            accessibilityState={{ selected: filled }}
            onPress={() => onChange(score)}
            style={styles.star}
          >
            <Star
              size={30}
              color={filled ? accent.fill : colors.ruleStrong}
              fill={filled ? accent.fill : "transparent"}
              strokeWidth={1.75}
              aria-hidden
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  star: { width: hitTarget, height: hitTarget, alignItems: "center", justifyContent: "center" },
});
