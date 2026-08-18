import { FormEvent, useEffect, useState } from "react";
import {
  collection,
  addDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import type { Post } from "@/types/models";

// FR-COM-1..5. Automated content-safety filtering (FR-COM-5) happens server-side in
// the onPostCreate Cloud Function — see apps/functions/src/triggers/onPostCreate.ts —
// this client only handles the opt-in publish + browse/report UI.
export default function Community() {
  const { user, profile } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [text, setText] = useState("");

  useEffect(() => {
    const q = query(collection(db, "posts"), where("visibility", "==", "public"), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      setPosts(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post));
    });
    return unsub;
  }, []);

  async function submitQuestion(e: FormEvent) {
    e.preventDefault();
    if (!user || !text.trim()) return;
    await addDoc(collection(db, "posts"), {
      authorId: user.uid,
      authorName: profile?.displayName ?? "PlantPal user",
      authorPhotoUrl: profile?.photoUrl ?? null,
      scanId: null,
      text: text.trim(),
      photoUrl: null,
      visibility: "public",
      createdAt: serverTimestamp(),
      flagCount: 0,
      commentCount: 0
    });
    setText("");
  }

  return (
    <div className="p-4 max-w-md mx-auto space-y-4">
      <h1 className="text-xl font-bold">Community</h1>

      <form onSubmit={submitQuestion} className="space-y-2">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ask a question or share what's working…"
          className="w-full rounded-lg border border-gray-300 p-2 text-sm"
          rows={2}
        />
        <button type="submit" className="rounded-lg bg-brand text-white px-4 py-1.5 text-sm">
          Post
        </button>
      </form>

      <div className="space-y-3">
        {posts.length === 0 && <p className="text-sm text-stone text-center py-8">No posts yet — be the first!</p>}
        {posts.map((post) => (
          <div key={post.id} className="rounded-lg bg-white border border-gray-200 p-3">
            <div className="flex items-center gap-2 mb-1">
              {post.authorPhotoUrl && (
                <img src={post.authorPhotoUrl} alt="" className="w-6 h-6 rounded-full" />
              )}
              <p className="text-xs font-medium">{post.authorName}</p>
            </div>
            {post.photoUrl && <img src={post.photoUrl} alt="" className="rounded-md mb-2 max-h-56 object-cover w-full" />}
            <p className="text-sm">{post.text}</p>
            <p className="text-xs text-stone mt-1">{post.commentCount} comments</p>
          </div>
        ))}
      </div>
    </div>
  );
}
