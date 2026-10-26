import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import { Button, Screen, Text } from "@/components/ui";
import { space } from "@/theme/tokens";

export default function Welcome() {
  return (
    <Screen
      footer={
        <>
          <Button label="Create an account" size="lg" />
          <Button label="I already have an account" variant="ghost" />
        </>
      }
    >
      <View style={styles.hero}>
        <Image source={require("@/assets/images/logo.png")} style={styles.logo} contentFit="contain" accessibilityLabel="Circuvo" />
        <Text variant="label" tone="accent">
          Circuvo
        </Text>
        <Text variant="display">Your scrap has a price.</Text>
        <Text tone="muted">
          Photograph what you have, get offers from verified collectors nearby, and earn green points for every kilo you
          recycle.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.md, paddingTop: space.xxl },
  logo: { width: 112, height: 64, marginBottom: space.lg },
});
