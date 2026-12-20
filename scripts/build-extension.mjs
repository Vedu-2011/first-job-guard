// Builds the Chrome extension: bundles extension/src/popup.ts with Vite, copies the static files, checks the bundle
// makes no network calls, and zips it to public/extension/ for the /extension page.
//   node scripts/build-extension.mjs            -> extension/dist + public/extension/first-job-guard-extension.zip
//   EXT_TEST=1 node scripts/build-extension.mjs -> extension/dist-test (adds localhost access + EXT_SITE for Playwright)
import { build } from "vite";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const test = process.env.EXT_TEST === "1";
const outDir = path.join(root, "extension", test ? "dist-test" : "dist");
process.env.EXT_OUT = outDir;
if (test && !process.env.EXT_SITE) process.env.EXT_SITE = "http://127.0.0.1:3071";

await build({ configFile: path.join(root, "extension", "vite.config.mts"), logLevel: "warn" });
cpSync(path.join(root, "extension", "static"), outDir, { recursive: true });

const manifestPath = path.join(outDir, "manifest.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
if (test) manifest.host_permissions = ["http://127.0.0.1/*", "http://localhost/*"];
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

// Guard: the popup must not call the network or run code from strings.
const js = readFileSync(path.join(outDir, "popup.js"), "utf8");
for (const bad of ["fetch(", "XMLHttpRequest", "WebSocket", "sendBeacon", "eval(", "new Function("]) {
  if (js.includes(bad)) throw new Error(`extension bundle contains ${bad}`);
}
console.log(`extension built: ${path.relative(root, outDir)} (popup.js ${(js.length / 1024).toFixed(0)} KB, v${manifest.version}, app v${pkg.version})`);

if (!test) {
  const zipDir = path.join(root, "public", "extension");
  mkdirSync(zipDir, { recursive: true });
  const zip = path.join(zipDir, "first-job-guard-extension.zip");
  const tmp = `${zip}.tmp`;
  execFileSync("zip", ["-q", "-r", "-X", tmp, "."], { cwd: outDir });
  if (existsSync(tmp)) renameSync(tmp, zip);
  console.log(`zip: ${path.relative(root, zip)}`);
}
