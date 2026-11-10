import { io, type Socket } from "socket.io-client";
import { publicEnv } from "./env";
import { refreshSession } from "./api/auth";
import { currentPortal, type Portal } from "./portal";
import type { PickupStatus, PickupOffer } from "./api/pickups";
import type { AdminSupportThread, SupportMessage } from "./api/support";

const SOCKET_ORIGIN = new URL(publicEnv.NEXT_PUBLIC_API_URL).origin;

export const PICKUP_JOIN_EVENT = "pickup:join";
export const PICKUP_LOCATION_UPDATE_EVENT = "pickup:location-update";
export const PICKUP_STATUS_UPDATE_EVENT = "pickup:status-update";

export const PICKUP_LOCATION_EVENT = "pickup:location";
export const PICKUP_STATUS_EVENT = "pickup:status";
export const PICKUP_ERROR_EVENT = "pickup:error";
export const PICKUP_OFFER_CREATED_EVENT = "pickup:offer-created";
export const JOB_ASSIGNED_EVENT = "job:assigned";
export const PICKUP_CLAIMED_EVENT = "pickup:claimed";

export const PICKUP_SUBMIT_WEIGHTS_EVENT = "pickup:submit-weights";
export const PICKUP_REJECT_WEIGHTS_EVENT = "pickup:reject-weights";

export const NOTIFICATION_RECEIVED_EVENT = "notification:received";

export const CHAT_SEND_MESSAGE_EVENT = "send_message";
export const CHAT_RECEIVE_MESSAGE_EVENT = "receive_message";

export const SUPPORT_MESSAGE_EVENT = "support:message";
export const SUPPORT_THREAD_UPDATED_EVENT = "support:thread-updated";

export interface SupportMessageEventPayload {
  threadId: string;
  message: SupportMessage;
  thread?: AdminSupportThread;
}

export interface SupportThreadUpdatedEventPayload {
  thread: AdminSupportThread;
}

export interface PickupLocationPayload {
  pickupRequestId: string;
  lat: number;
  lng: number;
  updatedAt: string;
}
export interface PickupStatusPayload {
  pickupRequestId: string;
  status: PickupStatus;
  createdAt: string;
  /** Present when this pickup is a stop on the collector's active route. */
  routePlanId?: string;
  /** 1-indexed position among the route's not-yet-visited stops, including this one. */
  queuePosition?: number;
  /** Total not-yet-visited stops on the route. */
  stopsRemaining?: number;
  handoverVerified?: boolean;
  scalePhotoUrls?: Record<string, string> | null;
  weightRejectionCount?: number;
  lastWeightRejectionReason?: string | null;
  weightDisputeEscalated?: boolean;
  hasPayment?: boolean;
  paymentMethod?: "COD" | "SSLCOMMERZ" | null;
}
export interface PickupSocketAck {
  ok: boolean;
  status?: PickupStatus;
  weightRejectionCount?: number;
  lastWeightRejectionReason?: string | null;
  escalated?: boolean;
  weightDisputeEscalated?: boolean;
  error?: { code: string; message: string; params?: Record<string, string | number> };
}
export interface PickupErrorPayload {
  event: string;
  pickupRequestId?: string;
  error: { code: string; message: string; params?: Record<string, string | number> };
}
export type PickupOfferCreatedPayload = PickupOffer;
export interface JobAssignedPayload {
  pickupRequestId: string;
}
export interface PickupClaimedPayload {
  pickupRequestId: string;
}

let socket: Socket | null = null;
let socketPortal: Portal | null = null;

export function disconnectTrackingSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
    socketPortal = null;
  }
}

export function getTrackingSocket(): Socket {
  // One live connection per portal session: moving from the admin portal to
  // the household portal in a tab reconnects as the household user.
  const portal = currentPortal();
  if (socket && socketPortal !== portal) {
    socket.disconnect();
    socket = null;
  }
  if (!socket) {
    socketPortal = portal;
    socket = io(SOCKET_ORIGIN, {
      withCredentials: true,
      auth: { portal },
    });

    // The access-token cookie the handshake relies on expires well before a
    // tab is typically closed. Without this, an expired-token reconnect
    // fails with "UNAUTHENTICATED" forever and notifications/chat/offers go
    // silently dead until the user manually reloads the page.
    // The server closes a socket when its access token expires ("io server
    // disconnect" never auto-reconnects): refresh the session, then reconnect.
    socket.on("disconnect", (reason) => {
      if (reason !== "io server disconnect") return;
      void refreshSession(portal).then((ok) => {
        if (ok) socket?.connect();
      });
    });

    socket.on("connect_error", (err: Error) => {
      if (err.message !== "UNAUTHENTICATED") return;
      void refreshSession(portal).then((refreshed) => {
        if (refreshed) socket?.connect();
      });
    });
  }
  return socket;
}
