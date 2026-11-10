import "./zodConfig";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { formatZodError } from "./validationError";
import { createPickupRequestSchema, stopPickupSchema } from "../routes/pickups.schemas";
import { submitOfferSchema } from "../routes/offers.schemas";

describe("formatZodError", () => {
  it("maps required missing fields to VALIDATION_REQUIRED with field param", () => {
    const res = createPickupRequestSchema.safeParse({});
    assert.equal(res.success, false);
    if (!res.success) {
      const formatted = formatZodError(res.error);
      assert.equal(formatted.code, "VALIDATION_REQUIRED");
      assert.equal(formatted.params.field, "items");
    }
  });

  it("maps string min length to VALIDATION_MIN_LENGTH", () => {
    const schema = z.object({ description: z.string().trim().min(10) });
    const res = schema.safeParse({ description: "abc" });
    assert.equal(res.success, false);
    if (!res.success) {
      const formatted = formatZodError(res.error);
      assert.equal(formatted.code, "VALIDATION_MIN_LENGTH");
      assert.equal(formatted.params.field, "description");
      assert.equal(formatted.params.min, 10);
    }
  });

  it("maps positive weight and max cap with category param", () => {
    const res = submitOfferSchema.safeParse({
      pickupRequestId: "clx123",
      bidAmountsPerKg: { PAPER: 9000 },
    });
    assert.equal(res.success, false);
    if (!res.success) {
      const formatted = formatZodError(res.error);
      assert.equal(formatted.code, "VALIDATION_MAX");
      assert.equal(formatted.params.field, "bidPerKg");
      assert.equal(formatted.params.category, "PAPER");
      assert.equal(formatted.params.max, 5000);
    }
  });

  it("maps past pickupDate refinement to PICKUP_DATE_PAST", () => {
    const res = createPickupRequestSchema.safeParse({
      items: [{ category: "PAPER" }],
      pickupDate: "2020-01-01T00:00:00.000Z",
      formattedAddress: "House 1, Road 2, Mirpur, Dhaka",
      latitude: 23.8,
      longitude: 90.4,
    });
    assert.equal(res.success, false);
    if (!res.success) {
      const formatted = formatZodError(res.error);
      assert.equal(formatted.code, "PICKUP_DATE_PAST");
      assert.equal(formatted.params.field, "pickupDate");
    }
  });

  it("maps stop OTHER missing customReason to VALIDATION_REQUIRED", () => {
    const res = stopPickupSchema.safeParse({ reason: "OTHER" });
    assert.equal(res.success, false);
    if (!res.success) {
      const formatted = formatZodError(res.error);
      assert.equal(formatted.code, "VALIDATION_REQUIRED");
      assert.equal(formatted.params.field, "customReason");
    }
  });
});
