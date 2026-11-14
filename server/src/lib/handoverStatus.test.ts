import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canMoveHandover, isOpenHandover } from "./handoverStatus";

describe("handover lifecycle", () => {
  it("follows requested → review → authorised → scheduled → in transit → received", () => {
    assert.ok(canMoveHandover("PENDING", "UNDER_REVIEW"));
    assert.ok(canMoveHandover("UNDER_REVIEW", "AUTHORIZED"));
    assert.ok(canMoveHandover("AUTHORIZED", "SCHEDULED"));
    assert.ok(canMoveHandover("SCHEDULED", "IN_TRANSIT"));
    assert.ok(canMoveHandover("IN_TRANSIT", "RECEIVED"));
  });
  it("blocks skipping or reopening", () => {
    assert.equal(canMoveHandover("PENDING", "RECEIVED"), false);
    assert.equal(canMoveHandover("CLOSED", "PENDING"), false);
    assert.equal(canMoveHandover("ACCEPTED", "PENDING"), false);
  });
  it("treats in-flight statuses as committed stock", () => {
    assert.ok(isOpenHandover("IN_TRANSIT"));
    assert.equal(isOpenHandover("ACCEPTED"), false);
    assert.equal(isOpenHandover("CLOSED"), false);
  });
});
