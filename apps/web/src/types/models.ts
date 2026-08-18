// Firestore data model types — mirrors docs/data-model.md (see SRS Section 6).
// Kept in sync manually with apps/functions/src/lib/types.ts (no shared package yet;
// see README "Known simplifications" for why).

export type PlantStatus = "healthy" | "needs_attention" | "in_treatment" | "unknown";
export type ScanStatus = "pending" | "processing" | "complete" | "failed";
export type IssueCategory =
  | "healthy"
  | "disease"
  | "pest"
  | "nutrient_deficiency"
  | "watering"
  | "light_stress"
  | "unknown";

export interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoUrl: string | null;
  linkedProviders: string[];
  location: { lat: number; lng: number; label?: string } | null;
  notificationPrefs: {
    careReminders: boolean;
    communityActivity: boolean;
  };
  createdAt: number;
}

export interface Garden {
  id: string;
  name: string;
  iconOrPhotoUrl?: string;
  createdAt: number;
}

export interface Plant {
  id: string;
  ownerId: string;
  nickname: string;
  species: { common: string; scientific: string } | null;
  gardenId: string | null;
  coverPhotoUrl: string | null;
  currentStatus: PlantStatus;
  createdAt: number;
  lastScanAt: number | null;
}

export interface IdentificationResult {
  species: { common: string; scientific: string };
  confidence: number; // 0..1
  alternatives: { common: string; scientific: string; confidence: number }[];
  source: "gemini" | "fallback_api" | "user_corrected";
}

export interface DiagnosisResult {
  issueCategory: IssueCategory;
  summary: string;
  evidence: string;
  confidence: number; // 0..1
}

export interface TreatmentPlan {
  steps: string[];
  materials: string[];
  estimatedRecoveryDays: { min: number; max: number };
}

export interface Scan {
  id: string;
  ownerId: string;
  plantId: string | null;
  imageUrl: string;
  status: ScanStatus;
  identification: IdentificationResult | null;
  diagnosis: DiagnosisResult | null;
  treatment: TreatmentPlan | null;
  errorMessage?: string;
  createdAt: number;
  completedAt: number | null;
}

export interface JournalEntry {
  id: string;
  type: "scan" | "note" | "photo";
  text: string | null;
  photoUrl: string | null;
  scanId: string | null;
  createdAt: number;
}

export interface Treatment {
  id: string;
  issue: string;
  steps: string[];
  estimatedDays: { min: number; max: number };
  status: "active" | "resolved";
  startedAt: number;
  resolvedAt: number | null;
}

export interface Reminder {
  id: string;
  ownerId: string;
  plantId: string;
  plantNickname: string;
  type: "watering" | "fertilizing" | "repotting" | "treatment_followup" | "custom";
  label: string;
  schedule: { kind: "once"; at: number } | { kind: "recurring"; intervalDays: number };
  nextRunAt: number;
  active: boolean;
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorPhotoUrl: string | null;
  scanId: string | null;
  text: string;
  photoUrl: string | null;
  visibility: "public" | "unlisted";
  createdAt: number;
  flagCount: number;
  commentCount: number;
}

export interface Comment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: number;
}

export interface AppNotification {
  id: string;
  type: "reminder" | "scan_complete" | "community_reply";
  title: string;
  body: string;
  read: boolean;
  createdAt: number;
  relatedId: string | null;
}
