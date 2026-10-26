import { Image } from "expo-image";
import { router } from "expo-router";
import { Camera, HandCoins, Sprout, type LucideIcon } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { Button, Screen, Text } from "@/components/ui";
import { useTheme } from "@/theme/ThemeProvider";
import { iconStroke, radius, space } from "@/theme/tokens";

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: Camera, title: "Snap it", body: "Photograph your plastic, paper, metal or e-waste." },
  { icon: HandCoins, title: "Take the best offer", body: "Verified collectors bid per kilo. You choose." },
  { icon: Sprout, title: "Earn green points", body: "Every weighed kilo adds to your membership tier." },
];

export default function Welcome() {
  const { colors, accent } = useTheme();

  return (
    <Screen
      footer={
        <>
          <Button label="Create an account" size="lg" onPress={() => router.push("/signup")} />
          <Button label="I already have an account" variant="ghost" onPress={() => router.push("/login")} />
        </>
      }
    >
      <View style={styles.hero}>
        <Image
          source={require("@/assets/images/logo.png")}
          style={styles.logo}
          contentFit="contain"
          accessibilityLabel="Circuvo"
        />
        <Text variant="label" tone="accent">
          Circuvo
        </Text>
        <Text variant="display">Your scrap has a price.</Text>
        <Text tone="muted">Doorstep recycling pickups across Dhaka, paid by weight.</Text>
      </View>

      <View style={[styles.steps, { borderColor: colors.rule }]}>
        {STEPS.map(({ icon: Icon, title, body }, index) => (
          <View key={title} style={[styles.step, index > 0 && { borderTopColor: colors.rule, borderTopWidth: 1 }]}>
            <Text variant="data" tone="faint" style={styles.stepNumber}>
              {String(index + 1).padStart(2, "0")}
            </Text>
            <View style={styles.stepText}>
              <Text variant="bodyStrong">{title}</Text>
              <Text variant="small" tone="muted">
                {body}
              </Text>
            </View>
            <View style={[styles.stepIcon, { backgroundColor: accent.soft }]}>
              <Icon size={20} color={accent.text} strokeWidth={iconStroke} aria-hidden />
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.md, paddingTop: space.xl },
  logo: { width: 104, height: 60, marginBottom: space.md },
  steps: { borderTopWidth: 1, borderBottomWidth: 1, marginTop: space.md },
  step: { flexDirection: "row", alignItems: "center", gap: space.lg, paddingVertical: space.lg },
  stepNumber: { width: 22 },
  stepText: { flex: 1, gap: 2 },
  stepIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
});
