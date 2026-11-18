import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { aiPicks, groupPrice, groupTiles, sellTiles, tileName } from "./sellTiles";

const m = (key: string, family: string, isActive: boolean, min: number | null = 10, max: number | null = 12) => ({
  key, family: family as "PAPER", nameBn: key, nameEn: key, examplesBn: null, examplesEn: null,
  pricePerKgMin: min, pricePerKgMax: max, isActive, sortOrder: 0,
});
const cat = (category: string, isActive = true, isRestricted = false) => ({
  category: category as "PAPER", isActive, isRestricted, restrictionNote: null, gradeGuide: {} as never, sortOrder: 0, updatedAt: null,
});

describe("sellTiles", () => {
  it("keeps only active, priced materials in open families, never organic", () => {
    const tiles = sellTiles({
      categories: [cat("PAPER"), cat("METAL", true, true), cat("ORGANIC")],
      materials: [m("PAPER", "PAPER", true), m("PAPER_CARTON", "PAPER", true), m("PAPER_BOOKS", "PAPER", true, null, null), m("METAL", "METAL", true), m("ORGANIC", "ORGANIC", true), m("PAPER_NEWS", "PAPER", false)],
    });
    assert.deepEqual(tiles.map((t) => t.key), ["PAPER", "PAPER_CARTON"]);
  });
  it("names family defaults with the shared family label", () => {
    assert.equal(tileName({ key: "PAPER", category: "PAPER", nameBn: "x", nameEn: "x" }, () => "কাগজ / পত্রিকা", true), "কাগজ / পত্রিকা");
    assert.equal(tileName({ key: "PAPER_CARTON", category: "PAPER", nameBn: "কার্টন", nameEn: "Cartons" }, () => "?", true), "কার্টন");
  });
});

describe("aiPicks", () => {
  const tiles = ["PAPER", "PLASTIC", "METAL", "METAL_COPPER", "OTHER"];
  it("ticks every detected material on sale, mapping off sub-types to the family", () => {
    assert.deepEqual(aiPicks({ suggestedCategory: "METAL", confidence: 0.9, visionLabels: { detectedMaterials: ["METAL_COPPER", "PAPER_CARTON", "PLASTIC"] } }, tiles), ["METAL_COPPER", "PAPER", "PLASTIC"]);
  });
  it("ticks nothing when flagged, unsure, or no scrap seen", () => {
    assert.deepEqual(aiPicks({ suggestedCategory: "OTHER", confidence: 0.95, needsAdminReview: true }, tiles), []);
    assert.deepEqual(aiPicks({ suggestedCategory: "METAL", confidence: 0.4 }, tiles), []);
    assert.deepEqual(aiPicks({ suggestedCategory: "OTHER", confidence: 0.9, visionLabels: { detectedMaterials: [] } }, tiles), []);
  });
  it("falls back to the family suggestion for older scans", () => {
    assert.deepEqual(aiPicks({ suggestedCategory: "PLASTIC", confidence: 0.9, visionLabels: null }, tiles), ["PLASTIC"]);
  });
});

describe("groupTiles", () => {
  it("keeps catalogue order and puts sub-types under their family", () => {
    const g = groupTiles([{ key: "PAPER", category: "PAPER" }, { key: "PAPER_CARTON", category: "PAPER" }, { key: "METAL", category: "METAL" }, { key: "METAL_COPPER", category: "METAL" }]);
    assert.deepEqual(g.map((x) => [x.category, x.tiles.map((t) => t.key)]), [["PAPER", ["PAPER", "PAPER_CARTON"]], ["METAL", ["METAL", "METAL_COPPER"]]]);
    assert.deepEqual(groupPrice([{ pricePerKgMin: 60, pricePerKgMax: 100 }, { pricePerKgMin: 650, pricePerKgMax: 800 }]), { min: 60, max: 800 });
  });
});
