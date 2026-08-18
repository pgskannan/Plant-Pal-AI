import { onCall, HttpsError } from "firebase-functions/v2/https";
import { db } from "../lib/admin";

interface CorrectSpeciesRequest {
  scanId: string;
  common: string;
  scientific: string;
}

// FR-ID-5: user can correct/confirm the identified species; correction is stored
// for future model evaluation (the `source: "user_corrected"` flag is what a later
// accuracy-tracking job would filter on).
export const correctSpecies = onCall<CorrectSpeciesRequest>({ cors: true }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in required.");

  const { scanId, common, scientific } = request.data;
  if (!scanId || !common || !scientific) {
    throw new HttpsError("invalid-argument", "scanId, common, and scientific are required.");
  }

  const scanRef = db.doc(`scans/${scanId}`);
  const scanSnap = await scanRef.get();
  if (!scanSnap.exists || scanSnap.data()?.ownerId !== uid) {
    throw new HttpsError("permission-denied", "Not your scan.");
  }

  await scanRef.update({
    identification: {
      species: { common, scientific },
      confidence: 1,
      alternatives: [],
      source: "user_corrected"
    }
  });

  const plantId = scanSnap.data()?.plantId;
  if (plantId) {
    await db.doc(`users/${uid}/plants/${plantId}`).update({
      species: { common, scientific }
    });
  }

  return { ok: true as const };
});
