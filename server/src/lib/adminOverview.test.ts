import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCategoryBreakdown,
  buildOverviewWindows,
  completionRatePercent,
  metricDelta,
  nullableMetricDelta,
} from "./adminOverview";

describe("adminOverview helpers", () => {
  it("computes Dhaka day/period windows cleanly", () => {
    // 2026-11-10T10:15:00+06:00 === 2026-11-10T04:15:00.000Z
    const nowMs = Date.parse("2026-11-10T04:15:00.000Z");

    const today = buildOverviewWindows("today", nowMs);
    assert.equal(today.todayStart.toISOString(), "2026-11-09T18:00:00.000Z");
    assert.equal(today.tomorrowStart.toISOString(), "2026-11-10T18:00:00.000Z");
    assert.equal(today.currentStart.toISOString(), "2026-11-09T18:00:00.000Z");
    assert.equal(today.currentEnd.toISOString(), "2026-11-10T18:00:00.000Z");
    assert.equal(today.previousStart.toISOString(), "2026-11-08T18:00:00.000Z");
    assert.equal(today.previousEnd.toISOString(), "2026-11-09T18:00:00.000Z");
    assert.equal(today.monthStart.toISOString(), "2026-10-31T18:00:00.000Z");

    const sevenDays = buildOverviewWindows("7d", nowMs);
    assert.equal(
      sevenDays.currentEnd.getTime() - sevenDays.currentStart.getTime(),
      7 * 24 * 60 * 60 * 1000,
    );
    assert.equal(
      sevenDays.previousEnd.getTime() - sevenDays.previousStart.getTime(),
      7 * 24 * 60 * 60 * 1000,
    );
    assert.equal(sevenDays.previousEnd.getTime(), sevenDays.currentStart.getTime());

    const thirtyDays = buildOverviewWindows("30d", nowMs);
    assert.equal(
      thirtyDays.currentEnd.getTime() - thirtyDays.currentStart.getTime(),
      30 * 24 * 60 * 60 * 1000,
    );
  });

  it("handles deltas and divide-by-zero cleanly", () => {
    assert.deepEqual(metricDelta(12, 8), {
      value: 12,
      previous: 8,
      delta: 4,
      deltaPercent: 50,
    });
    assert.deepEqual(metricDelta(5, 0), {
      value: 5,
      previous: 0,
      delta: 5,
      deltaPercent: null,
    });
    assert.deepEqual(metricDelta(0, 0), {
      value: 0,
      previous: 0,
      delta: 0,
      deltaPercent: null,
    });
    assert.deepEqual(nullableMetricDelta(null, 4.5), {
      value: null,
      previous: 4.5,
      delta: null,
      deltaPercent: null,
    });
    assert.deepEqual(nullableMetricDelta(4.75, 4.5, 2), {
      value: 4.75,
      previous: 4.5,
      delta: 0.25,
      deltaPercent: 5.6,
    });
  });

  it("computes completion rate and ranked category breakdown", () => {
    assert.equal(completionRatePercent(0, 0), 0);
    assert.equal(completionRatePercent(9, 1), 90);
    assert.equal(completionRatePercent(2, 1), 66.7);

    const breakdown = buildCategoryBreakdown(
      [
        { category: "PAPER", kgCurrent: 12.5, kgPrev: 10 },
        { category: "METAL", kgCurrent: 37.5, kgPrev: 25 },
        { category: "GLASS", kgCurrent: 0, kgPrev: 0 },
        { category: "UNKNOWN_CAT", kgCurrent: 99, kgPrev: 0 },
      ],
      50,
    );
    assert.deepEqual(breakdown, [
      { category: "METAL", kg: 37.5, previousKg: 25, percent: 75 },
      { category: "PAPER", kg: 12.5, previousKg: 10, percent: 25 },
    ]);
  });
});
