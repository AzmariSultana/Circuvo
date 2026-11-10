import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PaymentMethod } from "@prisma/client";
import {
  buildPaymentMethodWhere,
  escapeCsvCell,
  formatDhakaDateTimeCsv,
  validateExportDateRange,
} from "./adminPayments";
import {
  compareInboxItems,
  computeSlaMeta,
  computeSlaStatus,
  decodeInboxCursor,
  encodeInboxCursor,
  INBOX_QUEUE_ORDER,
} from "./adminInbox";

describe("adminPayments helpers", () => {
  it("escapes RFC 4180 characters and prevents spreadsheet formula injection", () => {
    assert.equal(escapeCsvCell(null), "");
    assert.equal(escapeCsvCell("plain"), "plain");
    assert.equal(escapeCsvCell("Dhaka, North"), '"Dhaka, North"');
    assert.equal(escapeCsvCell('He said "ok"'), '"He said ""ok"""');
    assert.equal(escapeCsvCell("=CMD('calc')"), "'=CMD('calc')");
    assert.equal(escapeCsvCell("+8801712345678"), "'+8801712345678");
    assert.equal(escapeCsvCell("-100"), "'-100");
    assert.equal(escapeCsvCell("@SUM(A1:A2)"), "'@SUM(A1:A2)");
    assert.equal(escapeCsvCell("\t1+1"), "'\t1+1");
  });

  it("formats timestamps cleanly in Asia/Dhaka (+06:00)", () => {
    const utcInstant = new Date("2026-11-10T18:00:00.000Z");
    assert.equal(formatDhakaDateTimeCsv(utcInstant), "2026-11-11 00:00");
    assert.equal(formatDhakaDateTimeCsv(null), "");
  });

  it("validates export date bounds and enforces the 90-day cap", () => {
    const fixedNow = Date.UTC(2026, 10, 10, 12, 0, 0);
    const defaults = validateExportDateRange(undefined, undefined, fixedNow);
    assert.equal(defaults.ok, true);
    if (defaults.ok) {
      assert.equal(defaults.toLabel, "2026-11-10");
      assert.equal(defaults.fromLabel, "2026-10-12");
    }

    const valid30 = validateExportDateRange("2026-10-15", "2026-11-10", fixedNow);
    assert.equal(valid30.ok, true);

    const inverted = validateExportDateRange("2026-11-12", "2026-11-10", fixedNow);
    assert.equal(inverted.ok, false);

    const tooLong = validateExportDateRange("2026-01-01", "2026-11-10", fixedNow);
    assert.equal(tooLong.ok, false);
  });

  it("maps payment method filter groups cleanly", () => {
    assert.deepEqual(buildPaymentMethodWhere("ONLINE"), {
      paymentMethod: {
        in: [PaymentMethod.SSLCOMMERZ, PaymentMethod.CARD, PaymentMethod.MOBILE_BANKING],
      },
    });
    assert.deepEqual(buildPaymentMethodWhere("COD"), {
      paymentMethod: { in: [PaymentMethod.COD, PaymentMethod.CASH] },
    });
    assert.deepEqual(buildPaymentMethodWhere("NOT_SELECTED"), {
      paymentMethod: PaymentMethod.NOT_SELECTED,
    });
  });
});

describe("adminInbox helpers", () => {
  it("computes SLA tiers at 24h warning and 48h breach thresholds", () => {
    assert.equal(computeSlaStatus(0), "OK");
    assert.equal(computeSlaStatus(23), "OK");
    assert.equal(computeSlaStatus(24), "WARN");
    assert.equal(computeSlaStatus(47), "WARN");
    assert.equal(computeSlaStatus(48), "BREACH");

    const nowMs = Date.UTC(2026, 10, 10, 12, 0, 0);
    const meta = computeSlaMeta(new Date(nowMs - 50 * 3_600_000), nowMs);
    assert.equal(meta.ageHours, 50);
    assert.equal(meta.slaStatus, "BREACH");
  });

  it("sorts merged Inbox queues oldest-first with deterministic tie-breaking", () => {
    const items = [
      { queue: "verifications" as const, id: "b", sortAt: "2026-11-10T10:00:00.000Z" },
      { queue: "complaints" as const, id: "z", sortAt: "2026-11-10T10:00:00.000Z" },
      { queue: "cashDisputes" as const, id: "a", sortAt: "2026-11-09T09:00:00.000Z" },
      { queue: "verifications" as const, id: "a", sortAt: "2026-11-10T10:00:00.000Z" },
    ];

    const sorted = [...items].sort(compareInboxItems);
    assert.deepEqual(
      sorted.map((i) => `${i.queue}:${i.id}`),
      ["cashDisputes:a", "complaints:z", "verifications:a", "verifications:b"],
    );
  });

  it("round-trips Inbox keyset cursors and rejects invalid tokens", () => {
    const token = encodeInboxCursor({
      ts: "2026-11-10T10:00:00.000Z",
      k: INBOX_QUEUE_ORDER.cashDisputes,
      id: "pay_123",
    });
    const decoded = decodeInboxCursor(token);
    assert.deepEqual(decoded, {
      ts: "2026-11-10T10:00:00.000Z",
      k: 1,
      id: "pay_123",
    });
    assert.equal(decodeInboxCursor("not-valid-base64"), null);
  });
});
