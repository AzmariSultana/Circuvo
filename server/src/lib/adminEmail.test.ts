import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAllowedAdminEmail, isAuthorizedAdminAccount } from "./adminEmail";

describe("single-admin email enforcement", () => {
  it("matches ADMIN_EMAIL case-insensitively and ignores surrounding whitespace", () => {
    assert.equal(isAllowedAdminEmail("owner@example.com", "owner@example.com"), true);
    assert.equal(isAllowedAdminEmail("  Owner@Example.COM ", "owner@example.com"), true);
  });

  it("rejects missing or non-matching emails", () => {
    assert.equal(isAllowedAdminEmail("other@example.com", "owner@example.com"), false);
    assert.equal(isAllowedAdminEmail(null, "owner@example.com"), false);
    assert.equal(isAllowedAdminEmail("", "owner@example.com"), false);
  });

  it("enforces ADMIN_EMAIL strictly for ADMIN role only", () => {
    assert.equal(isAuthorizedAdminAccount({ role: "ADMIN", email: "owner@example.com" }, "owner@example.com"), true);
    assert.equal(isAuthorizedAdminAccount({ role: "ADMIN", email: "other@example.com" }, "owner@example.com"), false);
    assert.equal(isAuthorizedAdminAccount({ role: "USER", email: "someone@example.com" }, "owner@example.com"), true);
    assert.equal(isAuthorizedAdminAccount({ role: "COLLECTOR", email: "collector@example.com" }, "owner@example.com"), true);
    assert.equal(isAuthorizedAdminAccount({ role: "GOVERNMENT", email: "officer@example.gov" }, "owner@example.com"), true);
  });
});
