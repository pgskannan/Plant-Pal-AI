import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { orderBy } from "firebase/firestore";
import { useUserCollection } from "@/hooks/useUserCollection";
import type { Garden, Plant, Reminder } from "@/types/models";

const STATUS_STYLE: Record<Plant["currentStatus"], string> = {
  healthy: "bg-leaf/10 text-leaf",
  needs_attention: "bg-rust/10 text-rust",
  in_treatment: "bg-amber-100 text-amber-700",
  unknown: "bg-gray-100 text-stone"
};
const STATUS_LABEL: Record<Plant["currentStatus"], string> = {
  healthy: "Healthy",
  needs_attention: "Needs attention",
  in_treatment: "In treatment",
  unknown: "Unscanned"
};

// FR-DASH-3/4/5: at-a-glance health overview, filterable by garden/status, with
// overdue items surfaced first.
export default function Dashboard() {
  const plants = useUserCollection<Plant>("plants", [orderBy("lastScanAt", "desc")]);
  const gardens = useUserCollection<Garden>("gardens", [orderBy("createdAt", "asc")]);
  const reminders = useUserCollection<Reminder>("reminders");

  const [gardenFilter, setGardenFilter] = useState<string | "all">("all");
  const [statusFilter, setStatusFilter] = useState<Plant["currentStatus"] | "all">("all");

  const overdueReminderPlantIds = useMemo(() => {
    const now = Date.now();
    return new Set(reminders.filter((r) => r.active && r.nextRunAt < now).map((r) => r.plantId));
  }, [reminders]);

  const filtered = plants
    .filter((p) => gardenFilter === "all" || p.gardenId === gardenFilter)
    .filter((p) => statusFilter === "all" || p.currentStatus === statusFilter)
    .sort((a, b) => {
      const aOverdue = overdueReminderPlantIds.has(a.id) ? 0 : 1;
      const bOverdue = overdueReminderPlantIds.has(b.id) ? 0 : 1;
      if (aOverdue !== bOverdue) return aOverdue - bOverdue;
      if (a.currentStatus === "needs_attention" && b.currentStatus !== "needs_attention") return -1;
      if (b.currentStatus === "needs_attention" && a.currentStatus !== "needs_attention") return 1;
      return (b.lastScanAt ?? 0) - (a.lastScanAt ?? 0);
    });

  return (
    <div className="p-4 max-w-md mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">My Garden</h1>
        <Link to="/scan" className="rounded-lg bg-brand text-white px-3 py-1.5 text-sm font-medium">
          + New Scan
        </Link>
      </div>

      <div className="flex gap-2 overflow-x-auto text-sm">
        <select
          value={gardenFilter}
          onChange={(e) => setGardenFilter(e.target.value)}
          className="rounded-lg border border-gray-300 px-2 py-1"
        >
          <option value="all">All gardens</option>
          {gardens.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as Plant["currentStatus"] | "all")}
          className="rounded-lg border border-gray-300 px-2 py-1"
        >
          <option value="all">All statuses</option>
          {Object.entries(STATUS_LABEL).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center text-stone py-16 space-y-2">
          <p>No plants yet.</p>
          <Link to="/scan" className="text-brand underline">
            Scan your first plant
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {filtered.map((plant) => (
            <Link
              key={plant.id}
              to={`/plants/${plant.id}`}
              className="rounded-xl bg-white border border-gray-200 overflow-hidden"
            >
              <div className="aspect-square bg-gray-100">
                {plant.coverPhotoUrl && (
                  <img src={plant.coverPhotoUrl} alt={plant.nickname} className="w-full h-full object-cover" />
                )}
              </div>
              <div className="p-2 space-y-1">
                <p className="text-sm font-medium truncate">{plant.nickname}</p>
                <div className="flex items-center gap-1">
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${STATUS_STYLE[plant.currentStatus]}`}>
                    {STATUS_LABEL[plant.currentStatus]}
                  </span>
                  {overdueReminderPlantIds.has(plant.id) && <span className="text-[10px]">⏰</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
