import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../lib/admin";

interface CreateScanRequest {
  storagePath: string;
  plantId: string | null;
}

// FR-CAP-6: create the Firestore scan record referencing an already-uploaded image.
// The client uploads to Storage first (path scoped to their own uid, enforced by
// storage.rules), then calls this to kick off server-side processing. Using a
// callable (rather than a direct client-side Firestore write) means we can validate
// plant ownership here before the onScanCreated trigger spends a Gemini call on it.
export const createScan = onCall<CreateScanRequest>({ cors: true }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in required.");

  const { storagePath, plantId } = request.data;
  if (!storagePath || !storagePath.startsWith(`users/${uid}/scans/`)) {
    throw new HttpsError("invalid-argument", "storagePath must point to your own scans folder.");
  }

  if (plantId) {
    const plantSnap = await db.doc(`users/${uid}/plants/${plantId}`).get();
    if (!plantSnap.exists) {
      throw new HttpsError("not-found", "That plant doesn't exist.");
    }
  }

  const scanRef = await db.collection("scans").add({
    ownerId: uid,
    plantId: plantId ?? null,
    // Filled in by the onScanCreated trigger with a signed, browser-viewable URL
    // once processing starts — storagePath is the canonical reference until then.
    imageUrl: null,
    storagePath,
    status: "pending",
    identification: null,
    diagnosis: null,
    treatment: null,
    createdAt: FieldValue.serverTimestamp(),
    completedAt: null
  });

  return { scanId: scanRef.id };
});
