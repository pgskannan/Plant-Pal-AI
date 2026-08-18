import { useEffect, useState } from "react";
import { collection, onSnapshot, query, QueryConstraint } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";

// Subscribes to a subcollection under the current user's doc: users/{uid}/{path}.
// Returns [] while loading/unauthenticated rather than undefined, so callers don't
// need a separate loading branch for the common "empty state" case.
export function useUserCollection<T>(path: string, constraints: QueryConstraint[] = []): T[] {
  const { user } = useAuth();
  const [items, setItems] = useState<T[]>([]);

  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    const q = query(collection(db, "users", user.uid, path), ...constraints);
    const unsub = onSnapshot(q, (snap) => {
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T));
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, path]);

  return items;
}
