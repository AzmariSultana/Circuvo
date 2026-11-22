import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Request } from "express";
import { wrongSignInPortal } from "./cookies";

const from = (portal?: string) => ({ headers: portal ? { "x-circuvo-portal": portal } : {} }) as unknown as Request;

describe("wrongSignInPortal", () => {
  it("lets each staff role in only on its own page", () => {
    assert.equal(wrongSignInPortal(from("government"), "GOVERNMENT"), null);
    assert.equal(wrongSignInPortal(from("admin"), "ADMIN"), null);
    assert.equal(wrongSignInPortal(from("user"), "GOVERNMENT"), "government");
    assert.equal(wrongSignInPortal(from("user"), "ADMIN"), "admin");
    assert.equal(wrongSignInPortal(from("admin"), "GOVERNMENT"), "government");
    assert.equal(wrongSignInPortal(from("government"), "ADMIN"), "admin");
    // The mobile app sends no portal: staff can't sign in there either.
    assert.equal(wrongSignInPortal(from(), "ADMIN"), "admin");
    assert.equal(wrongSignInPortal(from(), "GOVERNMENT"), "government");
  });

  it("keeps public accounts off the staff pages and on the shared login", () => {
    for (const role of ["USER", "COLLECTOR", "DEALER"] as const) {
      assert.equal(wrongSignInPortal(from("user"), role), null);
      assert.equal(wrongSignInPortal(from(), role), null);
      assert.equal(wrongSignInPortal(from("admin"), role), "public");
      assert.equal(wrongSignInPortal(from("government"), role), "public");
    }
  });
});
