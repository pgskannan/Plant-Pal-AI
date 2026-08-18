import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { ref, uploadBytes } from "firebase/storage";
import { useNavigate } from "react-router-dom";
import { db, storage } from "@/lib/firebase";
import { useAuth } from "@/contexts/AuthContext";
import { createScan } from "@/lib/api";
import PhotoCapture from "@/components/PhotoCapture";
import ScanResult from "@/components/ScanResult";
import type { Scan as ScanDoc } from "@/types/models";

type Stage = "capture" | "uploading" | "waiting" | "done" | "error";

export default function Scan() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stage, setStage] = useState<Stage>("capture");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanId, setScanId] = useState<string | null>(null);
  const [scan, setScan] = useState<ScanDoc | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!scanId) return;
    const unsub = onSnapshot(doc(db, "scans", scanId), (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as ScanDoc;
      setScan({ ...data, id: snap.id });
      if (data.status === "complete") setStage("done");
      if (data.status === "failed") {
        setStage("error");
        setError(data.errorMessage ?? "Diagnosis failed. Please try again.");
      }
    });
    return unsub;
  }, [scanId]);

  async function handleSelect(file: File, preview: string) {
    if (!user) return;
    setPreviewUrl(preview);
    setStage("uploading");
    setError(null);
    try {
      const tempId = crypto.randomUUID();
      const path = `users/${user.uid}/scans/${tempId}/original.jpg`;
      const storageRef = ref(storage, path);
      await uploadBytes(storageRef, file, { contentType: "image/jpeg" });

      const result = await createScan({ storagePath: path, plantId: null });
      setScanId(result.data.scanId);
      setStage("waiting");
    } catch (err) {
      setStage("error");
      setError(err instanceof Error ? err.message : "Upload failed. Check your connection and try again.");
    }
  }

  function reset() {
    setStage("capture");
    setPreviewUrl(null);
    setScanId(null);
    setScan(null);
    setError(null);
  }

  return (
    <div className="p-4 max-w-md mx-auto space-y-4">
      <h1 className="text-xl font-bold">New Scan</h1>

      {stage === "capture" && <PhotoCapture onSelect={handleSelect} />}

      {(stage === "uploading" || stage === "waiting") && previewUrl && (
        <div className="space-y-3 text-center">
          <img src={previewUrl} alt="Selected plant" className="rounded-xl w-full max-h-80 object-cover" />
          <p className="text-stone text-sm animate-pulse">
            {stage === "uploading" ? "Uploading photo…" : "PlantPal is identifying your plant…"}
          </p>
        </div>
      )}

      {stage === "done" && scan && previewUrl && (
        <ScanResult scan={scan} previewUrl={previewUrl} onScanAnother={reset} />
      )}

      {stage === "error" && (
        <div className="space-y-3 text-center">
          <p className="text-red-600 text-sm">{error}</p>
          <button onClick={reset} className="rounded-lg bg-brand text-white px-4 py-2">
            Try again
          </button>
        </div>
      )}

      <button onClick={() => navigate("/")} className="text-sm text-stone underline block mx-auto">
        Back to dashboard
      </button>
    </div>
  );
}
