import type { Socket } from "socket.io-client";

import type { PickupStatus } from "../pickups";

import * as db from "./fixtures";
import { mockSessionUserId, onMockEvent, setPickupStatus } from "./server";

type Listener = (payload: never) => void;
type Ack = (response: unknown) => void;

const ACTIVE: PickupStatus[] = ["ASSIGNED", "EN_ROUTE", "ARRIVED", "VERIFYING_WEIGHTS"];

/**
 * Socket.IO stand-in for mock mode: handles the client→server pickup events the
 * app emits and relays the resulting server→client events, mirroring
 * server/src/realtime/pickupEvents.ts and chat.ts.
 */
export function createMockSocket(): Socket {
  const listeners = new Map<string, Set<Listener>>();

  const dispatch = (event: string, payload: unknown) => {
    listeners.get(event)?.forEach((listener) => listener(payload as never));
  };
  onMockEvent(dispatch);

  const handlers: Record<string, (payload: Record<string, unknown>, ack?: Ack) => void> = {
    "pickup:status-update": ({ pickupRequestId, status }) => setPickupStatus(String(pickupRequestId), status as PickupStatus),
    "pickup:location-update": ({ pickupRequestId, lat, lng }) =>
      dispatch("pickup:location", { pickupRequestId, lat, lng, updatedAt: new Date().toISOString() }),
    "pickup:submit-weights": ({ pickupRequestId, weights }) => {
      const pickup = db.pickups.find((p) => p.id === pickupRequestId);
      pickup?.items.forEach((item) => {
        item.exactWeightKg = (weights as Record<string, number>)[item.category] ?? item.exactWeightKg;
      });
      setPickupStatus(String(pickupRequestId), "VERIFYING_WEIGHTS");
    },
    "pickup:accept-weights": ({ pickupRequestId }) => {
      const pickup = db.pickups.find((p) => p.id === pickupRequestId);
      if (pickup) pickup.hasPayment = false;
      setPickupStatus(String(pickupRequestId), "COMPLETED");
    },
    "pickup:reject-weights": ({ pickupRequestId }) => setPickupStatus(String(pickupRequestId), "ARRIVED"),
    send_message: ({ receiverId, content }, ack) => {
      const senderId = mockSessionUserId();
      const shared = db.pickups.some(
        (p) =>
          ACTIVE.includes(p.status) &&
          ((p.requesterId === senderId && p.assignedCollectorId === receiverId) ||
            (p.requesterId === receiverId && p.assignedCollectorId === senderId)),
      );
      if (!senderId || !shared) return ack?.({ error: "Messaging not allowed. No active pickup exists." });

      const message = {
        id: `msg-${Date.now()}`,
        senderId,
        receiverId: String(receiverId),
        content: String(content).trim(),
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      db.messages.push(message);
      ack?.({ success: true, message });

      // A canned reply, so the incoming side of the conversation can be exercised.
      setTimeout(() => {
        const reply = {
          id: `msg-${Date.now()}`,
          senderId: String(receiverId),
          receiverId: senderId,
          content: "Got it, thanks!",
          isRead: false,
          createdAt: new Date().toISOString(),
        };
        db.messages.push(reply);
        dispatch("receive_message", reply);
      }, 1500);
    },
  };

  const socket = {
    connected: true,
    on(event: string, listener: Listener) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(listener);
      return socket;
    },
    off(event: string, listener: Listener) {
      listeners.get(event)?.delete(listener);
      return socket;
    },
    emit(event: string, payload: Record<string, unknown>, ack?: Ack) {
      // Defer like a network round trip so callers see their pending state first.
      setTimeout(() => handlers[event]?.(payload, ack), 400);
      return socket;
    },
    connect: () => socket,
    disconnect: () => socket,
  };
  return socket as unknown as Socket;
}
