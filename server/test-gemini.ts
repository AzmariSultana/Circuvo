import { analyzeWasteWithGemini } from "./src/lib/geminiClient";
import { WasteCategory } from "@prisma/client";
import { env } from "./src/lib/env";

async function main() {
  try {
    const res = await analyzeWasteWithGemini({
      images: [{ mimeType: "image/jpeg", data: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64").toString("base64") }],
      categories: Object.values(WasteCategory),
    });
    console.log("Success:", res);
  } catch (err: any) {
    console.error("Error:", err.message, err.details);
  }
}
main();
