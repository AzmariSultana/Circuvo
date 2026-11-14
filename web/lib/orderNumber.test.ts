import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { orderNumber, shortOrderCode } from "./orderNumber";

describe("order numbers", () => {
  it("uses the last 6 characters, upper-case, once prefixed", () => {
    assert.equal(orderNumber("cmw9ogebr000312vz9cmsf1sr"), "#MSF1SR");
    assert.equal(shortOrderCode("cmw9ogebr000312vz9cmsf1sr"), "MSF1SR");
  });
  it("handles missing ids", () => {
    assert.equal(orderNumber(null), "");
    assert.equal(orderNumber(undefined), "");
  });
});
