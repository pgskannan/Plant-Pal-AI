// DEPRECATED / UNUSED — kept only because this environment can't delete files
// remotely. Not exported from index.ts, so it is never deployed.
//
// User profile creation now happens client-side on first sign-in instead — see
// apps/web/src/contexts/AuthContext.tsx. The original approach here (an Auth
// trigger) hit two dead ends on a fresh Firebase project: v2's `beforeUserCreated`
// (blocking trigger) requires a Google Cloud Identity Platform (GCIP) upgrade, and
// v1's `functions.auth.user().onCreate()` (non-blocking) can't be deployed alongside
// this codebase's other v2 functions without a "Cannot set CPU on ... GCF gen 1"
// error. If you later upgrade to GCIP for other reasons, a blocking trigger here is
// a reasonable thing to revisit — but it is not needed for the app to work.
export {};
