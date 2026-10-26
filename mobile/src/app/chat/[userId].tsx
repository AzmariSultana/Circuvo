import { Stack, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { MessagesSquare, SendHorizontal } from "lucide-react-native";
import { useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ChatMessage } from "@/api/messages";
import { BackButton } from "@/components/BackButton";
import { EmptyState, ErrorState, LoadingState, Text } from "@/components/ui";
import { useAuth } from "@/features/auth/AuthProvider";
import { useChat } from "@/features/chat/hooks";
import { useT } from "@/i18n/I18nProvider";
import { useFormat } from "@/i18n/useFormat";
import { errorMessage } from "@/lib/errors";
import { useKeyboardVisible } from "@/lib/useKeyboardVisible";
import { RoleAccentProvider, useTheme } from "@/theme/ThemeProvider";
import { fonts, hitTarget, radius, space } from "@/theme/tokens";
import { useLocalizedFont } from "@/theme/useLocalizedFont";

const MAX_LENGTH = 1000;

function Conversation() {
  const t = useT();
  const font = useLocalizedFont();
  const { userId, name } = useLocalSearchParams<{ userId: string; name?: string }>();
  const { user } = useAuth();
  const { colors, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const keyboardUp = useKeyboardVisible();
  const { messages, isPending, error, send } = useChat(userId);
  const [draft, setDraft] = useState("");

  const trimmed = draft.trim();

  function submit() {
    if (!trimmed || send.isPending) return;
    send.mutate(trimmed, { onSuccess: () => setDraft("") });
  }

  // Inverted list keeps the newest message pinned above the composer.
  const ordered = [...messages].reverse();

  return (
    // Android draws edge to edge, so the window no longer resizes for the keyboard: pad on both platforms.
    <KeyboardAvoidingView
      style={[styles.fill, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === "web" ? undefined : "padding"}
      keyboardVerticalOffset={headerHeight}
    >
      <Stack.Screen
        options={{
          headerShown: true,
          title: name ?? t.chat.title,
          headerShadowVisible: false,
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.ink,
          headerTitleStyle: { fontFamily: fonts.headingSemi },
          headerLeft: () => <BackButton fallback="/" />,
        }}
      />
      {isPending ? (
        <LoadingState />
      ) : error ? (
        <View style={styles.padded}>
          <ErrorState message={errorMessage(error)} />
        </View>
      ) : (
        <FlatList
          data={ordered}
          inverted={ordered.length > 0}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <Bubble message={item} mine={item.senderId === user?.id} />}
          ListEmptyComponent={
            <EmptyState icon={MessagesSquare} title={t.chat.emptyTitle} body={t.chat.emptyBody} />
          }
        />
      )}

      {send.error && (
        <View style={styles.padded}>
          <ErrorState message={errorMessage(send.error)} />
        </View>
      )}

      <View
        style={[
          styles.composer,
          {
            borderTopColor: colors.rule,
            backgroundColor: colors.surface,
            paddingBottom: keyboardUp ? space.sm : Math.max(insets.bottom, space.sm),
          },
        ]}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={t.chat.placeholder}
          placeholderTextColor={colors.inkFaint}
          accessibilityLabel={t.chat.placeholder}
          multiline
          maxLength={MAX_LENGTH}
          style={[styles.input, { color: colors.ink, backgroundColor: colors.bg, borderColor: colors.rule, fontFamily: font(fonts.body) }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.chat.send}
          accessibilityState={{ disabled: !trimmed, busy: send.isPending }}
          disabled={!trimmed || send.isPending}
          onPress={submit}
          style={[styles.send, { backgroundColor: trimmed ? accent.fill : colors.surfaceSunken }]}
        >
          <SendHorizontal size={20} color={trimmed ? colors.onAccent : colors.inkFaint} strokeWidth={2} aria-hidden />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function Bubble({ message, mine }: { message: ChatMessage; mine: boolean }) {
  const { colors, accent } = useTheme();
  const format = useFormat();
  return (
    <View style={[styles.bubbleRow, mine && styles.bubbleRowMine]}>
      <View
        style={[
          styles.bubble,
          mine
            ? { backgroundColor: accent.fill, borderBottomRightRadius: radius.sm }
            : { backgroundColor: colors.surface, borderColor: colors.rule, borderWidth: 1, borderBottomLeftRadius: radius.sm },
        ]}
      >
        <Text variant="body" style={mine ? { color: colors.onAccent } : undefined}>
          {message.content}
        </Text>
        <Text variant="small" style={[styles.time, { color: mine ? colors.onAccent : colors.inkFaint }]}>
          {format.time(message.createdAt)}
        </Text>
      </View>
    </View>
  );
}

export default function ChatScreen() {
  const { user } = useAuth();
  return (
    <RoleAccentProvider role={user?.role === "COLLECTOR" ? "collector" : "user"}>
      <Conversation />
    </RoleAccentProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  padded: { padding: space.lg },
  list: { padding: space.lg, gap: space.sm, flexGrow: 1 },
  bubbleRow: { flexDirection: "row", justifyContent: "flex-start" },
  bubbleRowMine: { justifyContent: "flex-end" },
  bubble: { maxWidth: "80%", paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.lg, gap: 2 },
  time: { fontSize: 11, lineHeight: 14, opacity: 0.8, alignSelf: "flex-end" },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth * 2,
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: hitTarget,
    maxHeight: 120,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
    fontFamily: fonts.body,
    fontSize: 16,
  },
  send: { width: hitTarget, height: hitTarget, borderRadius: hitTarget / 2, alignItems: "center", justifyContent: "center" },
});
