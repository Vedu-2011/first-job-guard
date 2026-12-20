// Job 060 step 5 (jg4 fix 3): the service worker saves every /data/ file at install, so offline first visits work.
import { describe, expect, test } from "vitest";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const root = path.resolve(__dirname, "../..");
const sw = fs.readFileSync(path.join(root, "public/sw.js"), "utf8");

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

/** Runs sw.js with a fake service-worker scope and returns what the install step tried to cache. */
async function installList(): Promise<string[]> {
  const added: string[] = [];
  const handlers: Record<string, (e: unknown) => void> = {};
  let waited: Promise<unknown> = Promise.resolve();
  const scope = {
    self: { addEventListener: (n: string, h: (e: unknown) => void) => (handlers[n] = h), skipWaiting: () => undefined, location: { origin: "http://x" } },
    caches: { open: async () => ({ add: async (p: string) => { added.push(p); } }) },
  };
  vm.runInNewContext(sw, scope);
  handlers.install({ waitUntil: (p: Promise<unknown>) => (waited = p) });
  await waited;
  return added;
}

describe("service worker pre-cache", () => {
  test("every file in public/data is saved at install", async () => {
    const files = walk(path.join(root, "public/data")).filter((f) => f.endsWith(".json")).map((f) => "/" + path.relative(path.join(root, "public"), f).split(path.sep).join("/"));
    const list = await installList();
    expect(files.length).toBeGreaterThan(50);
    for (const f of files) expect(list).toContain(f);
    expect(list).toContain("/shifts");
  });
  test("photo reader API calls are still never cached", () => {
    expect(sw).toMatch(/url\.pathname\.startsWith\("\/api\/"\)\) return;/);
  });
});
