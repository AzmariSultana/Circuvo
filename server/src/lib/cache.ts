import { redis } from "./redis";
import { logger } from "./logger";

const local = new Map<string, { expires: number; value: unknown }>();
const inflight = new Map<string, Promise<unknown>>();

/**
 * Read-through cache for expensive aggregate reads (landing stats, dashboards).
 * Uses Redis when configured so all instances share one copy, else memory.
 * Concurrent misses for the same key share one computation (no stampede).
 */
export async function cached<T>(key: string, ttlSeconds: number, compute: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = local.get(key);
  if (hit && hit.expires > now) return hit.value as T;

  if (redis) {
    try {
      const raw = await redis.get(`cache:${key}`);
      if (raw) return JSON.parse(raw) as T;
    } catch (err) {
      logger.warn({ err, key }, "Cache read failed; computing");
    }
  }

  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;

  const p = compute()
    .then(async (value) => {
      local.set(key, { expires: Date.now() + ttlSeconds * 1000, value });
      if (local.size > 1000) local.delete(local.keys().next().value as string);
      if (redis) await redis.set(`cache:${key}`, JSON.stringify(value), "EX", ttlSeconds).catch(() => undefined);
      return value;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export async function invalidateCache(key: string): Promise<void> {
  local.delete(key);
  inflight.delete(key);
  if (redis) await redis.del(`cache:${key}`).catch(() => undefined);
}
