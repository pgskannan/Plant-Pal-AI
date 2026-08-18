import { ChangeEvent, useRef, useState } from "react";
import imageCompression from "browser-image-compression";

interface Props {
  onSelect: (file: File, previewUrl: string) => void;
  disabled?: boolean;
}

// FR-CAP-1 / FR-CAP-2: capture directly from the camera, or pick from the photo
// library. The `capture` attribute hints mobile browsers to open the camera UI
// directly; users can still back out to the regular file picker (album).
// FR-CAP-3 / FR-CAP-4: validate + compress client-side before upload.
export default function PhotoCapture({ onSelect, disabled }: Props) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const albumInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [compressing, setCompressing] = useState(false);

  const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024; // 25MB pre-compression sanity cap

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file.");
      return;
    }
    if (file.size > MAX_ORIGINAL_BYTES) {
      setError("That image is too large (max 25MB). Try a different photo.");
      return;
    }

    setCompressing(true);
    try {
      const compressed = await imageCompression(file, {
        maxSizeMB: 2,
        maxWidthOrHeight: 1920,
        useWebWorker: true,
        fileType: "image/jpeg"
      });
      const previewUrl = URL.createObjectURL(compressed);
      onSelect(compressed as File, previewUrl);
    } catch {
      setError("Couldn't process that photo. Please try another.");
    } finally {
      setCompressing(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={disabled || compressing}
          onClick={() => cameraInputRef.current?.click()}
          className="rounded-xl bg-brand text-white py-6 font-medium disabled:opacity-50"
        >
          📷 Take Photo
        </button>
        <button
          type="button"
          disabled={disabled || compressing}
          onClick={() => albumInputRef.current?.click()}
          className="rounded-xl bg-white border border-gray-300 py-6 font-medium disabled:opacity-50"
        >
          🖼️ Choose from Album
        </button>
      </div>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFile}
      />
      <input ref={albumInputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />

      {compressing && <p className="text-sm text-stone text-center">Preparing photo…</p>}
      {error && <p className="text-sm text-red-600 text-center">{error}</p>}
    </div>
  );
}
