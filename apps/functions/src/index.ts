// PlantPal AI — Cloud Functions entry point. Each function is implemented in its
// own file and re-exported here, which is what `firebase deploy --only functions`
// and the emulator both scan for.

export { onScanCreated } from "./triggers/onScanCreated";
export { onPostCreate } from "./triggers/onPostCreate";

export { createScan } from "./http/createScan";
export { correctSpecies } from "./http/correctSpecies";
export { markTreatmentResolved } from "./http/markTreatmentResolved";
export { publishPost } from "./http/publishPost";
export { createReminder } from "./http/createReminder";
export { registerFcmToken } from "./http/registerFcmToken";

export { reminderDispatcher } from "./scheduled/reminderDispatcher";
