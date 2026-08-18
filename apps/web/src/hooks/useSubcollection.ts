import { useEffect, useState } from "react";
import { collection, onSnapshot, query, QueryConstraint } from "firebase/firestore";
import { db } from "@/lib/firebase";

// Generic subcollection subscription given an explicit path segment array,
// e.g. useSubcollection(["users", uid, "plants", plantId, "journalEntries"]).
export function useSubcollection<T>(pathSegments: (string | null | undefined)[], constraints: QueryConstraint[] = []): T[] {
  const [items, setItems] = useState<T[]>([]);
  const ready = pathSegments.every(Boolean);
  const key = pathSegments.join("/");

  useEffect(() => {
    if (!ready) {
      setItems([]);
      return;
    }
    // collection() only has a variadic-tuple overload, which TS can't infer from a
    // plain string[] — joining into a single slash-delimited path uses the (equally
    // valid) single-string overload instead.
    const path = (pathSegments as string[]).join("/");
    const q = query(collection(db, path), ...constraints);
    const unsub = onSnapshot(q, (snap) => {
      setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T));
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);

  return items;
}
