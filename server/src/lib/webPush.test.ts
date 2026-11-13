import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatPushPayloadJson,
  isAllowedPushEndpoint,
  isGoneSubscriptionError,
  resolveNotificationUrl,
} from "./webPushHelpers";

describe("webPush helpers", () => {
  it("enforces HTTPS push endpoints in production while allowing localhost in dev", () => {
    assert.equal(isAllowedPushEndpoint("https://fcm.googleapis.com/fcm/send/abc", "production"), true);
    assert.equal(isAllowedPushEndpoint("http://fcm.googleapis.com/fcm/send/abc", "production"), false);
    assert.equal(isAllowedPushEndpoint("http://localhost:8080/push", "development"), true);
    assert.equal(isAllowedPushEndpoint("http://localhost:8080/push", "production"), false);
    assert.equal(isAllowedPushEndpoint("not-a-url", "development"), false);
    assert.equal(isAllowedPushEndpoint("https://web.push.apple.com/abc", "production"), true);
    assert.equal(isAllowedPushEndpoint("https://internal.example/push", "production"), false);
    assert.equal(isAllowedPushEndpoint("https://fcm.googleapis.com.evil.example/x", "production"), false);
  });

  it("identifies 404 and 410 responses as expired push subscriptions", () => {
    assert.equal(isGoneSubscriptionError({ statusCode: 410 }), true);
    assert.equal(isGoneSubscriptionError({ statusCode: 404 }), true);
    assert.equal(isGoneSubscriptionError({ statusCode: 429 }), false);
    assert.equal(isGoneSubscriptionError(new Error("timeout")), false);
  });

  it("formats compact JSON push payloads with bounded sizes and safe relative URLs", () => {
    const parsed = JSON.parse(
      formatPushPayloadJson({
        title: "  Support Reply  ",
        body: "A".repeat(500),
        url: "https://evil.example/phish",
        tag: "support-msg",
      }),
    ) as { title: string; body: string; url: string; tag: string; icon: string };

    assert.equal(parsed.title, "Support Reply");
    assert.equal(parsed.body.length, 400);
    assert.equal(parsed.url, "/");
    assert.equal(parsed.tag, "support-msg");
    assert.equal(parsed.icon, "/icons/icon-192.png");
  });

  it("maps notification types to portal-safe destination paths", () => {
    assert.equal(resolveNotificationUrl("SUPPORT_MESSAGE", null, "USER"), "/dashboard?support=chat");
    assert.equal(resolveNotificationUrl("SUPPORT_MESSAGE", null, "COLLECTOR"), "/collector?support=chat");
    assert.equal(resolveNotificationUrl("VERIFICATION_UPDATE", null, "COLLECTOR"), "/collector/profile");
    assert.equal(resolveNotificationUrl("SECURITY_ALERT", null, "USER"), "/profile");
    assert.equal(resolveNotificationUrl("SECURITY_ALERT", null, "COLLECTOR"), "/collector/profile");
    assert.equal(resolveNotificationUrl("OFFER_RECEIVED", "pickup_1", "USER"), "/dashboard/pickups");
    assert.equal(resolveNotificationUrl("COMPLAINT_UPDATE", null, "COLLECTOR"), "/collector/complaints");
  });
});
