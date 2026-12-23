import { execFileSync } from "node:child_process";
import { describe, expect, test } from "vitest";
import wordingJson from "@/lib/rules/data/wording.json";
import esFixes from "@/lib/rules/extra/es-fixes.json";
import { EXTRA_WORDING } from "@/lib/rules/extra";
import { applyEsFixes } from "@/scripts/es-fixes.mjs";
import { t } from "@/lib/i18n";
import { NUMBERS, fmtInt } from "@/lib/numbers";
import { checkShifts } from "@/lib/rules";
import { buildDraft, draftSubject, factLine } from "@/lib/drafts";
import { MAYA_PROFILE } from "@/lib/sample/maya";
import { EXT_COPY } from "@/components/pages/extensionCopy";
import type { Finding } from "@/lib/schema";

interface Row { id: string; en: string; es: string }
const rows: Row[] = [...(wordingJson as Row[]), ...EXTRA_WORDING];

/** Every number in a sentence, sorted: "$7.25" -> 7.25, "$405,000" -> 405000, "6:30" -> 6:30, "14-" -> 14. */
const numbers = (s: string) => (s.match(/\d[\d,]*(?:[.:]\d+)?/g) ?? []).map((n) => n.replace(/,/g, "")).sort();

/** Clock times with their half of the day: "7 p. m." and "7 PM" -> "7pm". */
const clock = (s: string) => [...s.matchAll(/(\d{1,2}(?::\d{2})?)\s*([ap])\.?\s?m\b/gi)].map((m) => m[1] + m[2].toLowerCase()).sort();

describe("job 646: Spanish rule sentences say the same numbers as the English", () => {
  test("the number reader works", () => {
    expect(numbers("At 14- and 15, $405,000 or $7.25, until 6:30 PM.")).toEqual(["14", "15", "405000", "6:30", "7.25"]);
  });
  test("every rule: same numbers in both languages", () => {
    expect(rows.length).toBeGreaterThan(900);
    const off = rows.filter((r) => numbers(r.en).join() !== numbers(r.es).join()).map((r) => `${r.id}\n  ${r.en}\n  ${r.es}`);
    expect(off).toEqual([]);
  });
  test("every rule: a.m. and p.m. never swap", () => {
    expect(clock("de 7 a. m. a 9:30 p. m.")).toEqual(clock("9:30 PM, 7 AM"));
    expect(rows.filter((r) => clock(r.en).length > 0).length).toBeGreaterThan(100);
    const off = rows.filter((r) => clock(r.en).join() !== clock(r.es).join()).map((r) => `${r.id}\n  ${r.en}\n  ${r.es}`);
    expect(off).toEqual([]);
  });
});

