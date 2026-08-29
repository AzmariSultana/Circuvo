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
  language: AnalysisLanguage;
}

function languageInstruction(language: AnalysisLanguage): string {
  if (language === "bn") {
    return [
      "Write every free-text field (visualCondition, visibleDamage, aiSummary, dynamicQuestions, recyclabilityReason, preparationTip, reviewReason, estimatedValueBasis, environmentalImpactStatement) in natural, everyday Bengali (Bangla), the way a Bangladeshi recycling app would phrase it for a general audience — not stiff, overly literary, or word-for-word translated English.",
      "Use standard Arabic numerals (0-9) for any numbers, not Bengali numeral glyphs.",
      "Exception 1: objectType must always be written entirely in English (e.g. 'Icy Pro Metal Water Bottle'), never in Bengali and never a mix of English and Bengali words — this is a product name, not a sentence to translate.",
      "Exception 2: suggestedCategory and recyclabilityLevel are machine-read fields — always return them as exactly one of the given English enum values, never translated.",
    ].join(" ");
  }
  return "Write every text field in clear, concise English.";
}

export interface GeminiWasteAnalysis {
  suggestedCategory: WasteCategory | null;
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

const MAX_DETECTED_ITEMS = 8;

const multiItemResponseSchema = z.object({
  items: z.array(geminiResponseSchema).max(MAX_DETECTED_ITEMS),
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
    `User-provided description: ${input.description?.trim() || "(none provided)"}`,
    "",
    "Determine:",
    "1. suggestedCategory: Which single predefined category it best fits, judged by the item's dominant/primary material. Almost every real-world object is technically made of more than one material (a chair has metal, foam, and fabric) — that alone is NOT a reason to avoid picking a category. Use OTHER for genuinely mixed-material items where no single material dominates. Only respond \"UNCERTAIN\" if you cannot tell what the item even is.",
    "2. objectType: A precise, highly specific human-readable name of the exact object. For a recognizable manufactured product (electronics, appliances, footwear, furniture, etc.), identify the exact brand, model, AND generation/variant using every visible clue — logos, camera/button layout, screen notch or Dynamic Island, port types, color, shape, printed model text — e.g. 'Apple iPhone 14 Pro Max' rather than just 'Smartphone' or even just 'iPhone', or 'Apple MacBook Pro 14-inch (M2)' rather than just 'Laptop'. Make your best specific guess even if you can't be fully certain of the exact generation — a specific guess is far more useful than a generic label, and you can reflect any added uncertainty in the confidence score rather than falling back to a vague name. Only use a generic description (e.g. 'White Ceramic Coffee Mug') when there is genuinely no visible brand/model indicator. Do not be overly generic. Always in English, regardless of what language the other fields are written in.",
    "3. visualCondition: Its condition based ONLY on what is visible (e.g., 'New/almost new', 'Used', 'Heavily used', 'Damaged', 'Severely damaged', 'Unclear').",
    "4. visibleDamage: Describe any visible damage (e.g., 'Cracked screen', 'Rust', 'None visible', 'Unable to determine').",
    "5. confidence: A confidence score from 0 to 1 for this visual classification.",
    "6. aiSummary: A 1-2 sentence summary explaining the AI's reasoning for this categorization.",
    "7. dynamicQuestions: An array of strings. If you need more info to estimate its value, recyclability, OR its total weight/quantity (for environmental impact estimation), list those questions here. Make them specific to the objectType. Limit to 1-3 questions. Examples: 'What is the approximate weight in kg?', 'How long was this item used?'.",
    "8. recyclabilityLevel: 'Highly Recyclable', 'Recyclable', 'Partially Recyclable', 'Difficult to Recycle', 'Not Currently Recyclable', or 'Unknown'.",
    "9. recyclabilityReason: A short explanation for the chosen recyclability level.",
    "10. preparationTip: A short actionable tip on how the user should prepare this item for recycling/disposal.",
    "11. needsReview: Whether this submission needs human (admin) review. Set to true if the item appears to be a living animal, a person, a landscape, or otherwise completely unrelated to waste/recycling, OR if confidence is low (<0.5).",
    "12. reviewReason: If needsReview is true, explain why; otherwise null.",
    "",
    languageInstruction(input.language),
    "",
    "Respond ONLY with a valid JSON object matching the requested schema."
  ];
  return lines.join("\n");
}

async function fetchWithModelFallback(
  payload: any,
  loggerContext: string
): Promise<Response> {
  const modelsToTry = [...new Set([
    env.GEMINI_MODEL,
    "gemini-3.7-flash",
    "gemini-3.6-flash",
    "gemini-3.5-flash",
    "gemini-flash-latest",
    "gemini-2.5-flash",
  ])].filter(Boolean);
  
  let response: Response | undefined;
  const errors: any[] = [];

  for (const model of modelsToTry) {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );

    if (response.ok) {
      return response;
    }
    
    const status = response.status;
    const body = await response.text();
    errors.push({ model, status, body });
    logger.warn({ status, body, model }, `${loggerContext}: request failed for ${model}, trying next...`);
  }

