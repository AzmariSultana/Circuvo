import { z } from "zod";
import { WasteCategory } from "@prisma/client";
import { env } from "./env";
import { logger } from "./logger";

export class GeminiApiError extends Error {
  constructor(
    message: string,
    public readonly details: unknown,
  ) {
    super(message);
    this.name = "GeminiApiError";
  }
}

export function isGeminiConfigured(): boolean {
  return Boolean(env.GEMINI_API_KEY);
}

export interface GeminiImageInput {
  mimeType: string;
  data: string; // base64
}

export type AnalysisLanguage = "en" | "bn";

const RECYCLABILITY_LEVELS = [
  "Highly Recyclable",
  "Recyclable",
  "Partially Recyclable",
  "Difficult to Recycle",
  "Not Currently Recyclable",
  "Unknown",
] as const;

export interface AnalyzeWasteWithGeminiInput {
  description: string | null;
  images: GeminiImageInput[];
  categories: WasteCategory[];
  /** Sellable materials ("METAL", "METAL_COPPER" ...) the AI may name; empty = families only. */
  materials?: { key: string; nameEn: string }[];
  language: AnalysisLanguage;
}

function languageInstruction(language: AnalysisLanguage): string {
  if (language === "bn") {
    return [
      "Write every free-text field (visualCondition, visibleDamage, aiSummary, dynamicQuestions, recyclabilityReason, preparationTip, reviewReason, estimatedValueBasis, environmentalImpactStatement) in natural, everyday Bengali (Bangla), the way a Bangladeshi recycling app would phrase it for a general audience, not stiff, overly literary, or word-for-word translated English.",
      "Use standard Arabic numerals (0-9) for any numbers, not Bengali numeral glyphs.",
      "Exception 1: objectType must always be written entirely in English (e.g. 'Icy Pro Metal Water Bottle'), never in Bengali and never a mix of English and Bengali words, this is a product name, not a sentence to translate.",
      "Exception 2: suggestedCategory and recyclabilityLevel are machine-read fields, always return them as exactly one of the given English enum values, never translated.",
    ].join(" ");
  }
  return "Write every text field in clear, concise English.";
}

export interface GeminiWasteAnalysis {
  suggestedCategory: WasteCategory | null;
  /** Every sellable material seen in the photos, most important first (material keys from the input list). */
  detectedMaterials: string[];
  objectType: string;
  visualCondition: string;
  visibleDamage: string;
  confidence: number;
  aiSummary: string;
  dynamicQuestions: string[];
  recyclabilityLevel: (typeof RECYCLABILITY_LEVELS)[number];
  recyclabilityReason: string;
  preparationTip: string;
  needsReview: boolean;
  reviewReason: string | null;
}

const geminiResponseSchema = z.object({
  suggestedCategory: z.string(),
  detectedMaterials: z.array(z.string()).optional(),
  objectType: z.string(),
  visualCondition: z.string(),
  visibleDamage: z.string(),
  confidence: z.number().min(0).max(1),
  aiSummary: z.string(),
  dynamicQuestions: z.array(z.string()),
  recyclabilityLevel: z.enum(RECYCLABILITY_LEVELS),
  recyclabilityReason: z.string(),
  preparationTip: z.string(),
  needsReview: z.boolean(),
  reviewReason: z.string().nullable().optional(),
});

