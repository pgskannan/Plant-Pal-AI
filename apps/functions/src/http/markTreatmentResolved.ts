import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../lib/admin";

interface MarkResolvedRequest {
  plantId: string;
  treatmentId: string;
  followUpScanId?: string;
}

// FR-FIX-5: mark an issue resolved, optionally linking a follow-up confirmation scan,
// and roll the plant's currentStatus back to "healthy" if this was its only active
// treatment.
export const markTreatmentResolved = onCall<MarkResolvedRequest>({ cors: true }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in required.");

  const { plantId, treatmentId, followUpScanId } = request.data;
  const treatmentRef = db.doc(`users/${uid}/plants/${plantId}/treatments/${treatmentId}`);
  const treatmentSnap = await treatmentRef.get();
  if (!treatmentSnap.exists) throw new HttpsError("not-found", "Treatment not found.");

  await treatmentRef.update({
    status: "resolved",
    resolvedAt: FieldValue.serverTimestamp()
  });

  if (followUpScanId) {
    await db.collection(`users/${uid}/plants/${plantId}/journalEntries`).add({
      type: "scan",
      text: "Follow-up scan confirming recovery.",
      photoUrl: null,
      scanId: followUpScanId,
      createdAt: FieldValue.serverTimestamp()
    });
  }

  const remainingActive = await db
    .collection(`users/${uid}/plants/${plantId}/treatments`)
    .where("status", "==", "active")
    .limit(1)
    .get();

  if (remainingActive.empty) {
    await db.doc(`users/${uid}/plants/${plantId}`).update({ currentStatus: "healthy" });
  }

  return { ok: true as const };
});
