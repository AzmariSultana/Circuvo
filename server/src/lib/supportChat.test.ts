import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAdminSupportSearchWhere,
  buildSupportPreview,
  DEFAULT_SUPPORT_HOTLINE,
  MAX_SUPPORT_PREVIEW_LENGTH,
  sendSupportMessageSchema,
} from "./supportChat";

describe("supportChat helpers", () => {
  it("normalizes whitespace and bounds long previews", () => {
    assert.equal(buildSupportPreview("  Hello\n   support   team! "), "Hello support team!");

    const long = "word ".repeat(60);
    const preview = buildSupportPreview(long);
    assert.ok(preview.length <= MAX_SUPPORT_PREVIEW_LENGTH);
    assert.ok(preview.endsWith("..."));
  });

  it("validates support chat message content bounds", () => {
    assert.equal(sendSupportMessageSchema.safeParse({ content: "   " }).success, false);
    assert.equal(sendSupportMessageSchema.safeParse({ content: "Need help with pickup" }).success, true);
    assert.equal(sendSupportMessageSchema.safeParse({ content: "a".repeat(1501) }).success, false);
    assert.equal(DEFAULT_SUPPORT_HOTLINE, "01234567891");
  });

  it("builds search clauses for phone, email, and name", () => {
    assert.equal(buildAdminSupportSearchWhere(undefined), undefined);
    const clause = buildAdminSupportSearchWhere("01712");
    assert.ok(clause && Array.isArray(clause.OR) && clause.OR.length >= 2);
  });
});
