import { onSchedule } from "firebase-functions/v2/scheduler";
import { FieldValue } from "firebase-admin/firestore";
import { db, messaging } from "../lib/admin";

// FR-JRN-5: deliver due reminders via FCM push + write an in-app notification.
// Deploying this function automatically creates the underlying Cloud Scheduler job
// (Firebase manages it for you — no manual Cloud Scheduler setup needed) that
// invokes it every 15 minutes.
export const reminderDispatcher = onSchedule("every 15 minutes", async () => {
  const now = Date.now();
  const due = await db.collection("reminders").where("active", "==", true).where("nextRunAt", "<=", now).get();

  if (due.empty) return;

  for (const doc of due.docs) {
    const reminder = doc.data();
    await notifyOwner(reminder.ownerId, reminder.label, reminder.plantNickname);

    if (reminder.schedule?.kind === "recurring") {
      await doc.ref.update({ nextRunAt: now + reminder.schedule.intervalDays * 24 * 60 * 60 * 1000 });
    } else {
      await doc.ref.update({ active: false });
    }
  }
});

async function notifyOwner(uid: string, label: string, plantNickname: string) {
  const title = `Reminder: ${plantNickname}`;

  await db.collection(`users/${uid}/notifications`).add({
    type: "reminder",
    title,
    body: label,
    read: false,
    createdAt: FieldValue.serverTimestamp(),
    relatedId: null
  });

  try {
    const userSnap = await db.doc(`users/${uid}`).get();
    const tokens: string[] = userSnap.data()?.fcmTokens ?? [];
    if (tokens.length > 0) {
      await messaging.sendEachForMulticast({ tokens, notification: { title, body: label } });
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn(`Push delivery failed for reminder (user ${uid}):`, err);
  }
}
