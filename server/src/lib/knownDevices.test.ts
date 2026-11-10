import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_KNOWN_DEVICE_TAGS,
  buildKnownDeviceCookieValue,
  isKnownDeviceInCookie,
  parseKnownDeviceCookie,
} from "./knownDevices";

const TEST_SECRET = "test-known-device-hmac-secret-key-1234";

describe("knownDevices cookie helper", () => {
  it("flags new device when cookie is absent or signed for a different user", () => {
    assert.equal(isKnownDeviceInCookie(undefined, "user_1", TEST_SECRET), false);

    const first = buildKnownDeviceCookieValue(undefined, "user_1", TEST_SECRET);
    assert.equal(first.knownBefore, false);
    assert.equal(isKnownDeviceInCookie(first.cookieValue, "user_1", TEST_SECRET), true);
    assert.equal(isKnownDeviceInCookie(first.cookieValue, "user_2", TEST_SECRET), false);
  });

  it("recognizes returning users across logins in the same browser and caps tag history", () => {
    let cookie: string | undefined;
    for (let i = 1; i <= MAX_KNOWN_DEVICE_TAGS + 3; i++) {
      const next = buildKnownDeviceCookieValue(cookie, `user_${i}`, TEST_SECRET);
      assert.equal(next.knownBefore, false);
      cookie = next.cookieValue;
    }

    const parsed = parseKnownDeviceCookie(cookie, TEST_SECRET);
    assert.ok(parsed);
    assert.equal(parsed.tags.length, MAX_KNOWN_DEVICE_TAGS);

    // Most recent users stay recognized; oldest overflowed user triggers new device again.
    assert.equal(isKnownDeviceInCookie(cookie, `user_${MAX_KNOWN_DEVICE_TAGS + 3}`, TEST_SECRET), true);
    assert.equal(isKnownDeviceInCookie(cookie, "user_1", TEST_SECRET), false);
  });

  it("rejects tampered cookies or wrong secrets", () => {
    const first = buildKnownDeviceCookieValue(undefined, "user_1", TEST_SECRET);
    const tampered = `${first.cookieValue.slice(0, -4)}0000`;
    assert.equal(parseKnownDeviceCookie(tampered, TEST_SECRET), null);
    assert.equal(isKnownDeviceInCookie(tampered, "user_1", TEST_SECRET), false);
    assert.equal(isKnownDeviceInCookie(first.cookieValue, "user_1", "wrong-secret"), false);
  });
});
