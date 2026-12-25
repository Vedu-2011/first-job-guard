import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

/** Runs public/sw.js with stand-in browser objects and returns the addresses it saves for one request. */
async function savedFor(address: string, mode: string): Promise<string[]> {
  const saved: string[] = [];
  const on: Record<string, (e: unknown) => void> = {};
  const cache = { put: async (k: string | { url: string }) => { saved.push(typeof k === "string" ? k : k.url); }, add: async () => {} };
  const self = { addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f; }, location: { origin: "https://site.test" } };
  const res = { ok: true, clone: () => res };
  vm.runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL, caches: { open: async () => cache, match: async () => undefined }, fetch: async () => res, Response, Promise });
  let answer: Promise<unknown> = Promise.resolve();
  on.fetch({ request: { method: "GET", url: address, mode }, respondWith: (p: Promise<unknown>) => { answer = p; } });
  await answer;
  await new Promise((r) => setTimeout(r, 0));
  return saved;
}

describe("offline copy of pages", () => {
  it("keeps the page address only, never what comes after ? or #", async () => {
    expect(await savedFor("https://site.test/extension/draft?a=1#facts-from-a-listing", "navigate")).toEqual(["https://site.test/extension/draft"]);
  });
  it("still keeps in-app page data under its own address", async () => {
    expect(await savedFor("https://site.test/shifts?_rsc=abc", "cors")).toEqual(["https://site.test/shifts?_rsc=abc"]);
  });
  it("never keeps an answer from the readers", async () => {
    expect(await savedFor("https://site.test/api/read-story", "cors")).toEqual([]);
  });
});
