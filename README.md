# PlantPal AI

AI-powered plant identification, diagnosis & care companion. This is the initial build
from the SRS — a working vertical slice (auth → capture/upload → AI diagnosis →
dashboard → journal), with community and reminders wired in but simplified.

## Live app

Deployed on Firebase (project `plant-pal-ai-1abd8`), Blaze plan.

- **App URL:** `https://plant-pal-ai-1abd8.web.app` — confirm this against
  **Firebase Console → Hosting** if it doesn't load; the default site URL follows the
  project ID but can differ if a custom Hosting site name was chosen.
- **Sign-in:** Google only for now. Facebook, Apple, and phone OTP are fully coded
  (`AuthContext.tsx`, `Login.tsx`) but not yet turned on in Firebase Console →
  Authentication → Sign-in method, so those buttons will error until enabled there.
- **AI model:** Vertex AI Gemini, currently `gemini-2.5-flash` (`GEMINI_MODEL` in
  `apps/functions/.env.<project-id>` — see the Vertex AI section below for why this
  can silently drift out of date).

## What's implemented vs. simplified

**Fully implemented:**
- Sign-in: Google, Facebook, Apple, phone OTP, email/password (Firebase Auth)
- Camera capture / album picker → client-side compression → Cloud Storage upload
- Cloud Function AI pipeline: Vertex AI Gemini multimodal call → species ID + diagnosis
  + fix-it plan, written to Firestore
- Garden dashboard (filter by garden/status, overdue reminders surfaced)
- Per-plant journal timeline, notes, active treatment display
- Community feed (post, browse) with a stub content-safety filter
- Reminder creation + a scheduled dispatcher function that pushes via FCM

**Deliberately simplified (see inline `// TODO` / comments in code):**
- **Fallback plant-ID API** (`apps/functions/src/ai/fallbackPlantId.ts`) — stubbed,
  returns `null` unless you wire up a real provider and set the secret. Gemini-only
  is a reasonable MVP default; SRS Section 10.2 flags this as an open decision.
- **Content moderation** (`apps/functions/src/triggers/onPostCreate.ts`) — a
  placeholder keyword denylist, not production-grade. Swap for Cloud Natural
  Language's moderateText or similar before launch.
- **Community post images** are currently the same signed URL as the private scan
  image (7-day expiry) rather than copied to a public Storage path — fine for a demo,
  but implement the copy-to-public-path TODO in `publishPost.ts` before real users see it.
- **Signed image URLs expire after 7 days** (`onScanCreated.ts`). Fine for MVP; a
  production build should either refresh them or serve images through a Cloud
  CDN-backed public bucket path instead.
- **Account data export/delete** (FR-PROF-4) — UI placeholder only in `Profile.tsx`;
  no Cloud Function yet.
- **No shared types package** — `apps/web/src/types/models.ts` and
  `apps/functions/src/lib/types.ts` are hand-duplicated. Fine at this size; worth a
  `packages/shared` workspace once the schema stabilizes.
- **Comments UI** for community posts isn't built yet, though the Firestore rules and
  data model already support the `posts/{postId}/comments` subcollection.
- **npm workspaces + `firebase deploy`**: this repo uses npm workspaces (single root
  `node_modules`), but Firebase's deploy step runs its own `npm install` inside
  `apps/functions` using only that folder's `package.json`. It should work as-is
  (no workspace-only dependencies), but if you hit a "module not found" error on
  deploy, run `npm install` directly inside `apps/functions` once to generate a local
  lockfile there, or switch to Firebase's newer frameworks-aware deploy tooling.
- **User profile creation happens client-side, not via a Cloud Function trigger**
  (`AuthContext.tsx`, gated by `firestore.rules`). An Auth-triggered Cloud Function
  was tried first but hit two dead ends on a fresh project: v2's `beforeUserCreated`
  needs a Google Cloud Identity Platform upgrade, and v1's `onCreate()` can't deploy
  alongside this codebase's other 2nd-gen functions. The dead file is kept at
  `apps/functions/src/triggers/onUserCreate.ts` (not exported, never deployed) with
  the full explanation, in case a future GCIP upgrade makes it worth revisiting.
