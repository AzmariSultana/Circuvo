import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { itemKey, materialKeySchema, resolveItemMaterials } from "./materials";

const materials = [
  { key: "METAL", family: "METAL" as const, isActive: true },
  { key: "METAL_COPPER", family: "METAL" as const, isActive: true },
  { key: "METAL_BRASS", family: "METAL" as const, isActive: false },
  { key: "PAPER", family: "PAPER" as const, isActive: true },
];

describe("materials", () => {
  it("defaults an item to its family material", () => {
    assert.deepEqual(resolveItemMaterials([{ category: "PAPER" }], materials), { ok: true, keys: ["PAPER"] });
    assert.equal(itemKey({ category: "PAPER" }), "PAPER");
    assert.equal(itemKey({ category: "METAL", materialKey: "METAL_COPPER" }), "METAL_COPPER");
  });
  it("accepts an active sub-material in the right family", () => {
    assert.deepEqual(resolveItemMaterials([{ category: "METAL", materialKey: "METAL_COPPER" }], materials), { ok: true, keys: ["METAL_COPPER"] });
  });
  it("refuses switched-off, unknown or cross-family materials", () => {
    assert.equal((resolveItemMaterials([{ category: "METAL", materialKey: "METAL_BRASS" }], materials) as { code: string }).code, "MATERIAL_NOT_ACCEPTED");
    assert.equal((resolveItemMaterials([{ category: "METAL", materialKey: "METAL_GOLD" }], materials) as { code: string }).code, "MATERIAL_NOT_FOUND");
    assert.equal((resolveItemMaterials([{ category: "PAPER", materialKey: "METAL_COPPER" }], materials) as { code: string }).code, "MATERIAL_FAMILY_MISMATCH");
  });
  it("validates key format", () => {
    assert.ok(materialKeySchema.safeParse("PAPER_CARTON").success);
    assert.equal(materialKeySchema.safeParse("paper; drop").success, false);
  });
});
