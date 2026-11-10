import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PickupStatus } from "@prisma/client";
import { normalizeAuditReason } from "./adminAudit";
import { canPerformAdminPickupAction } from "./adminPickups";
import { buildPhoneSearchVariants, parseAdminSearchQuery, parseDhakaDateBounds } from "./adminSearch";

describe("adminSearch helpers", () => {
  it("normalizes Bangladesh phone prefixes across local, 880, and +880 forms", () => {
    assert.deepEqual(new Set(buildPhoneSearchVariants("01712345678")), new Set(["01712345678", "8801712345678", "+8801712345678"]));
    assert.deepEqual(new Set(buildPhoneSearchVariants("+8801712345678")), new Set(["+8801712345678", "8801712345678", "01712345678"]));
    assert.deepEqual(new Set(buildPhoneSearchVariants("171234")), new Set(["171234", "0171234", "880171234", "+880171234"]));
    assert.deepEqual(buildPhoneSearchVariants("Rauf"), []);
  });

  it("classifies short order codes, CUIDs, phones, and free text", () => {
    const hashOrder = parseAdminSearchQuery("#msf1sr");
    assert.equal(hashOrder.shortOrderCode, "MSF1SR");
    assert.equal(hashOrder.strictOrderCodeOnly, true);
    assert.equal(hashOrder.textQuery, null);

    const plainOrder = parseAdminSearchQuery("msf1sr");
    assert.equal(plainOrder.shortOrderCode, "MSF1SR");
    assert.equal(plainOrder.strictOrderCodeOnly, false);
    assert.equal(plainOrder.textQuery, "msf1sr");

    const cuidQuery = parseAdminSearchQuery("cmw9ogebr000312vz9cmsf1sr");
    assert.equal(cuidQuery.exactId, "cmw9ogebr000312vz9cmsf1sr");
    assert.equal(cuidQuery.shortOrderCode, null);

    const phoneQuery = parseAdminSearchQuery("01712345678");
    assert.ok(phoneQuery.phoneVariants.includes("+8801712345678"));
  });

  it("computes Dhaka calendar date bounds and rejects invalid or inverted ranges", () => {
    const bounds = parseDhakaDateBounds("2026-11-10", "2026-11-10");
    assert.equal(bounds.invalid, false);
    assert.equal(bounds.gte?.toISOString(), "2026-11-09T18:00:00.000Z");
    assert.equal(bounds.lt?.toISOString(), "2026-11-10T18:00:00.000Z");

    assert.equal(parseDhakaDateBounds("2026-11-12", "2026-11-10").invalid, true);
    assert.equal(parseDhakaDateBounds("2026-02-30").invalid, true);
    assert.equal(parseDhakaDateBounds("not-a-date").invalid, true);
  });
});

describe("adminAudit helpers", () => {
  it("trims and caps audit log reasons", () => {
    assert.equal(normalizeAuditReason("   "), null);
    assert.equal(normalizeAuditReason("  Household requested reschedule  "), "Household requested reschedule");
    assert.equal(normalizeAuditReason("a".repeat(600))?.length, 500);
  });
});

describe("adminPickups state guards", () => {
  it("enforces allowed transitions for cancel, unassign, and reopen", () => {
    assert.equal(
      canPerformAdminPickupAction({
        status: PickupStatus.PENDING,
        assignedCollectorId: null,
        hasCompletedPayment: false,
        action: "CANCEL",
      }).allowed,
      true,
    );
    assert.equal(
      canPerformAdminPickupAction({
        status: PickupStatus.COMPLETED,
        assignedCollectorId: "c1",
        hasCompletedPayment: false,
        action: "CANCEL",
      }).allowed,
      false,
    );
    assert.equal(
      canPerformAdminPickupAction({
        status: PickupStatus.EN_ROUTE,
        assignedCollectorId: "c1",
        hasCompletedPayment: false,
        action: "UNASSIGN",
      }).allowed,
      true,
    );
    assert.equal(
      canPerformAdminPickupAction({
        status: PickupStatus.PENDING,
        assignedCollectorId: null,
        hasCompletedPayment: false,
        action: "UNASSIGN",
      }).allowed,
      false,
    );
    assert.equal(
      canPerformAdminPickupAction({
        status: PickupStatus.CANCELLED,
        assignedCollectorId: null,
        hasCompletedPayment: false,
        action: "REOPEN",
      }).allowed,
      true,
    );
    assert.equal(
      canPerformAdminPickupAction({
        status: PickupStatus.CANCELLED,
        assignedCollectorId: null,
        hasCompletedPayment: true,
        action: "REOPEN",
      }).allowed,
      false,
    );
  });
});