- **Signed image URLs need an extra IAM role.** `onScanCreated.ts` calls
  `file.getSignedUrl()`, which — when the Functions runtime uses Application Default
  Credentials (no downloaded key file, the default) — requires the runtime service
  account to have **Service Account Token Creator**
  (`roles/iam.serviceAccountTokenCreator`) granted **on itself**. Grant it under
  **IAM & Admin → IAM** for `<project-number>-compute@developer.gserviceaccount.com`
  if scans fail with a `signBlob` permission error.
- **Gemini model IDs drift.** The very first interactive `firebase deploy` writes
  whatever value you typed for `GEMINI_MODEL` into an auto-generated
  `apps/functions/.env.<project-id>` file (e.g. `.env.plant-pal-ai-1abd8`), and that
  cached file — not the `default` in `geminiClient.ts` — is what the deployed function
  actually uses. If scans start failing with `404 Publisher model ... was not found`,
  check that file first; Google periodically retires/renames Gemini versions, so
  confirm the current model ID in Vertex AI's Model Garden before assuming the code
  is wrong.

## Project structure

```
plantpal-ai/
  apps/
    web/         React + Vite + TypeScript PWA (Tailwind, vite-plugin-pwa)
    functions/   Firebase Cloud Functions (TypeScript, 2nd gen)
  firestore.rules
  firestore.indexes.json
  storage.rules
  firebase.json
```

## What I need from you to run this

### 1. A Firebase project (this is your "Google Cloud" per the SRS — Firebase
   projects ARE Google Cloud projects; Firestore, Storage, and Functions all run on GCP)

1. Go to https://console.firebase.google.com → **Add project** (or use an existing
   GCP project — Firebase will attach to it).
2. Enable **Blaze (pay-as-you-go)** billing — required for Cloud Functions to call
   external APIs like Vertex AI, and for the scheduled reminder function.
3. In **Build → Firestore Database**, create a database in **Native mode**, pick a
   region close to your users.
