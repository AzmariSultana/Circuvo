import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const KNOWN_DEVICES_COOKIE = "circuvo_known_devices";
export const KNOWN_DEVICE_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
export const MAX_KNOWN_DEVICE_TAGS = 8;

const COOKIE_VERSION = "v1";
const DEVICE_ID_REGEX = /^[0-9a-f]{16}$/;
const TAG_REGEX = /^[0-9a-f]{16}$/;
const SIG_REGEX = /^[0-9a-f]{32}$/;

export interface KnownDeviceState {
  deviceId: string;
  tags: string[];
}

export function computeDeviceUserTag(deviceId: string, userId: string): string {
  return createHash("sha256")
    .update(`${deviceId}:${userId}`)
    .digest("hex")
    .slice(0, 16);
}

function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex").slice(0, 32);
}

export function serializeKnownDeviceState(state: KnownDeviceState, secret: string): string {
  const tags = state.tags.filter((tag) => TAG_REGEX.test(tag)).slice(-MAX_KNOWN_DEVICE_TAGS);
  const body = `${COOKIE_VERSION}.${state.deviceId}.${tags.join(",")}`;
  const sig = signPayload(body, secret);
  return `${body}.${sig}`;
}

export function parseKnownDeviceCookie(
  rawCookie: string | undefined,
  secret: string,
): KnownDeviceState | null {
  if (!rawCookie || rawCookie.length > 512) return null;
  const parts = rawCookie.split(".");
  if (parts.length !== 4) return null;

  const [version, deviceId, rawTags, sig] = parts;
  if (version !== COOKIE_VERSION || !DEVICE_ID_REGEX.test(deviceId) || !SIG_REGEX.test(sig)) {
    return null;
  }

  const tags = rawTags ? rawTags.split(",").filter((tag) => TAG_REGEX.test(tag)) : [];
  if (rawTags && tags.length === 0) {
    return null;
  }
  if (tags.length > MAX_KNOWN_DEVICE_TAGS) {
    return null;
  }

  const expectedSig = signPayload(`${COOKIE_VERSION}.${deviceId}.${tags.join(",")}`, secret);
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  return { deviceId, tags };
}

export function isKnownDeviceInCookie(
  rawCookie: string | undefined,
  userId: string,
  secret: string,
): boolean {
  const state = parseKnownDeviceCookie(rawCookie, secret);
  if (!state) return false;
  const expectedTag = computeDeviceUserTag(state.deviceId, userId);
  return state.tags.includes(expectedTag);
}

export function buildKnownDeviceCookieValue(
  rawCookie: string | undefined,
  userId: string,
  secret: string,
): { knownBefore: boolean; cookieValue: string } {
  const existing = parseKnownDeviceCookie(rawCookie, secret);
  const deviceId = existing?.deviceId ?? randomBytes(8).toString("hex");
  const tag = computeDeviceUserTag(deviceId, userId);
  const knownBefore = Boolean(existing && existing.tags.includes(tag));

  const nextTags = (existing?.tags ?? [])
    .filter((entry) => entry !== tag)
    .concat(tag)
    .slice(-MAX_KNOWN_DEVICE_TAGS);

  return {
    knownBefore,
    cookieValue: serializeKnownDeviceState({ deviceId, tags: nextTags }, secret),
  };
}
