import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PickupStatus } from "@prisma/client";
import { callCenterReasons } from "./callCenter";

const now = new Date("2026-11-18T12:00:00Z");
const minsAgo = (m: number) => new Date(now.getTime() - m * 60_000);
const base = {
  status: PickupStatus.PENDING,
  createdAt: minsAgo(5),
  pickupDate: new Date(now.getTime() + 3_600_000),
  stoppedAt: null,
  placedByAdminId: null,
  pendingOfferCount: 0,
  oldestPendingOfferAt: null,
};

describe("callCenterReasons", () => {
  it("leaves fresh requests alone", () => {
    assert.deepEqual(callCenterReasons(base, now), []);
  });
  it("flags requests with no offers after 30 minutes", () => {
    assert.deepEqual(callCenterReasons({ ...base, createdAt: minsAgo(30) }, now), ["NO_OFFERS"]);
  });
  it("flags offers the household hasn't chosen after an hour, but not before", () => {
    assert.deepEqual(callCenterReasons({ ...base, pendingOfferCount: 2, oldestPendingOfferAt: minsAgo(59) }, now), []);
    assert.deepEqual(callCenterReasons({ ...base, pendingOfferCount: 2, oldestPendingOfferAt: minsAgo(60) }, now), ["OFFERS_NOT_CHOSEN"]);
  });
  it("puts a caller's offers in front of the call center at once", () => {
    assert.deepEqual(callCenterReasons({ ...base, placedByAdminId: "a", pendingOfferCount: 1, oldestPendingOfferAt: minsAgo(1) }, now), ["PHONE_ORDER_CHOOSE_OFFER"]);
  });
  it("flags open requests 4 hours past their pickup time", () => {
    assert.ok(callCenterReasons({ ...base, pickupDate: minsAgo(240) }, now).includes("PICKUP_TIME_PASSED"));
  });
  it("flags stopped and late collectors", () => {
    assert.deepEqual(callCenterReasons({ ...base, status: PickupStatus.EN_ROUTE, stoppedAt: minsAgo(10) }, now), ["COLLECTOR_STOPPED"]);
    assert.deepEqual(callCenterReasons({ ...base, status: PickupStatus.ASSIGNED, pickupDate: minsAgo(241) }, now), ["COLLECTOR_LATE"]);
    assert.deepEqual(callCenterReasons({ ...base, status: PickupStatus.ARRIVED, pickupDate: minsAgo(500) }, now), []);
  });
  it("asks the call center to confirm a caller's weights", () => {
    assert.deepEqual(callCenterReasons({ ...base, status: PickupStatus.VERIFYING_WEIGHTS, placedByAdminId: "a" }, now), ["PHONE_ORDER_CONFIRM_WEIGHTS"]);
    assert.deepEqual(callCenterReasons({ ...base, status: PickupStatus.VERIFYING_WEIGHTS }, now), []);
  });
});
