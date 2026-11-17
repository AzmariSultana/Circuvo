import { describe, it } from "node:test";
import assert from "node:assert/strict";

process.env.GEMINI_API_KEY ||= "test-key";

const good = {
  suggestedCategory: "METAL", detectedMaterials: ["METAL_COPPER"], objectType: "Copper bottle", visualCondition: "Used", visibleDamage: "None visible",
  confidence: 0.9, aiSummary: "s", dynamicQuestions: [], recyclabilityLevel: "Recyclable", recyclabilityReason: "r", preparationTip: "p", needsReview: false, reviewReason: null,
};
const okResponse = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(good) }] } }] }), { status: 200 });
const input = { description: null, images: [], categories: ["METAL" as never], materials: [{ key: "METAL", nameEn: "Metal" }, { key: "METAL_COPPER", nameEn: "Copper" }], language: "en" as const };

describe("analyzeWasteWithGemini model racing", () => {
  it("starts the backup when the first model stalls, and uses whichever answers", async () => {
    const { analyzeWasteWithGemini, geminiModelOrder } = await import("./geminiClient");
    const [first] = geminiModelOrder(process.env.GEMINI_MODEL || "gemini-3.6-flash");
    const real = globalThis.fetch;
    const called: string[] = [];
    globalThis.fetch = ((url: string, init: RequestInit) => {
      const model = /models\/([^:]+):/.exec(url)![1];
      called.push(model);
      if (model === first) return new Promise((_, reject) => init.signal!.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError"))));
      return Promise.resolve(okResponse());
    }) as typeof fetch;
    try {
      const t = Date.now();
      const r = await analyzeWasteWithGemini(input);
      assert.deepEqual(r.detectedMaterials, ["METAL_COPPER"]);
      assert.ok(Date.now() - t < 6000, "answered by the backup, not after the stalled model's timeout");
      assert.equal(called.length, 2);
    } finally {
      globalThis.fetch = real;
    }
  });

  it("gives up with a clear error when every model refuses", async () => {
    const { analyzeWasteWithGemini, GeminiApiError } = await import("./geminiClient");
    const real = globalThis.fetch;
    globalThis.fetch = (() => Promise.resolve(new Response("quota", { status: 429 }))) as unknown as typeof fetch;
    try {
      await assert.rejects(analyzeWasteWithGemini(input), GeminiApiError);
    } finally {
      globalThis.fetch = real;
    }
  });
});
