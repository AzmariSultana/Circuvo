import { Platform } from "react-native";
import { io, type Socket } from "socket.io-client";

import { refreshSession } from "@/api/client";
import { createMockSocket } from "@/api/mock/socket";
import type { PickupStatus } from "@/api/pickups";

import { env } from "./env";

/** Event names shared with server/src/realtime — same strings as web/lib/socket.ts. */
export const SocketEvent = {
  join: "pickup:join",
  locationUpdate: "pickup:location-update",
  statusUpdate: "pickup:status-update",
  submitWeights: "pickup:submit-weights",
  acceptWeights: "pickup:accept-weights",
  rejectWeights: "pickup:reject-weights",
  location: "pickup:location",
  status: "pickup:status",
  error: "pickup:error",
  offerCreated: "pickup:offer-created",
  jobAssigned: "job:assigned",
  pickupClaimed: "pickup:claimed",
  notification: "notification:received",
  sendMessage: "send_message",
  receiveMessage: "receive_message",
} as const;

export interface StatusPayload {
  pickupRequestId: string;
  status: PickupStatus;
  createdAt: string;
}

export interface LocationPayload {
  pickupRequestId: string;
  lat: number;
  lng: number;
  updatedAt: string;
}

export interface PickupErrorPayload {
  event: string;
  pickupRequestId?: string;
  error: { code: string; message: string };
}

let socket: Socket | null = null;

/**
 * One shared connection per session. The handshake authenticates with the
 * access-token cookie: the browser sends it on the web, and React Native's
 * networking layer attaches it from the shared cookie jar on native.
 */
export function getSocket(): Socket {
  if (socket) return socket;
  if (env.mockApi) return (socket = createMockSocket());

  socket = io(env.apiOrigin, {
    withCredentials: true,
    transports: Platform.OS === "web" ? ["polling", "websocket"] : ["websocket"],
  });

  // The server closes a socket when its access token expires ("io server
  // disconnect" never auto-reconnects): refresh the session, then reconnect.
  socket.on("disconnect", (reason) => {
    if (reason !== "io server disconnect") return;
    void refreshSession().then((ok) => {
      if (ok) socket?.connect();
    });
  });

  // Access tokens expire after 15 minutes; refresh and reconnect instead of going silently dead.
  socket.on("connect_error", (err: Error) => {
    if (err.message !== "UNAUTHENTICATED") return;
    void refreshSession().then((ok) => {
      if (ok) socket?.connect();
    });
  });

  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}
