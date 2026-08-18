import { FormEvent, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { orderBy } from "firebase/firestore";
import { doc, onSnapshot, addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { useSubcollection } from "@/hooks/useSubcollection";
import { createReminder } from "@/lib/api";
import type { Plant, JournalEntry, Treatment, Reminder } from "@/types/models";

// FR-JRN-1..6 / FR-DASH-*: per-plant timeline, notes, active treatment, reminders.
export default function PlantDetail() {
  const { plantId } = useParams<{ plantId: string }>();
  const { user } = useAuth();
  const [plant, setPlant] = useState<Plant | null>(null);
  const [noteText, setNoteText] = useState("");

  const journal = useSubcollection<JournalEntry>(
    ["users", user?.uid, "plants", plantId, "journalEntries"],
    [orderBy("createdAt", "desc")]
  );
  const treatments = useSubcollection<Treatment>(["users", user?.uid, "plants", plantId, "treatments"], [
    orderBy("startedAt", "desc")
  ]);
  const activeTreatment = treatments.find((t) => t.status === "active");

  useEffect(() => {
    if (!user || !plantId) return;
    const unsub = onSnapshot(doc(db, "users", user.uid, "plants", plantId), (snap) => {
      setPlant(snap.exists() ? ({ id: snap.id, ...snap.data() } as Plant) : null);
    });
    return unsub;
  }, [user, plantId]);

  async function addNote(e: FormEvent) {
    e.preventDefault();
    if (!user || !plantId || !noteText.trim()) return;
    await addDoc(collection(db, "users", user.uid, "plants", plantId, "journalEntries"), {
      type: "note",
      text: noteText.trim(),
      photoUrl: null,
      scanId: null,
      createdAt: serverTimestamp()
    });
    setNoteText("");
  }

  async function scheduleWatering() {
    if (!plantId) return;
    await createReminder({ plantId, type: "watering", label: "Water this plant", intervalDays: 7 });
  }

  if (!plant) return <div className="p-6 text-center text-stone">Loading…</div>;

  return (
    <div className="p-4 max-w-md mx-auto space-y-5">
      <div className="space-y-1">
        <h1 className="text-xl font-bold">{plant.nickname}</h1>
        {plant.species && <p className="text-sm italic text-stone">{plant.species.scientific}</p>}
      </div>

      {plant.coverPhotoUrl && (
        <img src={plant.coverPhotoUrl} alt={plant.nickname} className="rounded-xl w-full max-h-64 object-cover" />
      )}

      {activeTreatment && (
        <div className="rounded-xl bg-rust/10 border border-rust/30 p-4 space-y-1">
          <p className="text-xs uppercase tracking-wide text-rust font-semibold">Active treatment</p>
          <p className="text-sm font-medium">{activeTreatment.issue}</p>
          <p className="text-xs text-stone">
            Estimated recovery: {activeTreatment.estimatedDays.min}–{activeTreatment.estimatedDays.max} days
          </p>
        </div>
      )}

      <button onClick={scheduleWatering} className="w-full rounded-lg border border-gray-300 py-2 text-sm">
        ⏰ Set weekly watering reminder
      </button>

      <form onSubmit={addNote} className="space-y-2">
        <textarea
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder="Add a journal note…"
          className="w-full rounded-lg border border-gray-300 p-2 text-sm"
          rows={2}
        />
        <button type="submit" className="rounded-lg bg-brand text-white px-4 py-1.5 text-sm">
          Add note
        </button>
      </form>

      <div className="space-y-3">
        <p className="text-xs uppercase tracking-wide text-stone">Timeline</p>
        {journal.length === 0 && <p className="text-sm text-stone">No entries yet.</p>}
        {journal.map((entry) => (
          <div key={entry.id} className="rounded-lg bg-white border border-gray-200 p-3 text-sm">
            <p className="text-xs text-stone mb-1">
              {entry.createdAt ? new Date(entry.createdAt).toLocaleDateString() : "Just now"} · {entry.type}
            </p>
            {entry.text && <p>{entry.text}</p>}
            {entry.photoUrl && <img src={entry.photoUrl} alt="" className="rounded-md mt-2 max-h-40 object-cover" />}
          </div>
        ))}
      </div>
    </div>
  );
}
