import { router } from "expo-router";
import { MessageCircle } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

import { Button } from "@/components/ui";
import { useT } from "@/i18n/I18nProvider";
import { useTheme } from "@/theme/ThemeProvider";

import { useUnreadSenders } from "./hooks";

/** Opens the conversation with the other party on a pickup; dots when they've written. */
export function ChatButton({ userId, name }: { userId: string; name?: string | null }) {
  const { accent, colors } = useTheme();
  const t = useT();
  const { data: unreadSenders } = useUnreadSenders();
  const unread = unreadSenders?.includes(userId) ?? false;

  return (
    <View>
      <Button
        label={unread ? t.common.newMessage : t.common.message}
        variant="secondary"
        icon={MessageCircle}
        onPress={() => router.push({ pathname: "/chat/[userId]", params: { userId, name: name ?? undefined } })}
      />
      {unread && <View style={[styles.dot, { backgroundColor: accent.fill, borderColor: colors.surface }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { position: "absolute", top: -3, right: -3, width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
});
