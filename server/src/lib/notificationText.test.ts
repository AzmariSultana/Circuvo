import { test } from "node:test";
import assert from "node:assert/strict";
import type { Notification } from "@prisma/client";
import { withTexts } from "./notificationText";

const base: Notification = {
  id: "n1",
  userId: "u1",
  type: "PICKUP_STATUS_UPDATE",
  title: "Collector on the way (#AB12CD)",
  message: "Your collector is on the way for pickup #AB12CD.",
  template: null,
  isRead: false,
  relatedPickupRequestId: null,
  createdAt: new Date("2026-11-20T00:00:00Z"),
  updatedAt: new Date("2026-11-20T00:00:00Z"),
};

test("a templated notification carries both languages and no raw template", () => {
  const out = withTexts({ ...base, template: { kind: "PICKUP_STATUS_EN_ROUTE", orderCode: "#AB12CD" } });
  assert.ok(out.texts);
  assert.match(out.texts.en.title, /Collector on the way/);
  assert.match(out.texts.bn.title, /কালেক্টর/);
  assert.equal("template" in out, false);
});

test("an older notification without a template keeps its stored text only", () => {
  const out = withTexts(base);
  assert.equal(out.texts, undefined);
  assert.equal(out.title, base.title);
  assert.equal("template" in out, false);
});

test("an unknown template shape falls back to the stored text", () => {
  const out = withTexts({ ...base, template: { nope: true } });
  assert.equal(out.texts, undefined);
});
