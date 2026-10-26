import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { getChatHistory, getUnreadSenders, markChatRead, type ChatMessage } from "@/api/messages";
import { queryKeys } from "@/features/queryKeys";
import { getSocket, SocketEvent } from "@/lib/socket";

type SendAck = { success: true; message: ChatMessage } | { error: string };

export function useUnreadSenders() {
  return useQuery({
    queryKey: queryKeys.chat.unread,
    queryFn: async () => (await getUnreadSenders()).senderIds,
  });
}

/** Mount once per signed-in area so unread badges update as messages arrive. */
export function useLiveChat(): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    const socket = getSocket();
    const handle = (message: ChatMessage) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.chat.unread });
      void queryClient.invalidateQueries({ queryKey: queryKeys.chat.thread(message.senderId) });
    };
    socket.on(SocketEvent.receiveMessage, handle);
    return () => {
      socket.off(SocketEvent.receiveMessage, handle);
    };
  }, [queryClient]);
}

/** One conversation: history over REST, new messages over the socket, read on view. */
export function useChat(otherUserId: string) {
  const queryClient = useQueryClient();
  const key = queryKeys.chat.thread(otherUserId);

  const history = useQuery({
    queryKey: key,
    queryFn: async () => (await getChatHistory(otherUserId)).messages,
  });

  const append = (message: ChatMessage) =>
    queryClient.setQueryData<ChatMessage[]>(key, (previous = []) =>
      previous.some((m) => m.id === message.id) ? previous : [...previous, message],
    );

  useEffect(() => {
    const markRead = () =>
      void markChatRead(otherUserId).then(() => queryClient.invalidateQueries({ queryKey: queryKeys.chat.unread }));
    markRead();

    const socket = getSocket();
    const handle = (message: ChatMessage) => {
      if (message.senderId !== otherUserId) return;
      queryClient.setQueryData<ChatMessage[]>(queryKeys.chat.thread(otherUserId), (previous = []) =>
        previous.some((m) => m.id === message.id) ? previous : [...previous, message],
      );
      markRead();
    };
    socket.on(SocketEvent.receiveMessage, handle);
    return () => {
      socket.off(SocketEvent.receiveMessage, handle);
    };
  }, [otherUserId, queryClient]);

  const send = useMutation({
    mutationFn: (content: string) =>
      new Promise<ChatMessage>((resolve, reject) => {
        // The server only relays messages between a household and the collector on an active pickup.
        getSocket().emit(SocketEvent.sendMessage, { receiverId: otherUserId, content }, (ack: SendAck) => {
          if ("error" in ack) reject(new Error(ack.error));
          else resolve(ack.message);
        });
      }),
    onSuccess: append,
  });

  return { messages: history.data ?? [], isPending: history.isPending, error: history.error, send };
}