describe("job 646: the reviewed Spanish stays in", () => {
  test("every fix is in the wording the app reads", () => {
    const byId = new Map(rows.map((r) => [r.id, r.es]));
    expect(esFixes.filter((f) => byId.get(f.id) !== f.es).map((f) => f.id)).toEqual([]);
    expect(new Set(esFixes.map((f) => f.id)).size).toBe(esFixes.length);
  });
  test("no fix changed a number", () => {
    expect(esFixes.filter((f) => numbers(f.was).join() !== numbers(f.es).join()).map((f) => f.id)).toEqual([]);
  });
  test("a sync puts a fix back, and never overwrites a sentence the source changed", () => {
    const fixes = ["a", "b", "c", "d", "gone"].map((id) => ({ id, en: "en", was: "old", es: "new" }));
    const w = [{ id: "a", en: "en", es: "old" }, { id: "b", en: "en", es: "new" }, { id: "c", en: "en", es: "source edit" }, { id: "d", en: "new English", es: "old" }];
    expect(applyEsFixes(w, fixes)).toEqual({ applied: ["a"], already: ["b"], stale: ["c", "d"], missing: ["gone"] });
    expect(w.map((x) => x.es)).toEqual(["new", "new", "source edit", "old"]);
  });

  const never: [string, RegExp][] = [
    ["A2 'en efectivo' (bills and coins)", /efectivo/i],
    ["A3 'papeles de trabajo' or a bare 'permiso de trabajo'", /papeles de trabajo|permisos? de trabajo(?! para menores)/i],
    ["A4 'eléctricas' for power machines and saws", /(máquina|sierra|batidora|herramienta)s?( [a-záéíóúñ]+){0,4} eléctric/i],
    ["A5 'escaleras' that could be stairs", /escaleras(?! de mano)/i],
    ["A6 'hora extra de pago' (reads as overtime)", /(\d|una) hora extra/i],
    ["A9 'empacadoras' for balers", /empacadora/i],
    ["A10 'Día del Trabajo' with no date", /(?<!primer lunes de septiembre, )Día del Trabajo(?! \(primer lunes de septiembre\))/],
    ["A11 'parrillas de techo' for broilers", /parrillas de techo/i],
    ["A12 'polipastos' for hoists", /polipasto/i],
  ];
  test.each(never)("no rule sentence says %s", (_, bad) => {
    expect(rows.filter((r) => bad.test(r.es)).map((r) => `${r.id}: ${r.es}`)).toEqual([]);
  });
  test("A12: a rule about hoists says 'hoist' and never only 'grúa' or 'elevador'", () => {
    const hoist = rows.filter((r) => /\bhoists?\b/i.test(r.en));
    expect(hoist.length).toBeGreaterThan(3);
    expect(hoist.filter((r) => !/hoist/i.test(r.es)).map((r) => `${r.id}: ${r.es}`)).toEqual([]);
  });
  test("A3: 'or papers from school' stays an 'or', so nobody is told the school gives the permit when the English doesn't say so", () => {
    const either = rows.filter((r) => /work permit or papers from school/.test(r.en));
    expect(either.length).toBeGreaterThan(5);
    expect(either.filter((r) => !/permiso de trabajo para menores \(no es un permiso de inmigración\) o papeles de la escuela/.test(r.es)).map((r) => r.id)).toEqual([]);
  });
  test("the extension people download has the same Spanish (if this fails: npm run build:ext)", () => {
    const js = execFileSync("unzip", ["-p", "public/extension/first-job-guard-extension.zip", "popup.js"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    expect(esFixes.filter((f) => !js.includes(f.es)).map((f) => f.id)).toEqual([]);
    expect(esFixes.filter((f) => js.includes(f.was)).map((f) => f.id)).toEqual([]);
  });
  test("a line about a teen's work permit says it isn't about immigration", () => {
    const permit = rows.filter((r) => /permisos? de trabajo para menores/.test(r.es));
    expect(permit.length).toBeGreaterThan(30);
    expect(permit.filter((r) => !/inmigración/.test(r.es)).map((r) => r.id)).toEqual([]);
  });
});

describe("job 646: screens and the message to the boss", () => {
  const es = t("es");
  const en = t("en");
  test("the big statistic blames the employers and gives the 2013 number", () => {
    for (const [d, lang] of [[en, "en"], [es, "es"]] as const) {
      expect(d.home.statText).toContain(fmtInt(NUMBERS.N1_minors_fy2013, lang));
      for (const s of [d.home.statText, d.near.big("9", "Texas"), d.near.countyBig, d.about.why]) {
        expect(s).not.toMatch(/working against|en contra de|4 veces más/);
        expect(s).toMatch(/employer broke|jobs that broke|empleador violaba|empleos que violaban/);
      }
    }
  });
  test("task buttons, and the age fix points to Mis datos", () => {
    expect(es.tasks.ladder).toBe("Escalera de mano");
    expect(es.tasks.baler_compactor).toBe("Embaladora o compactadora");
    expect(es.tasks.power_saw).toBe("Sierra con motor o astilladora");
    expect(es.tasks.crane_hoist).toContain("aparato para levantar carga (hoist)");
    expect(es.story.ageMismatch(15, "16-17")).toMatch(/cámbiala en Mis datos/);
    expect(JSON.stringify(EXT_COPY.es)).toMatch(/embaladora de cartón/);
    expect(JSON.stringify(EXT_COPY.es)).not.toMatch(/compactadora de cartón/);
  });

  const sevenDays = [12, 13, 14, 15, 16, 17, 18].map((d) => ({ date: `2027-07-${d}`, start: "17:00", end: "18:00", tasks: [] }));
  test("more than 6 days in a week: the Spanish message says the teen worked them, not the boss", () => {
    const r = checkShifts({ ...MAYA_PROFILE, age_band: "16-17", state: "NY", school_in_session: false }, sevenDays);
    const f = r.findings.find((x) => x.evidence.kind === "days_week" && x.verdict === "may_break");
    expect(f?.plain_words_es).toMatch(/^Te pusieron \d días de trabajo en la semana del/);
    const text = buildDraft("manager", "friendly", "es", { findings: r.findings, profile: MAYA_PROFILE, owed: 0 });
    expect(text).toMatch(/• Me pusieron \d días de trabajo en la semana del/);
    expect(text).not.toMatch(/Tienes|\bte\b|Te pusieron/);
  });
  test("the swap to first person keeps capitals", () => {
    const f = { plain_words: "x", plain_words_es: "Tu turno y tus horas: te deben pago. Tus datos y tu hora.", evidence: {} } as unknown as Finding;
    expect(factLine(f, "es")).toBe("Mi turno y mis horas: me deben pago. Mis datos y mi hora");
  });
  test("the note to school names the permit for minors", () => {
    expect(buildDraft("school", "friendly", "es", { findings: [], profile: MAYA_PROFILE, owed: 0 })).toContain("permiso de trabajo para menores");
    expect(draftSubject("school", "es")).toContain("permiso de trabajo para menores");
  });
});