  logger.error({ errors }, `${loggerContext}: all models failed`);
  throw new GeminiApiError(`${loggerContext}: all models failed`, { errors });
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

  return {
    suggestedCategory,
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

function buildMultiItemPrompt(input: AnalyzeWasteWithGeminiInput): string {
  const lines = [
    "You are a waste triage assistant for a recycling logistics platform in Bangladesh.",
    "Analyze the submitted photo(s) and description below. The photo(s) may contain MULTIPLE distinct physical items, not just one.",
    "",
    "CRITICAL: Identify EVERY visually distinct, separable, individually-handleable physical item in the frame — up to 8 items. Do NOT select only the most prominent or most obviously 'waste' item. For example, if you see a laptop, a phone, and a bottle, return three separate entries, not one, even if only the bottle looks like obvious trash.",
    "Item boundary rules: a bottle and its cap count as ONE item. A container and the liquid/product inside it count as ONE item. A laptop and a separate, detached charger cable count as TWO items only if the cable is visibly not plugged in / physically separate — otherwise count them as ONE item. Ignore the background/surface/wall itself; only list discrete objects.",
    "",
    languageInstruction(input.language),
    "",
    `Predefined waste categories: ${input.categories.join(", ")}.`,
    "",
    `User-provided description: ${input.description?.trim() || "(none provided)"}`,
    "",
    "For EACH item you identify, determine:",
    "1. suggestedCategory: Which single predefined category it best fits, judged by the item's dominant/primary material. Almost every real-world object is technically made of more than one material (a chair has metal, foam, and fabric) — that alone is NOT a reason to avoid picking a category. Use OTHER for genuinely mixed-material items where no single material dominates. Only respond \"UNCERTAIN\" if you cannot tell what the item even is.",
    "2. objectType: A precise, highly specific human-readable name of the exact object. For a recognizable manufactured product (electronics, appliances, footwear, furniture, etc.), identify the exact brand, model, AND generation/variant using every visible clue — logos, camera/button layout, screen notch or Dynamic Island, port types, color, shape, printed model text — e.g. 'Apple iPhone 14 Pro Max' rather than just 'Smartphone' or even just 'iPhone', or 'Apple MacBook Pro 14-inch (M2)' rather than just 'Laptop'. Make your best specific guess even if you can't be fully certain of the exact generation — a specific guess is far more useful than a generic label, and you can reflect any added uncertainty in the confidence score rather than falling back to a vague name. Only use a generic description (e.g. 'White Ceramic Coffee Mug') when there is genuinely no visible brand/model indicator. Do not be overly generic. Always in English, regardless of what language the other fields are written in.",
    "3. visualCondition: Its condition based ONLY on what is visible (e.g., 'New/almost new', 'Used', 'Heavily used', 'Damaged', 'Severely damaged', 'Unclear').",
    "4. visibleDamage: Describe any visible damage (e.g., 'Cracked screen', 'Rust', 'None visible', 'Unable to determine').",
    "5. confidence: A confidence score from 0 to 1 for this visual classification.",
    "6. aiSummary: A 1-2 sentence summary explaining the AI's reasoning for this categorization.",
    "7. dynamicQuestions: An array of strings. If you need more info to estimate its value, recyclability, OR its total weight/quantity (for environmental impact estimation), list those questions here. Make them specific to the objectType. Limit to 1-3 questions. Examples: 'What is the approximate weight in kg?', 'How long was this item used?'.",
    "8. recyclabilityLevel: 'Highly Recyclable', 'Recyclable', 'Partially Recyclable', 'Difficult to Recycle', 'Not Currently Recyclable', or 'Unknown'.",
    "9. recyclabilityReason: A short explanation for the chosen recyclability level.",
    "10. preparationTip: A short actionable tip on how the user should prepare this item for recycling/disposal.",
    "11. needsReview: Whether this specific item needs human (admin) review. Set to true if the item appears to be a living animal, a person, a landscape, or otherwise completely unrelated to waste/recycling, OR if confidence is low (<0.5).",
    "12. reviewReason: If needsReview is true, explain why; otherwise null.",
    "",
    languageInstruction(input.language),
    "",
    "Respond ONLY with a valid JSON object matching the requested schema, with one entry per detected item in the \"items\" array."
  ];
  return lines.join("\n");
}

export async function analyzeMultipleWasteItemsWithGemini(
  input: AnalyzeWasteWithGeminiInput,
): Promise<GeminiWasteAnalysis[]> {
  if (!isGeminiConfigured()) {
    throw new GeminiApiError("GEMINI_API_KEY is not configured", null);
  }

  const parts: unknown[] = [{ text: buildMultiItemPrompt(input) }];
  for (const image of input.images) {
    parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
  }

  const itemSchema = {
    type: "OBJECT",
    properties: {
      suggestedCategory: { type: "STRING", enum: [...input.categories, "UNCERTAIN"] },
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
  };

  const response = await fetchWithModelFallback(
    {
      contents: [{ role: "user", parts }],
      generationConfig: {
        responseMimeType: "application/json",
        maxOutputTokens: 8192,
        responseSchema: {
          type: "OBJECT",
          properties: {
            items: { type: "ARRAY", maxItems: MAX_DETECTED_ITEMS, items: itemSchema },
          },
          required: ["items"],
        },
      },
    },
    "Gemini API request (multi-item waste analysis)"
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

  const parsed = multiItemResponseSchema.safeParse(parsedJson);
  if (!parsed.success) {
    throw new GeminiApiError("Gemini response did not match the expected schema", parsed.error.issues);
  }

  return parsed.data.items.map((item) => {
    const suggestedCategory =
      item.suggestedCategory in WasteCategory ? (item.suggestedCategory as WasteCategory) : null;

    return {
      suggestedCategory,
      objectType: item.objectType,
      visualCondition: item.visualCondition,
      visibleDamage: item.visibleDamage,
      confidence: item.confidence,
      aiSummary: item.aiSummary,
      dynamicQuestions: item.dynamicQuestions,
      recyclabilityLevel: item.recyclabilityLevel,
      recyclabilityReason: item.recyclabilityReason,
      preparationTip: item.preparationTip,
      needsReview: item.needsReview,
      reviewReason: item.reviewReason ?? null,
    };
  });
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
    return "Write estimatedValueBasis and environmentalImpactStatement in natural, everyday Bengali (Bangla), the way a Bangladeshi recycling app would phrase it for a general audience — not stiff or word-for-word translated English. Keep brand names and model names/numbers in their original Latin script, and use standard Arabic numerals (0-9), not Bengali numeral glyphs.";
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
    "1. estimatedScrapValue: The strict scrap material value in BDT (number), calculated as the estimated raw weight of the item multiplied by a per-kg price you choose from within the category's LIVE MARKET PRICES min-max range — pick nearer the max end for clean/well-sorted material and nearer the min end for mixed/contaminated/lower-quality material. Use null if impossible to estimate.",
    "2. estimatedValueMin: The lowest estimated SECOND-HAND RESALE value in BDT (number). If the item is a functional/repairable electronic device or valuable item, DO NOT use the raw scrap price. Use your internal knowledge to estimate its real refurbished/resale value! If it's completely destroyed, this can equal the scrap value.",
    "3. estimatedValueMax: The highest estimated SECOND-HAND RESALE value in BDT (number). Use null if not applicable.",
    "4. estimatedValueBasis: A short string explaining what information this price range is based on (e.g. 'Priced as a refurbished item based on visual working condition, rather than raw scrap weight').",
    "5. environmentalImpactStatement: A qualitative statement explaining the environmental benefit (e.g. 'Potential resource recovery', 'Material recovery benefit') if exact weight is unknown. Or summarize the benefit if known.",
    "6. estimatedLandfillDiversionKg: The estimated weight in kg diverted from landfill (number). Use null if quantity/weight cannot be reasonably estimated or wasn't provided.",
    "7. estimatedCo2BenefitKg: The estimated CO2 equivalent savings in kg (number) based on standard material impact factors. Use null if quantity/weight is unknown.",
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
