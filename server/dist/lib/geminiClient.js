"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GeminiApiError = void 0;
exports.isGeminiConfigured = isGeminiConfigured;
exports.analyzeWasteWithGemini = analyzeWasteWithGemini;
exports.estimateWasteValueWithGemini = estimateWasteValueWithGemini;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const env_1 = require("./env");
const logger_1 = require("./logger");
class GeminiApiError extends Error {
    constructor(message, details) {
        super(message);
        this.details = details;
        this.name = "GeminiApiError";
    }
}
exports.GeminiApiError = GeminiApiError;
function isGeminiConfigured() {
    return Boolean(env_1.env.GEMINI_API_KEY);
}
const geminiResponseSchema = zod_1.z.object({
    suggestedCategory: zod_1.z.string(),
    objectType: zod_1.z.string(),
    visualCondition: zod_1.z.string(),
    visibleDamage: zod_1.z.string(),
    confidence: zod_1.z.number().min(0).max(1),
    aiSummary: zod_1.z.string(),
    dynamicQuestions: zod_1.z.array(zod_1.z.string()),
    recyclabilityLevel: zod_1.z.string(),
    recyclabilityReason: zod_1.z.string(),
    preparationTip: zod_1.z.string(),
    needsReview: zod_1.z.boolean(),
    reviewReason: zod_1.z.string().nullable().optional(),
});
function buildPrompt(input) {
    const lines = [
        "You are a waste triage assistant for a recycling logistics platform in Bangladesh.",
        "Analyze the submitted item using the photo(s) and description below.",
        "",
        `Predefined waste categories: ${input.categories.join(", ")}.`,
        "",
        `User-provided description: ${input.description?.trim() || "(none provided)"}`,
    ];
    if (input.visionLabels && input.visionLabels.length > 0) {
        lines.push(`Automated image labels (for reference only, may be imprecise): ${input.visionLabels
            .map((l) => `${l.description} (${Math.round(l.score * 100)}%)`)
            .join(", ")}`);
    }
    lines.push("", "Determine:", "1. suggestedCategory: Which single predefined category it best fits, judged by the item's dominant/primary material. Almost every real-world object is technically made of more than one material (a chair has metal, foam, and fabric) — that alone is NOT a reason to avoid picking a category. Use OTHER for genuinely mixed-material items where no single material dominates. Only respond \"UNCERTAIN\" if you cannot tell what the item even is.", "2. objectType: A precise, highly specific human-readable name of the exact object (e.g., 'Deodorant Spray Bottle' instead of just 'Aerosol Spray Bottle', 'Apple iPhone 12' instead of just 'Smartphone'). Do not be overly generic.", "3. visualCondition: Its condition based ONLY on what is visible (e.g., 'New/almost new', 'Used', 'Heavily used', 'Damaged', 'Severely damaged', 'Unclear').", "4. visibleDamage: Describe any visible damage (e.g., 'Cracked screen', 'Rust', 'None visible', 'Unable to determine').", "5. confidence: A confidence score from 0 to 1 for this visual classification.", "6. aiSummary: A 1-2 sentence summary explaining the AI's reasoning for this categorization.", "7. dynamicQuestions: An array of strings. If you need more info to estimate its value, recyclability, OR its total weight/quantity (for environmental impact estimation), list those questions here. Make them specific to the objectType. Limit to 1-3 questions. Examples: 'What is the approximate weight in kg?', 'How long was this item used?'.", "8. recyclabilityLevel: 'Highly Recyclable', 'Recyclable', 'Partially Recyclable', 'Difficult to Recycle', 'Not Currently Recyclable', or 'Unknown'.", "9. recyclabilityReason: A short explanation for the chosen recyclability level.", "10. preparationTip: A short actionable tip on how the user should prepare this item for recycling/disposal.", "11. needsReview: Whether this submission needs human (admin) review. Set to true if the item appears to be a living animal, a person, a landscape, or otherwise completely unrelated to waste/recycling, OR if confidence is low (<0.5).", "12. reviewReason: If needsReview is true, explain why; otherwise null.", "", "Respond ONLY with a valid JSON object matching the requested schema.");
    return lines.join("\n");
}
async function fetchWithModelFallback(payload, loggerContext) {
    const modelsToTry = [...new Set([
            env_1.env.GEMINI_MODEL,
            "gemini-1.5-flash",
            "gemini-1.5-pro",
            "gemini-1.0-pro"
        ])];
    let response;
    let lastErrorBody = "";
    let lastStatus = 500;
    for (const model of modelsToTry) {
        response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env_1.env.GEMINI_API_KEY}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        if (response.ok) {
            return response;
        }
        lastStatus = response.status;
        lastErrorBody = await response.text();
        logger_1.logger.warn({ status: lastStatus, body: lastErrorBody, model }, `${loggerContext}: request failed, trying next model...`);
    }
    logger_1.logger.error({ status: lastStatus, body: lastErrorBody }, `${loggerContext}: all models failed`);
    throw new GeminiApiError(`${loggerContext}: all models failed`, { status: lastStatus, body: lastErrorBody });
}
async function analyzeWasteWithGemini(input) {
    if (!isGeminiConfigured()) {
        throw new GeminiApiError("GEMINI_API_KEY is not configured", null);
    }
    const parts = [{ text: buildPrompt(input) }];
    for (const image of input.images) {
        parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
    }
    const response = await fetchWithModelFallback({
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
                    recyclabilityLevel: { type: "STRING" },
                    recyclabilityReason: { type: "STRING" },
                    preparationTip: { type: "STRING" },
                    needsReview: { type: "BOOLEAN" },
                    reviewReason: { type: "STRING", nullable: true },
                },
                required: ["suggestedCategory", "objectType", "visualCondition", "visibleDamage", "confidence", "aiSummary", "dynamicQuestions", "recyclabilityLevel", "recyclabilityReason", "preparationTip", "needsReview"],
            },
        },
    }, "Gemini API request (waste analysis)");
    const data = (await response.json());
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
        throw new GeminiApiError("Gemini returned no content", data);
    }
    let parsedJson;
    try {
        parsedJson = JSON.parse(text);
    }
    catch (err) {
        throw new GeminiApiError("Gemini returned malformed JSON", { text, err });
    }
    const parsed = geminiResponseSchema.safeParse(parsedJson);
    if (!parsed.success) {
        throw new GeminiApiError("Gemini response did not match the expected schema", parsed.error.issues);
    }
    const suggestedCategory = parsed.data.suggestedCategory in client_1.WasteCategory
        ? parsed.data.suggestedCategory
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
const valueEstimationSchema = zod_1.z.object({
    estimatedScrapValue: zod_1.z.number().nullable(),
    estimatedValueMin: zod_1.z.number().nullable(),
    estimatedValueMax: zod_1.z.number().nullable(),
    estimatedValueBasis: zod_1.z.string(),
    environmentalImpactStatement: zod_1.z.string().nullable(),
    estimatedLandfillDiversionKg: zod_1.z.number().nullable(),
    estimatedCo2BenefitKg: zod_1.z.number().nullable(),
});
async function estimateWasteValueWithGemini(scanContext, userAnswers, marketPrices) {
    if (!isGeminiConfigured()) {
        throw new GeminiApiError("GEMINI_API_KEY is not configured", null);
    }
    const prompt = [
        "You are an AI Value Estimation expert for Circuvo, a recycling platform in Bangladesh.",
        "Calculate the estimated scrap/recycling or second-hand value of an item based on its visual properties and user-provided info.",
        "IMPORTANT: Assume the local currency is Bangladeshi Taka (BDT / ৳).",
        "Use the following LIVE MARKET PRICES for estimation (price per kg in BDT):",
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
        "1. estimatedScrapValue: The strict scrap material value in BDT (number) calculated directly using the provided LIVE MARKET PRICES multiplied by the estimated raw weight of the item. Use null if impossible to estimate.",
        "2. estimatedValueMin: The lowest estimated SECOND-HAND RESALE value in BDT (number). If the item is a functional/repairable electronic device or valuable item, DO NOT use the raw scrap price. Use your internal knowledge to estimate its real refurbished/resale value! If it's completely destroyed, this can equal the scrap value.",
        "3. estimatedValueMax: The highest estimated SECOND-HAND RESALE value in BDT (number). Use null if not applicable.",
        "4. estimatedValueBasis: A short string explaining what information this price range is based on (e.g. 'Priced as a refurbished item based on visual working condition, rather than raw scrap weight').",
        "5. environmentalImpactStatement: A qualitative statement explaining the environmental benefit (e.g. 'Potential resource recovery', 'Material recovery benefit') if exact weight is unknown. Or summarize the benefit if known.",
        "6. estimatedLandfillDiversionKg: The estimated weight in kg diverted from landfill (number). Use null if quantity/weight cannot be reasonably estimated or wasn't provided.",
        "7. estimatedCo2BenefitKg: The estimated CO2 equivalent savings in kg (number) based on standard material impact factors. Use null if quantity/weight is unknown.",
        "",
        "Respond ONLY with a valid JSON object matching the requested fields."
    ].join("\n");
    const response = await fetchWithModelFallback({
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
    }, "Gemini API request (value estimation)");
    const data = (await response.json());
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
