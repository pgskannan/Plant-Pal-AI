import type { IdentificationResult } from "../lib/types";

// FR-ID-4: optional secondary species check invoked only when Gemini's confidence
// is below IDENTIFICATION_CONFIDENCE_THRESHOLD (see geminiClient.ts).
//
// This is a STUB. Wire it up to a real specialist plant-ID API (a Pl@ntNet-style
// service is a common choice) before relying on it — see README "Open decision:
// fallback plant-ID provider". Until then it always returns null, which just means
// the app falls back to Gemini's own (lower-confidence) answer, which is a
// reasonable and cheaper default for an MVP.


export async function identifyWithFallbackApi(
  _imageBytes: Buffer,
  _mimeType: string
): Promise<IdentificationResult | null> {
  const apiKey = process.env.FALLBACK_PLANT_ID_API_KEY;
  if (!apiKey) {
    return null;
  }

  // TODO: implement the actual HTTP call to your chosen fallback provider, e.g.:
  //
  //   const res = await fetch("https://my-plant-id-provider.example.com/v1/identify", {
  //     method: "POST",
  //     headers: { Authorization: `Bearer ${apiKey}` },
  //     body: buildMultipartBody(_imageBytes, _mimeType)
  //   });
  //   const data = await res.json();
  //   return mapProviderResponseToIdentificationResult(data);
  //
  // Left unimplemented deliberately — see README for why.
  return null;
}
