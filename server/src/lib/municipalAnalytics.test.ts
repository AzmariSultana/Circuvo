import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { WasteCategory } from "@prisma/client";
import {
  buildAnalyticsWindows,
  buildMunicipalInsights,
  computeCompletionRate,
  computePercentChange,
} from "./municipalAnalytics";
import { pickPermissionFlags } from "./dataSharingSettings";

describe("municipalAnalytics helpers", () => {
  it("computes Dhaka calendar windows cleanly for 7d, 30d, month, and all", () => {
    // 2026-11-10T12:00:00Z == 2026-11-10T18:00:00+06:00 (Dhaka afternoon)
    const nowMs = Date.parse("2026-11-10T12:00:00.000Z");

    const win7d = buildAnalyticsWindows("7d", nowMs);
    assert.equal(win7d.currentEnd.toISOString(), "2026-11-10T18:00:00.000Z");
    assert.equal(win7d.currentStart?.toISOString(), "2026-11-03T18:00:00.000Z");
    assert.equal(win7d.previousEnd?.toISOString(), "2026-11-03T18:00:00.000Z");

    const winMonth = buildAnalyticsWindows("month", nowMs);
    assert.equal(winMonth.currentStart?.toISOString(), "2026-10-31T18:00:00.000Z");
    assert.equal(winMonth.previousStart?.toISOString(), "2026-09-30T18:00:00.000Z");

    const winAll = buildAnalyticsWindows("all", nowMs);
    assert.equal(winAll.currentStart, null);
    assert.equal(winAll.comparisonEnd.toISOString(), "2026-11-10T18:00:00.000Z");
  });

  it("computes completion rates and period percentage deltas safely", () => {
    assert.equal(computeCompletionRate(0, 0), 0);
    assert.equal(computeCompletionRate(9, 1), 90);
    assert.equal(computePercentChange(50, 0), null);
    assert.equal(computePercentChange(75, 50), 50);
    assert.equal(computePercentChange(25, 50), -50);
  });

  it("builds deterministic municipal insights without empty fallbacks when signal exists", () => {
    const insights = buildMunicipalInsights({
      completedCurrent: 120,
      completedPrevious: 100,
      weightCurrentKg: 480,
      weightPreviousKg: 600,
      topCategory: {
        category: WasteCategory.PLASTIC,
        itemCount: 80,
        totalWeightKg: 260,
        sharePercent: 54.2,
      },
      topHotspot: {
        area: "Banani",
        totalRequests: 42,
        completedRequests: 38,
        cancelledRequests: 2,
        inFlightRequests: 2,
        recoveredKg: 190,
        completionRatePercent: 95,
      },
      pendingHandoversCount: 3,
      pendingHandoversKg: 112.5,
    });

    assert.equal(insights.some((i) => i.code === "PICKUPS_INCREASED" && i.percent === 20), true);
    assert.equal(insights.some((i) => i.code === "WEIGHT_DECREASED" && i.percent === 20), true);
    assert.equal(insights.some((i) => i.code === "TOP_CATEGORY" && i.category === WasteCategory.PLASTIC), true);
    assert.equal(insights.some((i) => i.code === "TOP_HOTSPOT" && i.area === "Banani"), true);
    assert.equal(insights.some((i) => i.code === "HANDOVER_BACKLOG" && i.count === 3), true);

    const idleInsights = buildMunicipalInsights({
      completedCurrent: 0,
      completedPrevious: 0,
      weightCurrentKg: 0,
      weightPreviousKg: 0,
      topCategory: null,
      topHotspot: null,
      pendingHandoversCount: 0,
      pendingHandoversKg: 0,
    });
    assert.deepEqual(idleInsights, [{ code: "DATA_ONGOING" }]);
  });

  it("extracts exact data-sharing permission flags cleanly", () => {
    const flags = pickPermissionFlags({
      showOverviewSummary: true,
      showWasteAnalysisReport: false,
      showHotspotsAndTrends: true,
      showCollectorDetails: false,
      showHandovers: true,
      showReportsExport: false,
    });
    assert.deepEqual(flags, {
      showOverviewSummary: true,
      showWasteAnalysisReport: false,
      showHotspotsAndTrends: true,
      showCollectorDetails: false,
      showHandovers: true,
      showReportsExport: false,
    });
  });
});
