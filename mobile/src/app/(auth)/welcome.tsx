import { Image } from "expo-image";
import { router } from "expo-router";
import { Camera, HandCoins, Languages, Sprout } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { Button, Screen, Text } from "@/components/ui";
import { useI18n } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";
import { hitTarget, iconStroke, radius, space } from "@/theme/tokens";

const STEP_ICONS = [Camera, HandCoins, Sprout];

export default function Welcome() {
  const { colors, accent } = useTheme();
  const { t, locale, setLocale } = useI18n();

  return (
    <Screen
      footer={
        <>
          <Button label={t.welcome.createAccount} size="lg" onPress={() => router.push("/signup")} />
          <Button label={t.welcome.haveAccount} variant="ghost" onPress={() => router.push("/login")} />
        </>
      }
    >
      <View style={styles.topRow}>
        <Image
          source={require("@/assets/images/logo.png")}
          style={styles.logo}
          contentFit="contain"
          accessibilityLabel={t.common.appName}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t.language.title}: ${t.language.switchTo}`}
          onPress={() => setLocale(locale === "en" ? "bn" : "en")}
          style={({ pressed }) => [styles.language, { borderColor: colors.rule, backgroundColor: pressed ? colors.surfaceSunken : colors.surface }]}
        >
          <Languages size={16} color={accent.text} strokeWidth={iconStroke} aria-hidden />
          <Text variant="smallStrong" tone="accent">
            {t.language.switchTo}
          </Text>
        </Pressable>
      </View>

      <View style={styles.hero}>
        <Text variant="label" tone="accent">
          {t.common.appName}
        </Text>
        <Text variant="display">{t.welcome.headline}</Text>
        <Text tone="muted">{t.welcome.tagline}</Text>
      </View>

      <View style={[styles.steps, { borderColor: colors.rule }]}>
        {t.welcome.steps.map(({ title, body }, index) => {
          const Icon = STEP_ICONS[index];
          return (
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
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", paddingTop: space.xl },
  logo: { width: 104, height: 60 },
  language: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    minHeight: hitTarget - 8,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderRadius: radius.pill,
  },
  hero: { gap: space.md, paddingTop: space.md },
  steps: { borderTopWidth: 1, borderBottomWidth: 1, marginTop: space.md },
  step: { flexDirection: "row", alignItems: "center", gap: space.lg, paddingVertical: space.lg },
  stepNumber: { width: 22 },
  stepText: { flex: 1, gap: 2 },
  stepIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
});
