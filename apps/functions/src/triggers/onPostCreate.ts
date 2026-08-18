import { onDocumentCreated } from "firebase-functions/v2/firestore";

// FR-COM-5: basic automated content-safety filtering for MVP (human moderation
// tooling is a documented fast-follow — see SRS Section 9.1).
//
// This is a STUB: a simple denylist keyword check, which is NOT sufficient for
// production. Before launch, replace the body of `looksUnsafe` with a real check —
// Cloud Natural Language API's moderateText, or Vertex AI's built-in safety filters
// (already applied to Gemini's own outputs, but posts can also carry free-typed user
// text with no AI involved) are the natural choices given this stack.
const DENYLIST = ["spam", "buy now", "click here"]; // placeholder — do not ship as-is

export const onPostCreate = onDocumentCreated("posts/{postId}", async (event) => {
  const snap = event.data;
  if (!snap) return;
  const post = snap.data();

  if (looksUnsafe(post.text)) {
    await snap.ref.update({ visibility: "unlisted", flagCount: (post.flagCount ?? 0) + 1 });
  }
});

function looksUnsafe(text: string): boolean {
  const lower = (text ?? "").toLowerCase();
  return DENYLIST.some((word) => lower.includes(word));
}
