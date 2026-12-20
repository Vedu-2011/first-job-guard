// Loads the app's own TypeScript rule engine from plain Node (no AI, no network).
import { createJiti } from "../../node_modules/jiti/lib/jiti.mjs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const jiti = createJiti(import.meta.url, { alias: { "@": root }, interopDefault: true });

export const REPO_ROOT = root;

export async function loadEngine() {
  const { checkShifts } = await jiti.import(root + "/lib/rules/checkShifts.ts");
  const { checkPaystub } = await jiti.import(root + "/lib/rules/checkPaystub.ts");
  const { parseStates } = await jiti.import(root + "/lib/states.ts");
  return { checkShifts, checkPaystub, parseStates };
}
