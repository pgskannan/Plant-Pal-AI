import type { Scan } from "@/types/models";

interface Props {
  scan: Scan;
  previewUrl: string;
  onScanAnother: () => void;
}

const STATUS_LABEL: Record<string, string> = {
  healthy: "Looking healthy",
  disease: "Possible disease",
  pest: "Possible pest damage",
  nutrient_deficiency: "Possible nutrient deficiency",
  watering: "Watering issue suspected",
  light_stress: "Light stress suspected",
  unknown: "Inconclusive"
};

export default function ScanResult({ scan, previewUrl, onScanAnother }: Props) {
  const { identification, diagnosis, treatment } = scan;

  return (
    <div className="space-y-5">
      <img src={previewUrl} alt="Scanned plant" className="rounded-xl w-full max-h-80 object-cover" />

      {identification && (
        <div className="rounded-xl bg-white border border-gray-200 p-4">
          <p className="text-xs uppercase tracking-wide text-stone mb-1">Identification</p>
          <p className="text-lg font-semibold">{identification.species.common}</p>
          <p className="text-sm italic text-stone">{identification.species.scientific}</p>
          <p className="text-xs text-stone mt-1">
            Confidence: {Math.round(identification.confidence * 100)}%
            {identification.source === "fallback_api" && " (via fallback species check)"}
          </p>
          {identification.alternatives.length > 0 && (
            <p className="text-xs text-stone mt-2">
              Also considered: {identification.alternatives.map((a) => a.common).join(", ")}
            </p>
          )}
        </div>
      )}

      {diagnosis && (
        <div className="rounded-xl bg-white border border-gray-200 p-4">
          <p className="text-xs uppercase tracking-wide text-stone mb-1">Diagnosis</p>
          <p className="text-lg font-semibold">{STATUS_LABEL[diagnosis.issueCategory] ?? diagnosis.issueCategory}</p>
          <p className="text-sm mt-1">{diagnosis.summary}</p>
          <p className="text-xs text-stone mt-2 italic">{diagnosis.evidence}</p>
        </div>
      )}

      {treatment && diagnosis?.issueCategory !== "healthy" && (
        <div className="rounded-xl bg-white border border-gray-200 p-4">
          <p className="text-xs uppercase tracking-wide text-stone mb-1">Fix-it Plan</p>
          <ol className="list-decimal list-inside space-y-1 text-sm">
            {treatment.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
          {treatment.materials.length > 0 && (
            <p className="text-xs text-stone mt-2">Materials: {treatment.materials.join(", ")}</p>
          )}
          <p className="text-xs font-medium mt-2">
            Estimated recovery: {treatment.estimatedRecoveryDays.min}–{treatment.estimatedRecoveryDays.max} days
          </p>
        </div>
      )}

      <button onClick={onScanAnother} className="w-full rounded-lg bg-brand text-white py-2.5 font-medium">
        Scan another plant
      </button>
    </div>
  );
}
