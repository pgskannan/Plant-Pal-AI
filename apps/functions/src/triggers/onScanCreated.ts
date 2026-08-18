import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { db, storage } from "../lib/admin";
import { analyzeImageWithGemini, IDENTIFICATION_CONFIDENCE_THRESHOLD } from "../ai/geminiClient";
import { identifyWithFallbackApi } from "../ai/fallbackPlantId";
import type { DiagnosisResult, IdentificationResult, TreatmentPlan } from "../lib/types";

const SIGNED_URL_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000; // 7 days — see README caveat

// This is the heart of the app: FR-ID-1..6, FR-DX-1..5, FR-FIX-1..4 all happen here.
// Triggered by createScan.ts writing a `scans/{scanId}` doc with status "pending".
export const onScanCreated = onDocumentCreated(
  { document: "scans/{scanId}", timeoutSeconds: 60, memory: "512MiB" },
  async (event) => {
    const snap = event.data;
    if (!snap) return;
    const scan = snap.data();
    if (scan.status !== "pending") return; // guard against re-fires

    const scanRef = snap.ref;
    await scanRef.update({ status: "processing" });

    try {
      const bucket = storage.bucket();
      const file = bucket.file(scan.storagePath);
      const [exists] = await file.exists();
      if (!exists) throw new Error(`Uploaded image not found at ${scan.storagePath}`);

      const [imageBytes] = await file.download();
      const [metadata] = await file.getMetadata();
      const mimeType = metadata.contentType ?? "image/jpeg";

      const [signedUrl] = await file.getSignedUrl({
        action: "read",
        expires: Date.now() + SIGNED_URL_EXPIRY_MS
      });

      const analysis = await analyzeImageWithGemini(imageBytes, mimeType);

      let identification: IdentificationResult = {
        species: {
          common: analysis.species.common,
          scientific: analysis.species.scientific
        },
        confidence: analysis.species.confidence,
        alternatives: analysis.alternatives ?? [],
        source: "gemini"
      };

      // FR-ID-4: fall back to a specialist API when Gemini's confidence is low.
      if (identification.confidence < IDENTIFICATION_CONFIDENCE_THRESHOLD) {
        const fallback = await identifyWithFallbackApi(imageBytes, mimeType).catch(() => null);
        if (fallback) identification = fallback;
      }

      const diagnosis: DiagnosisResult = {
        issueCategory: analysis.issueCategory,
        summary: analysis.diagnosisSummary,
        evidence: analysis.diagnosisEvidence,
        confidence: analysis.diagnosisConfidence
      };

      const treatment: TreatmentPlan = {
        steps: analysis.treatmentSteps ?? [],
        materials: analysis.treatmentMaterials ?? [],
        estimatedRecoveryDays: {
          min: analysis.estimatedRecoveryDaysMin ?? 0,
          max: analysis.estimatedRecoveryDaysMax ?? 0
        }
      };

      await scanRef.update({
        status: "complete",
        imageUrl: signedUrl,
        identification,
        diagnosis,
        treatment,
        completedAt: FieldValue.serverTimestamp()
      });

      await applyResultToPlant(scan.ownerId, scan.plantId, snap.id, signedUrl, identification, diagnosis, treatment);
      await notifyUser(scan.ownerId, "scan_complete", "Your scan is ready", identificationSummary(identification, diagnosis), snap.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error during diagnosis.";
      // eslint-disable-next-line no-console
      console.error(`onScanCreated failed for scan ${snap.id}:`, err);
      await scanRef.update({ status: "failed", errorMessage: message, completedAt: FieldValue.serverTimestamp() });
      await notifyUser(scan.ownerId, "scan_complete", "Scan failed", "We couldn't analyze that photo — please try again.", snap.id);
    }
  }
);

function identificationSummary(identification: IdentificationResult, diagnosis: DiagnosisResult): string {
  const status = diagnosis.issueCategory === "healthy" ? "looking healthy" : diagnosis.summary;
  return `${identification.species.common}: ${status}`;
}

async function applyResultToPlant(
  ownerId: string,
  plantId: string | null,
  scanId: string,
  imageUrl: string,
  identification: IdentificationResult,
  diagnosis: DiagnosisResult,
  treatment: TreatmentPlan
) {
  const currentStatus = diagnosis.issueCategory === "healthy" ? "healthy" : "needs_attention";
  let resolvedPlantId = plantId;

  if (!resolvedPlantId) {
    // FR-DASH: first scan of a plant creates it automatically.
    const plantRef = await db.collection(`users/${ownerId}/plants`).add({
      ownerId,
      nickname: identification.species.common,
      species: identification.species,
      gardenId: null,
      coverPhotoUrl: imageUrl,
      currentStatus,
      createdAt: FieldValue.serverTimestamp(),
      lastScanAt: FieldValue.serverTimestamp()
    });
    resolvedPlantId = plantRef.id;
    await db.doc(`scans/${scanId}`).update({ plantId: resolvedPlantId });
  } else {
    await db.doc(`users/${ownerId}/plants/${resolvedPlantId}`).update({
      species: identification.species,
      coverPhotoUrl: imageUrl,
      currentStatus,
      lastScanAt: FieldValue.serverTimestamp()
    });
  }

  // FR-JRN-1: every scan becomes a journal entry.
  await db.collection(`users/${ownerId}/plants/${resolvedPlantId}/journalEntries`).add({
    type: "scan",
    text: diagnosis.summary,
    photoUrl: imageUrl,
    scanId,
    createdAt: FieldValue.serverTimestamp()
  });

  // FR-FIX-4: an active issue gets a treatment record the user can track/resolve.
  if (diagnosis.issueCategory !== "healthy" && treatment.steps.length > 0) {
    await db.collection(`users/${ownerId}/plants/${resolvedPlantId}/treatments`).add({
      issue: diagnosis.summary,
      steps: treatment.steps,
      estimatedDays: treatment.estimatedRecoveryDays,
      status: "active",
      startedAt: FieldValue.serverTimestamp(),
      resolvedAt: null
    });
  }
}

async function notifyUser(uid: string, type: string, title: string, body: string, relatedId: string) {
  await db.collection(`users/${uid}/notifications`).add({
    type,
    title,
    body,
    read: false,
    createdAt: FieldValue.serverTimestamp(),
    relatedId
  });
  // Push delivery (FR-NOTIF-2) happens via the FCM tokens stored on the user doc;
  // kept as a best-effort side effect so a missing/expired token never fails the scan.
  try {
    const userSnap = await db.doc(`users/${uid}`).get();
    const tokens: string[] = userSnap.data()?.fcmTokens ?? [];
    if (tokens.length > 0) {
      const { messaging } = await import("../lib/admin");
      await messaging.sendEachForMulticast({ tokens, notification: { title, body } });
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn("Push notification delivery failed (non-fatal):", err);
  }
}