function buildPrompt(input: AnalyzeWasteWithGeminiInput): string {
  const lines = [
    "You are a waste triage assistant for a recycling logistics platform in Bangladesh.",
    "Analyze the submitted item using the photo(s) and description below.",
    "",
    languageInstruction(input.language),
    "",
    `Predefined waste categories: ${input.categories.join(", ")}.`,
    "",
    ...(input.materials?.length
      ? [
          `Sellable materials (key: name): ${input.materials.map((m) => `${m.key}: ${m.nameEn}`).join("; ")}.`,
          "detectedMaterials: list the key of EVERY sellable material clearly visible across the photo(s), most valuable or most plentiful first (a pile with newspapers, bottles and cans gives three keys). Prefer the specific key (e.g. METAL_COPPER) over the family key (METAL) only when you are sure of the specific material; otherwise use the family key. Use [] if the photo shows no real scrap: a person, an animal, or anything that is not a real photo of the user's own items (a drawing, illustration, 3D render, stock or advert image, or a screenshot of a shop or social media post).",
          "",
        ]
      : []),
    `User-provided description: ${input.description?.trim() || "(none provided)"}`,
    "",
    "Determine:",
    "1. suggestedCategory: Which single predefined category it best fits, judged by the item's dominant/primary material. Almost every real-world object is technically made of more than one material (a chair has metal, foam, and fabric), that alone is NOT a reason to avoid picking a category. Use OTHER for genuinely mixed-material items where no single material dominates. Only respond \"UNCERTAIN\" if you cannot tell what the item even is.",
    "2. objectType: A precise, highly specific human-readable name of the exact object (e.g., 'Deodorant Spray Bottle' instead of just 'Aerosol Spray Bottle', 'Apple iPhone 12' instead of just 'Smartphone'). Do not be overly generic. Always in English, regardless of what language the other fields are written in.",
    "3. visualCondition: Its condition based ONLY on what is visible (e.g., 'New/almost new', 'Used', 'Heavily used', 'Damaged', 'Severely damaged', 'Unclear').",
    "4. visibleDamage: Describe any visible damage (e.g., 'Cracked screen', 'Rust', 'None visible', 'Unable to determine').",
    "5. confidence: A confidence score from 0 to 1 for this visual classification.",
    "6. aiSummary: A 1-2 sentence summary explaining the AI's reasoning for this categorization.",
    "7. dynamicQuestions: An array of strings. If you need more info to estimate its value, recyclability, OR its total weight/quantity (for environmental impact estimation), list those questions here. Make them specific to the objectType. Limit to 1-3 questions. Examples: 'What is the approximate weight in kg?', 'How long was this item used?'.",
    "8. recyclabilityLevel: 'Highly Recyclable', 'Recyclable', 'Partially Recyclable', 'Difficult to Recycle', 'Not Currently Recyclable', or 'Unknown'.",
    "9. recyclabilityReason: A short explanation for the chosen recyclability level.",
    "10. preparationTip: A short actionable tip on how the user should prepare this item for recycling/disposal.",
    "11. needsReview: Whether this submission needs human (admin) review. Set to true if the item appears to be a living animal, a person, a landscape, or otherwise completely unrelated to waste/recycling; OR if it is not a real photo of items in front of the user (a drawing, illustration, cartoon, 3D render, stock or advert image, or a screenshot of a shop, social media post or website); OR if confidence is low (<0.5).",
    "12. reviewReason: If needsReview is true, explain why; otherwise null.",
    "",
    languageInstruction(input.language),
    "",
    "Respond ONLY with a valid JSON object matching the requested schema."
  ];
  return lines.join("\n");
}

export const GEMINI_DEADLINE_MS = 30_000;
const GEMINI_ATTEMPT_MS = 12_000;
/** Start the next model if the current one hasn't answered by then (Gemini often stalls under load). */
const GEMINI_HEDGE_MS = 4_000;

export function geminiModelOrder(primary: string | undefined): string[] {
  return [...new Set([
    primary,
    // Steady 3-6s on photos when the newer models are overloaded (measured 2026-11-18), so it goes second.
    "gemini-2.5-flash",
    "gemini-3.7-flash",
    "gemini-3.6-flash",
    "gemini-3.5-flash",
    "gemini-flash-latest",
  ])].filter((m): m is string => Boolean(m));
}

/** 2.5 models think by default; triage doesn't need it and it roughly halves their latency. */
type GeminiPayload = { generationConfig?: Record<string, unknown> } & Record<string, unknown>;

function payloadFor(model: string, payload: GeminiPayload): GeminiPayload {
  if (!model.startsWith("gemini-2.5")) return payload;
  return { ...payload, generationConfig: { ...payload.generationConfig, thinkingConfig: { thinkingBudget: 0 } } };
}

/**
 * Hedged requests: try the first model; if it fails, or hasn't answered within GEMINI_HEDGE_MS,
 * start the next one too. The first good answer wins and the rest are aborted. At most two
 * run at once, and the whole chain gives up after GEMINI_DEADLINE_MS.
 */
