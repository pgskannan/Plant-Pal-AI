import { useAuth } from "@/contexts/AuthContext";

// FR-PROF-1..4. Data export/delete (FR-PROF-4) is wired to a Cloud Function
// (requestAccountDeletion / requestDataExport — not yet implemented; see README
// "Known simplifications") since deleting a user's Firestore subtree and Storage
// files needs Admin SDK privileges a client doesn't have.
export default function Profile() {
  const { user, profile, signOut } = useAuth();

  return (
    <div className="p-4 max-w-md mx-auto space-y-5">
      <h1 className="text-xl font-bold">Profile</h1>

      <div className="flex items-center gap-3">
        {(profile?.photoUrl || user?.photoURL) && (
          <img src={profile?.photoUrl ?? user?.photoURL ?? ""} alt="" className="w-14 h-14 rounded-full" />
        )}
        <div>
          <p className="font-medium">{profile?.displayName ?? user?.displayName ?? "PlantPal user"}</p>
          <p className="text-sm text-stone">{profile?.email ?? user?.email}</p>
        </div>
      </div>

      <div className="rounded-xl bg-white border border-gray-200 p-4 space-y-2 text-sm">
        <p className="font-medium">Linked sign-in methods</p>
        <p className="text-stone">{profile?.linkedProviders?.join(", ") || "—"}</p>
      </div>

      <div className="rounded-xl bg-white border border-gray-200 p-4 space-y-2 text-sm">
        <p className="font-medium">Notifications</p>
        <label className="flex items-center justify-between">
          Care reminders
          <input type="checkbox" defaultChecked={profile?.notificationPrefs?.careReminders ?? true} disabled />
        </label>
        <label className="flex items-center justify-between">
          Community activity
          <input type="checkbox" defaultChecked={profile?.notificationPrefs?.communityActivity ?? true} disabled />
        </label>
        <p className="text-xs text-stone">
          Preference toggles are read-only in this scaffold — wire up an updateDoc call here next.
        </p>
      </div>

      <button
        onClick={() => signOut()}
        className="w-full rounded-lg border border-gray-300 py-2.5 font-medium text-sm"
      >
        Sign out
      </button>
    </div>
  );
}
