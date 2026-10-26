import type { Socket } from "socket.io-client";

import type { PickupStatus } from "../pickups";

import * as db from "./fixtures";
import { onMockEvent, setPickupStatus } from "./server";

type Listener = (payload: never) => void;

/**
 * Socket.IO stand-in for mock mode: handles the client→server pickup events the
 * app emits and relays the resulting server→client events, mirroring
 * server/src/realtime/pickupEvents.ts.
 */
export function createMockSocket(): Socket {
  const listeners = new Map<string, Set<Listener>>();

  const dispatch = (event: string, payload: unknown) => {
    listeners.get(event)?.forEach((listener) => listener(payload as never));
  };
  onMockEvent(dispatch);

  const handlers: Record<string, (payload: Record<string, unknown>) => void> = {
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
    emit(event: string, payload: Record<string, unknown>) {
      // Defer like a network round trip so callers see their pending state first.
      setTimeout(() => handlers[event]?.(payload), 400);
      return socket;
    },
    connect: () => socket,
    disconnect: () => socket,
  };
  return socket as unknown as Socket;
}