async function fetchWithModelFallback(payload: GeminiPayload, loggerContext: string): Promise<Response> {
  const models = geminiModelOrder(env.GEMINI_MODEL);
  const errors: Record<string, unknown>[] = [];
  const deadline = Date.now() + GEMINI_DEADLINE_MS;
  const controllers = new Set<AbortController>();

  const attempt = async (model: string): Promise<Response> => {
    const ctrl = new AbortController();
    controllers.add(ctrl);
    const timer = setTimeout(() => ctrl.abort(), Math.max(0, Math.min(deadline - Date.now(), GEMINI_ATTEMPT_MS)));
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`,
        { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payloadFor(model, payload)), signal: ctrl.signal },
      );
      if (response.ok) return response;
      const body = await response.text();
      errors.push({ model, status: response.status, body: body.slice(0, 300) });
      throw new Error(`${model} ${response.status}`);
    } catch (err) {
      if (!errors.some((e) => e.model === model)) errors.push({ model, error: err instanceof Error ? err.name : String(err) });
      logger.warn({ model, err: err instanceof Error ? err.message : err }, `${loggerContext}: ${model} failed`);
      throw err;
    } finally {
      clearTimeout(timer);
      controllers.delete(ctrl);
    }
  };

  try {
    return await new Promise<Response>((resolve, reject) => {
      let next = 0;
      let running = 0;
      let settled = false;
      let hedgeTimer: ReturnType<typeof setTimeout> | undefined;
      const launch = () => {
        clearTimeout(hedgeTimer);
        if (settled) return;
        if (next >= models.length || deadline - Date.now() < 2000) {
          if (running === 0) {
            settled = true;
            reject(new Error("exhausted"));
          }
          return;
        }
        const model = models[next++];
        running++;
        attempt(model).then(
          (res) => {
            running--;
            if (settled) return void res.body?.cancel();
            settled = true;
            clearTimeout(hedgeTimer);
            resolve(res);
          },
          () => {
            running--;
            launch();
          },
        );
        // Still waiting after the hedge delay with only one in flight: start the backup alongside.
        hedgeTimer = setTimeout(() => running < 2 && launch(), GEMINI_HEDGE_MS);
      };
      launch();
    });
  } catch {
    logger.error({ errors }, `${loggerContext}: all models failed`);
    throw new GeminiApiError(`${loggerContext}: all models failed`, { errors });
  } finally {
    for (const c of controllers) c.abort();
  }
}

export async function analyzeWasteWithGemini(
  input: AnalyzeWasteWithGeminiInput,
): Promise<GeminiWasteAnalysis> {
  if (!isGeminiConfigured()) {
    throw new GeminiApiError("GEMINI_API_KEY is not configured", null);
  }

  const parts: unknown[] = [{ text: buildPrompt(input) }];
  for (const image of input.images) {
    parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
  }

  const response = await fetchWithModelFallback(
    {
      contents: [{ role: "user", parts }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            suggestedCategory: { type: "STRING", enum: [...input.categories, "UNCERTAIN"] },
            ...(input.materials?.length
              ? { detectedMaterials: { type: "ARRAY", items: { type: "STRING", enum: input.materials.map((m) => m.key) } } }
              : {}),
            objectType: { type: "STRING" },
            visualCondition: { type: "STRING" },
            visibleDamage: { type: "STRING" },
            confidence: { type: "NUMBER" },
            aiSummary: { type: "STRING" },
            dynamicQuestions: { type: "ARRAY", items: { type: "STRING" } },
            recyclabilityLevel: { type: "STRING", enum: [...RECYCLABILITY_LEVELS] },
            recyclabilityReason: { type: "STRING" },
            preparationTip: { type: "STRING" },
            needsReview: { type: "BOOLEAN" },
            reviewReason: { type: "STRING", nullable: true },
          },
          required: ["suggestedCategory", "objectType", "visualCondition", "visibleDamage", "confidence", "aiSummary", "dynamicQuestions", "recyclabilityLevel", "recyclabilityReason", "preparationTip", "needsReview"],
        },
      },
    },
    "Gemini API request (waste analysis)"
  );

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new GeminiApiError("Gemini returned no content", data);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(text);
  } catch (err) {
    throw new GeminiApiError("Gemini returned malformed JSON", { text, err });
  }

  const parsed = geminiResponseSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new GeminiApiError("Gemini response did not match the expected schema", parsed.error.issues);
  }

  const suggestedCategory =
    parsed.data.suggestedCategory in WasteCategory
      ? (parsed.data.suggestedCategory as WasteCategory)
      : null;

  const allowed = new Set(input.materials?.map((m) => m.key) ?? []);
  return {
    suggestedCategory,
    detectedMaterials: [...new Set((parsed.data.detectedMaterials ?? []).filter((k) => allowed.has(k)))].slice(0, 6),
    objectType: parsed.data.objectType,
    visualCondition: parsed.data.visualCondition,
    visibleDamage: parsed.data.visibleDamage,
    confidence: parsed.data.confidence,
    aiSummary: parsed.data.aiSummary,
    dynamicQuestions: parsed.data.dynamicQuestions,
    recyclabilityLevel: parsed.data.recyclabilityLevel,
    recyclabilityReason: parsed.data.recyclabilityReason,
    preparationTip: parsed.data.preparationTip,
    needsReview: parsed.data.needsReview,
    reviewReason: parsed.data.reviewReason ?? null,
  };
}

export interface GeminiValueEstimation {
  estimatedScrapValue: number | null;
  estimatedValueMin: number | null;
  estimatedValueMax: number | null;
  estimatedValueBasis: string;
  environmentalImpactStatement: string | null;
  estimatedLandfillDiversionKg: number | null;
  estimatedCo2BenefitKg: number | null;
}

const valueEstimationSchema = z.object({
  estimatedScrapValue: z.number().nullable(),
  estimatedValueMin: z.number().nullable(),
  estimatedValueMax: z.number().nullable(),
  estimatedValueBasis: z.string(),
  environmentalImpactStatement: z.string().nullable(),
  estimatedLandfillDiversionKg: z.number().nullable(),
  estimatedCo2BenefitKg: z.number().nullable(),
});

function valueEstimationLanguageInstruction(language: AnalysisLanguage): string {
  if (language === "bn") {
    return "Write estimatedValueBasis and environmentalImpactStatement in natural, everyday Bengali (Bangla), the way a Bangladeshi recycling app would phrase it for a general audience, not stiff or word-for-word translated English. Keep brand names and model names/numbers in their original Latin script, and use standard Arabic numerals (0-9), not Bengali numeral glyphs.";
  }
  return "Write estimatedValueBasis and environmentalImpactStatement in clear, concise English.";
}

export async function estimateWasteValueWithGemini(
  scanContext: {
    category: string;
    objectType: string;
    visualCondition: string;
    visibleDamage: string;
  },
  userAnswers: Record<string, string>,
  marketPrices: Record<string, { min: number; max: number }>,
  language: AnalysisLanguage,
): Promise<GeminiValueEstimation> {
  if (!isGeminiConfigured()) {
    throw new GeminiApiError("GEMINI_API_KEY is not configured", null);
  }

  const prompt = [
    "You are an AI Value Estimation expert for Circuvo, a recycling platform in Bangladesh.",
    "Calculate the estimated scrap/recycling or second-hand value of an item based on its visual properties and user-provided info.",
    "IMPORTANT: Assume the local currency is Bangladeshi Taka (BDT / ৳).",
    valueEstimationLanguageInstruction(language),
    "Use the following LIVE MARKET PRICES for estimation (each category gives a min-max price-per-kg range in BDT, since real scrap prices fluctuate day to day):",
    JSON.stringify(marketPrices, null, 2),
    "",
    "Item Context:",
    `- Category: ${scanContext.category}`,
    `- Object Type: ${scanContext.objectType}`,
    `- Visual Condition: ${scanContext.visualCondition}`,
    `- Visible Damage: ${scanContext.visibleDamage}`,
    "",
    "User Provided Additional Info:",
    JSON.stringify(userAnswers, null, 2),
    "",
    "Determine:",
    "1. estimatedScrapValue: The strict scrap material value in BDT (number), calculated as the estimated raw weight of the item multiplied by a per-kg price you choose from within the category's LIVE MARKET PRICES min-max range, pick nearer the max end for clean/well-sorted material and nearer the min end for mixed/contaminated/lower-quality material. Use null if impossible to estimate.",
    "2. estimatedValueMin: The lowest estimated SECOND-HAND RESALE value in BDT (number). If the item is a functional/repairable electronic device or valuable item, DO NOT use the raw scrap price. Use your internal knowledge to estimate its real refurbished/resale value! If it's completely destroyed, this can equal the scrap value.",
    "3. estimatedValueMax: The highest estimated SECOND-HAND RESALE value in BDT (number). Use null if not applicable.",
    "4. estimatedValueBasis: A short string explaining what information this price range is based on (e.g. 'Priced as a refurbished item based on visual working condition, rather than raw scrap weight').",
    "5. environmentalImpactStatement: A qualitative statement explaining the environmental benefit (e.g. 'Potential resource recovery', 'Material recovery benefit') if exact weight is unknown. Or summarize the benefit if known.",
    "6. estimatedLandfillDiversionKg: The estimated weight in kg diverted from landfill (number). Use null if quantity/weight cannot be reasonably estimated or wasn't provided.",
    "7. estimatedCo2BenefitKg: Always null. Circuvo does not publish carbon estimates.",
    "",
    valueEstimationLanguageInstruction(language),
    "",
    "Respond ONLY with a valid JSON object matching the requested fields."
  ].join("\n");

  const response = await fetchWithModelFallback(
    {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            estimatedScrapValue: { type: "NUMBER", nullable: true },
            estimatedValueMin: { type: "NUMBER", nullable: true },
            estimatedValueMax: { type: "NUMBER", nullable: true },
            estimatedValueBasis: { type: "STRING" },
            environmentalImpactStatement: { type: "STRING", nullable: true },
            estimatedLandfillDiversionKg: { type: "NUMBER", nullable: true },
            estimatedCo2BenefitKg: { type: "NUMBER", nullable: true },
          },
          required: ["estimatedScrapValue", "estimatedValueMin", "estimatedValueMax", "estimatedValueBasis", "environmentalImpactStatement", "estimatedLandfillDiversionKg", "estimatedCo2BenefitKg"],
        },
      },
    },
    "Gemini API request (value estimation)"
  );

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new GeminiApiError("Gemini returned no content", data);
  }

  const parsedJson = JSON.parse(text);
  const parsed = valueEstimationSchema.safeParse(parsedJson);
  
  if (!parsed.success) {
    throw new GeminiApiError("Gemini response did not match the expected schema", parsed.error.issues);
  }

  return parsed.data;
}
