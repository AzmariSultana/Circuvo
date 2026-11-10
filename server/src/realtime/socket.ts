import type { Server as HttpServer } from "node:http";
import { Server as SocketIOServer, type Socket as SocketIOSocket } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import type { Role } from "@prisma/client";
import { verifyAccessToken } from "../lib/jwt";
import { cookieNames, portalForRole, type Portal } from "../lib/cookies";
import { env } from "../lib/env";
import { logger } from "../lib/logger";
import { redis, isRedisConfigured } from "../lib/redis";
import { ADMIN_SUPPORT_ROOM, OPEN_JOBS_ROOM } from "./events";

interface SocketData {
  user: {
    id: string;
    role: Role;
  };
  /** Access-token expiry (ms epoch); the socket is closed at this time. */
  expiresAt: number;
}

export type Server = SocketIOServer<Record<string, never>, Record<string, never>, Record<string, never>, SocketData>;
export type Socket = SocketIOSocket<Record<string, never>, Record<string, never>, Record<string, never>, SocketData>;

export function pickupRoomName(pickupRequestId: string): string {
  return `pickup:${pickupRequestId}`;
}

export function userRoomName(userId: string): string {
  return `user:${userId}`;
}

function parseCookieHeader(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!header) return cookies;

  for (const pair of header.split(";")) {
    const separatorIndex = pair.indexOf("=");
    if (separatorIndex === -1) continue;
    const name = pair.slice(0, separatorIndex).trim();
    const value = pair.slice(separatorIndex + 1).trim();
    if (!name) continue;
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }
  return cookies;
}

function authenticateSocket(socket: Socket, next: (err?: Error) => void): void {
  const cookies = parseCookieHeader(socket.handshake.headers.cookie);
  // Web sockets say which portal they belong to; mobile uses the legacy session.
  const requested = socket.handshake.auth?.portal;
  const portal: Portal | null = ["user", "collector", "admin", "government"].includes(requested) ? requested : null;
  const token = cookies[cookieNames(portal).access];

  if (!token) {
    next(new Error("UNAUTHENTICATED"));
    return;
  }

  try {
    const payload = verifyAccessToken(token) as ReturnType<typeof verifyAccessToken> & { exp?: number };
    // Same rules as the REST API: right portal, account setup finished.
    if (portal && portalForRole(payload.role) !== portal) {
      next(new Error("UNAUTHENTICATED"));
      return;
    }
    if (payload.ev === false || payload.pwc === true) {
      next(new Error("ACCOUNT_SETUP_REQUIRED"));
      return;
    }
    socket.data.user = { id: payload.sub, role: payload.role };
    socket.data.expiresAt = (payload.exp ?? 0) * 1000;
    next();
  } catch {
    next(new Error("UNAUTHENTICATED"));
  }
}

let io: Server | undefined;

export function createSocketServer(httpServer: HttpServer): Server {
  if (io) {
    throw new Error("createSocketServer() was already called for this process.");
  }

  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    },
    // Our events are tiny JSON; refuse anything bigger than 16 KB.
    maxHttpBufferSize: 16 * 1024,
    // CORS doesn't cover WebSocket upgrades, so check Origin ourselves
    // (cross-site WebSocket hijacking). Native apps send no Origin.
    allowRequest: (req, callback) => {
      const origin = req.headers.origin;
      callback(null, !origin || env.CLIENT_ORIGIN.includes(origin));
    },
  });

  if (isRedisConfigured && redis) {
    // Adapter requires its own dedicated pub/sub connections, not the
    // shared client used elsewhere (e.g. scheduler locking).
    const pubClient = redis.duplicate();
    const subClient = redis.duplicate();
    pubClient.on("error", (err) => logger.error({ err }, "Redis pub client error"));
    subClient.on("error", (err) => logger.error({ err }, "Redis sub client error"));
    io.adapter(createAdapter(pubClient, subClient));
    logger.info("Socket.IO Redis adapter attached — events will fan out across instances");
  }

  io.use(authenticateSocket);

  io.on("connection", (socket) => {
    logger.debug(
      { userId: socket.data.user.id, role: socket.data.user.role, socketId: socket.id },
      "Socket connected",
    );
    
    // A socket is only as valid as the token it opened with: close it at
    // expiry so a banned / logged-out user can't keep listening. Clients
    // refresh their session and reconnect.
    const ttl = socket.data.expiresAt - Date.now();
    const expiry = setTimeout(() => socket.disconnect(true), Math.max(ttl, 0));
    socket.on("disconnect", () => clearTimeout(expiry));

    // Per-socket flood control: plenty for live GPS (1/s) + chat, stops scripts.
    let windowStart = Date.now();
    let count = 0;
    socket.use((_packet, nextPacket) => {
      const now = Date.now();
      if (now - windowStart > 10_000) {
        windowStart = now;
        count = 0;
      }
      if (++count > 60) {
        nextPacket(new Error("RATE_LIMITED"));
        return;
      }
      nextPacket();
    });

    // Automatically join the personal user room to receive notifications
    void socket.join(userRoomName(socket.data.user.id));

    // Collectors join a shared room so the open-jobs board can be told live
    // when a pickup is claimed by someone else.
    if (socket.data.user.role === "COLLECTOR") {
      void socket.join(OPEN_JOBS_ROOM);
    }

    if (socket.data.user.role === "ADMIN") {
      void socket.join(ADMIN_SUPPORT_ROOM);
    }

    socket.on("disconnect", (reason) => {
      logger.debug(
        { userId: socket.data.user.id, socketId: socket.id, reason },
        "Socket disconnected",
      );
    });
  });

  return io;
}

export function getIO(): Server {
  if (!io) {
    throw new Error("Socket.io server has not been initialized yet — call createSocketServer() first.");
  }
  return io;
}
