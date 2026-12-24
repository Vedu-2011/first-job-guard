import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import wordingJson from "@/lib/rules/data/wording.json";
import esFixes from "@/lib/rules/extra/es-fixes.json";
import { EXTRA_WORDING } from "@/lib/rules/extra";
import { t } from "@/lib/i18n";
import { AI_RETENTION_URL } from "@/lib/links";
import { NUMBERS, fmtInt } from "@/lib/numbers";
import { clockEs, fmtClock } from "@/lib/rules/format";
import { checkShifts } from "@/lib/rules";
import { buildDraft } from "@/lib/drafts";
import { checkListing } from "@/lib/listing/check";
import { readListing } from "@/lib/listing/read";
import { buildQuestions } from "@/lib/listing/questions";
import { MAYA_PROFILE } from "@/lib/sample/maya";

interface Row { id: string; en: string; es: string }
const rows: Row[] = [...(wordingJson as Row[]), ...EXTRA_WORDING];
const read = (p: string) => readFileSync(p, "utf8");

describe("job 648: what the app says about photos", () => {
  test("home and README say it plainly, and About links the AI company's policy", () => {
    expect(t("en").home.yoursText).toBe("I don't save your photos. Your shifts stay on this phone. No account.");
    expect(t("es").home.yoursText).toBe("No guardo tus fotos. Tus turnos se quedan en este teléfono. Sin cuenta.");
    expect(read("README.md")).toContain("I don't save your photos. Your shifts stay on this phone. No account.");
    expect(read("README.md")).toContain(AI_RETENTION_URL);
    expect(t("en").about.privacyAi).toMatch(/Anthropic.*30 days.*longer/);
    expect(t("es").about.privacyAi).toMatch(/Anthropic.*30 días.*más tiempo/);
  });
  test("nothing says a photo is thrown away", () => {
    for (const s of [JSON.stringify(t("en")), JSON.stringify(t("es")), read("README.md")]) {
      expect(s).not.toMatch(/thrown away|throws? it away|luego las borra|se desechan|se leyó y se borró/i);
    }
  });
  test("the photo and age screens don't promise that nothing leaves the phone", () => {
    for (const lang of ["en", "es"] as const) {
      const d = t(lang);
      expect(d.camera.notSaved).toContain("Anthropic");
      expect([d.camera.promiseSub, d.start.ageHint].join(" ")).not.toMatch(/shifts and age stay|This stays on|turnos y tu edad|Esto se queda/);
      expect(d.about.privacyAi).toMatch(/age group|grupo de edad/);
    }
  });
  test("About gives the 2013 number instead of 'almost four times'", () => {
    for (const lang of ["en", "es"] as const) {
      expect(t(lang).about.why).toContain(fmtInt(NUMBERS.N1_minors_fy2013, lang));
      expect(t(lang).about.why).not.toMatch(/four times|cuádruple/);
    }
  });
});

describe("job 648: Spanish clock times", () => {
  test("12-hour, with 'la' only for one o'clock", () => {
    expect(fmtClock(23 * 60 + 30, "es")).toBe("11:30 p. m.");
    expect([0, 60, 13 * 60 + 5, 10 * 60, 11 * 60, 12 * 60, 25 * 60].map(clockEs)).toEqual(
      ["las 12:00 a. m.", "la 1:00 a. m.", "la 1:05 p. m.", "las 10:00 a. m.", "las 11:00 a. m.", "las 12:00 p. m.", "la 1:00 a. m."]);
    expect(fmtClock(23 * 60 + 30)).toBe("11:30 PM");
  });
  test("findings and messages: no 24-hour time, no 'las 1:', no double period, for every age and many shifts", () => {
    const seen: string[] = [];
    for (const age_band of ["under-14", "14-15", "16-17", "18+"] as const) for (const state of ["CA", "NY", "KY", "TX", "CT", "MS"]) {
      for (const [start, end] of [["00:30", "04:00"], ["01:00", "05:00"], ["05:00", "13:00"], ["16:00", "23:30"], ["18:00", "01:00"], ["09:00", "09:00"]]) {
        const profile = { ...MAYA_PROFILE, age_band, state };
        const r = checkShifts(profile, [{ date: "2027-01-12", start, end, tasks: [] }]);
        for (const f of [...r.findings, ...r.notes]) seen.push(f.plain_words_es, f.why_es);
        for (const kind of ["manager", "office", "school"] as const) seen.push(buildDraft(kind, "friendly", "es", { findings: r.findings, profile, owed: 0 }));
      }
    }
    const times = seen.filter((s) => /\d:\d\d/.test(s));
    expect(times.length).toBeGreaterThan(100);
    expect(times.filter((s) => /\d:\d\d(?! [ap]\. m\.)/.test(s))).toEqual([]);
    expect(times.some((s) => /\bla 1:00 a\. m\./.test(s))).toBe(true);
    expect(seen.filter((s) => /\blas 1:|\bla 1\d:|m\.\.|años años|[a-z]\.\.(?!\.)/.test(s))).toEqual([]);
  });
});

describe("job 648: the reviewed Spanish stays in", () => {
  const never: [string, RegExp][] = [
    ["'trabajo infantil' (the names of state programs, in capitals, stay)", /trabajo infantil/],
    ["a double period", /\.\.(?!\.)/],
    ["AM or PM in English style", /\d ?(AM|PM)\b/],
  ];
  test.each(never)("no rule sentence and no screen says %s", (_, bad) => {
    expect(rows.filter((r) => bad.test(r.es)).map((r) => `${r.id}: ${r.es}`)).toEqual([]);
    expect(JSON.stringify(t("es")).match(bad)).toBeNull();
  });
  test("no fix is a no-op, and no old sentence is left in the app's wording", () => {
    const now = new Set(rows.map((r) => r.es));
    expect(esFixes.filter((f) => f.was === f.es || now.has(f.was)).map((f) => f.id)).toEqual([]);
  });
});

describe("job 648: the extension's name and description come in both languages", () => {
  test("every __MSG_…__ in the zip's manifest exists in English and Spanish, within Chrome's limits", () => {
    const inZip = (f: string) => execFileSync("unzip", ["-p", "public/extension/first-job-guard-extension.zip", f], { encoding: "utf8" });
    const manifest = inZip("manifest.json");
    const keys = [...manifest.matchAll(/__MSG_(\w+)__/g)].map((m) => m[1]);
    expect(keys.length).toBe(4);
    expect(JSON.parse(manifest).default_locale).toBe("en");
    for (const lang of ["en", "es"]) {
      const m = JSON.parse(inZip(`_locales/${lang}/messages.json`)) as Record<string, { message: string }>;
      expect(Object.keys(m).sort()).toEqual([...keys].sort());
      expect(m.extName.message.length).toBeLessThanOrEqual(75);
      expect(m.extDescription.message.length).toBeLessThanOrEqual(132);
    }
  });
});

describe("job 648: a listing that writes 'p.m.'", () => {
  test("the English question keeps the period and the Spanish one doesn't double it", () => {
    const profile = { ...MAYA_PROFILE, state: "CA" };
    const r = checkListing(readListing("Cashier. Shifts are 5 p.m. to 10 p.m. Apply today."), profile);
    expect(buildQuestions(r, profile, "en")).toContain("shows 5 p.m. to 10 p.m. shifts");
    const es = buildQuestions(r, profile, "es");
    expect(es).toContain("turnos de 5 p.m. to 10 p.m. En");
    expect(es).not.toMatch(/\.\./);
  });
});
