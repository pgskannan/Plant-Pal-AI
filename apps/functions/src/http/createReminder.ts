import { onCall, HttpsError } from "firebase-functions/v2/https";
import { db } from "../lib/admin";

interface CreateReminderRequest {
  plantId: string;
  type: string;
  label: string;
  intervalDays?: number;
  at?: number;
}

// FR-JRN-3/4: recurring care reminders and one-off follow-up reminders.
export const createReminder = onCall<CreateReminderRequest>({ cors: true }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in required.");

  const { plantId, type, label, intervalDays, at } = request.data;
  if (!plantId || !type || !label) {
    throw new HttpsError("invalid-argument", "plantId, type, and label are required.");
  }
  if (!intervalDays && !at) {
    throw new HttpsError("invalid-argument", "Provide either intervalDays (recurring) or at (one-off, ms epoch).");
  }

  const plantSnap = await db.doc(`users/${uid}/plants/${plantId}`).get();
  if (!plantSnap.exists) throw new HttpsError("not-found", "Plant not found.");

  const nextRunAt = at ?? Date.now() + intervalDays! * 24 * 60 * 60 * 1000;
  const schedule = at ? { kind: "once" as const, at } : { kind: "recurring" as const, intervalDays: intervalDays! };

  const reminderRef = await db.collection("reminders").add({
    ownerId: uid,
    plantId,
    plantNickname: plantSnap.data()?.nickname ?? "Your plant",
    type,
    label,
    schedule,
    nextRunAt,
    active: true
  });

  return { reminderId: reminderRef.id };
});
