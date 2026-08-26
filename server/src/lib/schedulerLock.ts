import { randomUUID } from "node:crypto";
import { redis, isRedisConfigured } from "./redis";
import { logger } from "./logger";

// Only deletes the lock if it still holds this process's token — prevents a
// slow release from deleting a different process's lock after this one's
// TTL already expired and someone else acquired it.
const RELEASE_SCRIPT = `
  if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
  else
    return 0
  end
`;

/**
 * Runs `fn` only if this process wins the named lock; otherwise no-ops
 * (another process already has it for this tick). When Redis isn't
 * configured, always runs `fn` — today's single-instance behavior.
 */
export async function runWithLock(lockKey: string, ttlMs: number, fn: () => Promise<void>): Promise<void> {
  if (!isRedisConfigured || !redis) {
    await fn();
    return;
  }

  const token = randomUUID();
  const acquired = await redis.set(lockKey, token, "PX", ttlMs, "NX");
  if (acquired !== "OK") {
    logger.debug({ lockKey }, "Skipped sweep — another process holds the lock");
    return;
  }

  try {
    await fn();
  } finally {
    try {
      await redis.eval(RELEASE_SCRIPT, 1, lockKey, token);
    } catch (err) {
      logger.warn({ err, lockKey }, "Failed to release scheduler lock (will expire via TTL)");
    }
  }
}
