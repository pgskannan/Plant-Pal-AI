import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../lib/admin";

interface RegisterFcmTokenRequest {
  token: string;
}

// FR-NOTIF-2/3: store the device's FCM registration token so the reminder
// dispatcher (scheduled/reminderDispatcher.ts) and community-activity notifiers can
// push to it. Tokens are stored in an array to support multiple devices per user.
export const registerFcmToken = onCall<RegisterFcmTokenRequest>({ cors: true }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in required.");

  const { token } = request.data;
  if (!token) throw new HttpsError("invalid-argument", "token is required.");

  await db.doc(`users/${uid}`).update({
    fcmTokens: FieldValue.arrayUnion(token)
  });

  return { ok: true as const };
});
