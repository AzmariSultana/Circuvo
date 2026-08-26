import Redis from "ioredis";
import { env } from "./env";
import { logger } from "./logger";

export const isRedisConfigured = Boolean(env.REDIS_URL);

// undefined when REDIS_URL is unset so callers can no-op instead of every
// caller needing its own null-check-and-throw (see lib/schedulerLock.ts).
export const redis: Redis | undefined = isRedisConfigured ? new Redis(env.REDIS_URL) : undefined;

if (redis) {
  redis.on("error", (err) => logger.error({ err }, "Redis client error"));
} else {
  logger.warn(
    "REDIS_URL not set — scheduler locking and Socket.IO cross-instance fanout are disabled (fine for a single process).",
  );
}
