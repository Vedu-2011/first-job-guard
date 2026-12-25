import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import frozen from "@/docs/proof/fixweek/FROZEN.json";
import hashes from "@/docs/proof/fixweek/weeks/HASHES.json";

const sha = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");

describe("the test set-up did not change after it was committed", () => {
  it.each(Object.entries(frozen.files))("%s", (file, hash) => expect(sha(file)).toBe(hash));
  it("weeks and their maker", () => {
    expect(sha("scripts/fixweek/makeWeeks.mjs")).toBe(hashes.maker);
    expect(sha("docs/proof/fixweek/weeks/practice.json")).toBe(hashes["practice.json"]);
    expect(sha("docs/proof/fixweek/weeks/test.json")).toBe(hashes["test.json"]);
  });
});