4. In **Build → Authentication → Sign-in method**, enable:
   - **Google** (just toggle on)
   - **Facebook** — needs an App ID + App Secret from a Meta Developer app
     (https://developers.facebook.com/apps) with Facebook Login configured; add the
     OAuth redirect URI Firebase shows you back into the Meta app settings.
   - **Apple** — needs a Services ID, Team ID, Key ID, and private key from your
     Apple Developer account (https://developer.apple.com/account), plus domain
     verification. This one takes the longest to set up — start it early.
   - **Phone** — enable it; no extra account needed, but Google will ask you to add
     a test phone number for development to avoid SMS charges while testing.
   - **Email/Password** — just toggle on.
5. In **Build → Storage**, create a default bucket (same region as Firestore).
6. In **Project settings → General → Your apps**, add a **Web app** — this gives you
   the `VITE_FIREBASE_*` values for `apps/web/.env` (copy from `.env.example`).
7. In **Project settings → Cloud Messaging**, generate a **Web Push certificate**
   (VAPID key) — needed for `VITE_FIREBASE_VAPID_KEY`.

### 2. Vertex AI (Gemini) access

1. In the GCP Console (https://console.cloud.google.com) for the same project, enable
   the **Vertex AI API** (now console-branded "Gemini Enterprise Agent Platform API" /
   "Agent Platform API" — same underlying `aiplatform.googleapis.com` service).
2. Grant the Cloud Functions runtime service account (by default
   `<project-id>@appspot.gserviceaccount.com`, or the newer
   `<project-number>-compute@developer.gserviceaccount.com` for 2nd-gen functions —
   check under **IAM & Admin → IAM** which one your functions actually run as):
   - **Vertex AI User** / **Agent Platform User** role (`roles/aiplatform.user`) —
     needed for the Gemini call itself.
   - **Service Account Token Creator** (`roles/iam.serviceAccountTokenCreator`) —
     needed for `getSignedUrl()` on the uploaded scan image; grant this role to the
     service account **on itself**.
3. Confirm which Gemini model is currently available in Vertex AI's Model Garden for
   your project/region and set `GEMINI_MODEL` in `apps/functions/.env` accordingly —
   `gemini-2.5-flash` is this scaffold's current default but Google's model lineup
   changes over time, so verify before deploying. See the note above about the
   auto-generated `.env.<project-id>` file overriding this default after your first
   deploy.

### 3. Values to hand back to me (or fill in yourself)

- `apps/web/.env` — 6 Firebase web config values + VAPID key (from step 1.6/1.7 above)
- `apps/functions/.env` — `VERTEX_LOCATION`, `GEMINI_MODEL` (from step 2.3)
- Your Firebase/GCP **project ID** — goes in `.firebaserc` (copy from `.firebaserc.example`)
- If you want the fallback plant-ID API enabled: which provider, and its API key
  (set via `firebase functions:secrets:set FALLBACK_PLANT_ID_API_KEY`, not a plain .env)

## Running it locally (once the above is done)

```bash
npm install                     # installs both apps/web and apps/functions
cp apps/web/.env.example apps/web/.env               # fill in Firebase config
cp apps/functions/.env.example apps/functions/.env   # fill in Vertex AI config
cp .firebaserc.example .firebaserc                   # set your real project id

npm run emulators                # Firestore/Auth/Storage/Functions emulators
# in a second terminal:
npm run dev:web                  # Vite dev server at http://localhost:5173
```

The web client auto-connects to local emulators in dev mode (see `src/lib/firebase.ts`),
so you can test the whole flow — including real Gemini calls, since Vertex AI isn't
emulated — without touching production data.

## Deploying

```bash
npm run build
firebase deploy
```

**Always build before you deploy** — `firebase deploy` reads compiled JS from
`apps/functions/lib`, and if it's missing or stale you'll hit a
"Cannot determine backend specification. Timeout after 10000" error with no clearer
explanation. If you only changed functions code, `firebase deploy --only functions`
after the build is faster.

If a fresh deploy fails on `onScanCreated` with something like
`Could not create bucket gcf-v2-sources-...` (409), that's a transient race between
Cloud Functions gen2 provisioning its build buckets on a brand-new project — just
retry the same deploy command.

This deploys Hosting (the built PWA), Functions, Firestore rules/indexes, and Storage
rules together. Consider setting up `staging` and `production` project aliases (see
`.firebaserc.example`) and a Cloud Build/GitHub Actions pipeline per SRS Section 8.2
before this goes further — that CI/CD wiring isn't included in this scaffold yet.

## Working from a second computer

The repo is on GitHub, but `.env` files, `.firebaserc`, and the auto-generated
`apps/functions/.env.<project-id>` are all gitignored on purpose (they hold your real
API keys/project ID) — a fresh clone won't have them. To get set up on another
machine:

```bash
git clone https://github.com/pgskannan/Plant-Pal-AI.git plantpal-ai
cd plantpal-ai
npm install

cp apps/web/.env.example apps/web/.env               # paste in your real Firebase web config
cp apps/functions/.env.example apps/functions/.env   # VERTEX_LOCATION=us-central1, GEMINI_MODEL=gemini-2.5-flash
cp .firebaserc.example .firebaserc                   # set "default": "plant-pal-ai-1abd8"

firebase login       # opens a browser to authenticate this machine
```

Keep a copy of the real values for those three files somewhere safe (password
manager, private note) — Firebase Console → Project settings has the web config and
VAPID key again if you lose them, but the Gemini model ID and IAM role grants aren't
shown anywhere as conveniently, so it's easier to just save what's already working.

Once that's done, `npm run dev:web` / `npm run emulators` and `npm run build && firebase deploy`
work the same as on the first machine.

## Reference

Full requirements, data model, and architecture rationale: `PlantPal_AI_SRS.docx`
(delivered separately, and saved in this project's Claude workspace).
