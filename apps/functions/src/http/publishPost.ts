import { onCall, HttpsError } from "firebase-functions/v2/https";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../lib/admin";

interface PublishPostRequest {
  scanId: string;
  text: string;
}

// FR-COM-1: publish a scan (photo + AI diagnosis) to the public community feed.
// Copying the scan's image into a /public/ Storage path (rather than pointing at the
// private users/{uid}/scans/... path) is what lets storage.rules make it publicly
// readable without exposing the rest of that user's private scans folder.
export const publishPost = onCall<PublishPostRequest>({ cors: true }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Sign in required.");

  const { scanId, text } = request.data;
  if (!scanId || !text?.trim()) throw new HttpsError("invalid-argument", "scanId and text are required.");

  const scanSnap = await db.doc(`scans/${scanId}`).get();
  const scan = scanSnap.data();
  if (!scanSnap.exists || scan?.ownerId !== uid) {
    throw new HttpsError("permission-denied", "Not your scan.");
  }

  const userSnap = await db.doc(`users/${uid}`).get();
  const user = userSnap.data();

  // TODO: copy scan.storagePath -> public/posts/{postId}/photo.jpg via the Storage
  // Admin SDK (bucket.file(src).copy(dest)) and use that public URL here instead.
  // Left as the original (private) URL for now — see README "Known simplifications".
  const postRef = await db.collection("posts").add({
    authorId: uid,
    authorName: user?.displayName ?? "PlantPal user",
    authorPhotoUrl: user?.photoUrl ?? null,
    scanId,
    text: text.trim(),
    photoUrl: scan?.imageUrl ?? null,
    visibility: "public",
    createdAt: FieldValue.serverTimestamp(),
    flagCount: 0,
    commentCount: 0
  });

  return { postId: postRef.id };
});
