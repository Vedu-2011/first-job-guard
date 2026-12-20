import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

/** Bundles the popup (and the shared rule engine it imports) into one plain script. No code is loaded from the web. */
const root = fileURLToPath(new URL("../", import.meta.url));
const outDir = process.env.EXT_OUT ?? fileURLToPath(new URL("./dist", import.meta.url));

export default defineConfig({
  root,
  publicDir: false,
  resolve: { alias: { "@": root } },
  define: { __SITE__: JSON.stringify(process.env.EXT_SITE ?? "https://first-job-guard.vercel.app") },
  build: {
    outDir,
    emptyOutDir: true,
    target: "chrome120",
    minify: true,
    sourcemap: false,
    lib: { entry: fileURLToPath(new URL("./src/popup.ts", import.meta.url)), formats: ["iife"], name: "FirstJobGuard", fileName: () => "popup.js" },
  },
});
