import { VertexAI } from "@google-cloud/vertexai";
import { defineString } from "firebase-functions/params";
import type { GeminiPlantAnalysis } from "../lib/types";

// These are deploy-time configurable via `firebase functions:config` / .env files
// (see apps/functions/.env.example). Defaults are sensible starting points, not
// guarantees — confirm current model availability/pricing in the Vertex AI Model
// Garden for your project before relying on them in production; Google periodically
// retires older Gemini model versions.
export const VERTEX_LOCATION = defineString("VERTEX_LOCATION", { default: "us-central1" });
export const GEMINI_MODEL = defineString("GEMINI_MODEL", { default: "gemini-2.5-flash" });
export const IDENTIFICATION_CONFIDENCE_THRESHOLD = 0.6;

const PROMPT = `You are a horticulture expert analyzing a photo of a plant for a home gardening app.

Look carefully at the image and respond with ONLY a single JSON object (no markdown fences, no
prose before or after) matching exactly this shape:

{
  "species": { "common": string, "scientific": string, "confidence": number between 0 and 1 },
  "alternatives": [ { "common": string, "scientific": string, "confidence": number }, ... up to 3 ],
  "issueCategory": one of "healthy" | "disease" | "pest" | "nutrient_deficiency" | "watering" | "light_stress" | "unknown",
  "diagnosisSummary": string (1-2 plain-language sentences a home gardener can understand),
  "diagnosisEvidence": string (what visual signs led to this conclusion, e.g. "yellowing leaf margins, brown leaf tips"),
  "diagnosisConfidence": number between 0 and 1,
  "treatmentSteps": string[] (ordered, actionable steps; empty array if issueCategory is "healthy"),
  "treatmentMaterials": string[] (common materials/products needed; empty array if none needed),
  "estimatedRecoveryDaysMin": integer,
  "estimatedRecoveryDaysMax": integer
}

Rules:
- If you cannot identify the species with reasonable confidence, still return your best guess but
  set a low confidence score rather than omitting fields.
- If the plant looks healthy, set issueCategory to "healthy", leave treatmentSteps/materials as
  empty arrays, and set both recovery day estimates to 0.
- Be conservative with confidence scores — only use above 0.85 when you are highly certain.
- Do not recommend a specific paid brand or product by name.`;

export async function analyzeImageWithGemini(imageBytes: Buffer, mimeType: string): Promise<GeminiPlantAnalysis> {
  const vertexAI = new VertexAI({
    project: process.env.GCLOUD_PROJECT,
    location: VERTEX_LOCATION.value()
  });

  const model = vertexAI.getGenerativeModel({
    model: GEMINI_MODEL.value(),
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.2,
      maxOutputTokens: 1024
    }
  });

  const result = await model.generateContent({
    contents: [
      {
        role: "user",
        parts: [
          { text: PROMPT },
          { inlineData: { mimeType, data: imageBytes.toString("base64") } }
        ]
      }
    ]
  });

  const text = result.response.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini returned an empty response");
  }

  let parsed: GeminiPlantAnalysis;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`Gemini response was not valid JSON: ${text.slice(0, 200)}`);
  }
  return parsed;
}
