import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { buildGoogleAuthorizationUrl, generatePkcePair } from "./google";

describe("Google OAuth PKCE helpers", () => {
  it("generates an RFC 7636 S256 verifier and matching challenge", () => {
    const { codeVerifier, codeChallenge } = generatePkcePair();
    assert.ok(codeVerifier.length >= 43, "verifier should be at least 43 characters");
    assert.equal(codeChallenge, createHash("sha256").update(codeVerifier).digest("base64url"));
  });

  it("produces unique verifiers on each call", () => {
    const first = generatePkcePair();
    const second = generatePkcePair();
    assert.notEqual(first.codeVerifier, second.codeVerifier);
    assert.notEqual(first.codeChallenge, second.codeChallenge);
  });

  it("includes state and S256 PKCE parameters in the authorization URL", () => {
    const { codeChallenge } = generatePkcePair();
    const url = new URL(buildGoogleAuthorizationUrl("state-123", codeChallenge));
    assert.equal(url.origin, "https://accounts.google.com");
    assert.equal(url.searchParams.get("state"), "state-123");
    assert.equal(url.searchParams.get("code_challenge"), codeChallenge);
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
    assert.equal(url.searchParams.get("response_type"), "code");
  });
});
