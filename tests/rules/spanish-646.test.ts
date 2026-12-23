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
import type { Finding } from "@/lib/schema";

interface Row { id: string; en: string; es: string }
const rows: Row[] = [...(wordingJson as Row[]), ...EXTRA_WORDING];

/** Every number in a sentence, sorted: "$7.25" -> 7.25, "$405,000" -> 405000, "6:30" -> 6:30, "14-" -> 14. */
const numbers = (s: string) => (s.match(/\d[\d,]*(?:[.:]\d+)?/g) ?? []).map((n) => n.replace(/,/g, "")).sort();

describe("job 646: Spanish rule sentences say the same numbers as the English", () => {
  test("the number reader works", () => {
    expect(numbers("At 14- and 15, $405,000 or $7.25, until 6:30 PM.")).toEqual(["14", "15", "405000", "6:30", "7.25"]);
  });
  test("every rule: same numbers in both languages", () => {
    expect(rows.length).toBeGreaterThan(900);
    const off = rows.filter((r) => numbers(r.en).join() !== numbers(r.es).join()).map((r) => `${r.id}\n  ${r.en}\n  ${r.es}`);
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
    const fixes = [{ id: "a", was: "old", es: "new" }, { id: "b", was: "old", es: "new" }, { id: "c", was: "old", es: "new" }, { id: "gone", was: "old", es: "new" }];
    const w = [{ id: "a", es: "old" }, { id: "b", es: "new" }, { id: "c", es: "source edit" }];
    expect(applyEsFixes(w, fixes)).toEqual({ applied: ["a"], already: ["b"], stale: ["c"], missing: ["gone"] });
    expect(w.map((x) => x.es)).toEqual(["new", "new", "source edit"]);
  });

  const never: [string, RegExp][] = [
    ["A2 'en efectivo' (bills and coins)", /en efectivo/i],
    ["A3 'papeles de trabajo' or a bare 'permiso de trabajo'", /papeles de trabajo|permisos? de trabajo(?! para menores)/i],
    ["A4 'eléctricas' for power machines and saws", /(máquinas|sierras|batidoras) eléctricas/i],
    ["A5 'escaleras' that could be stairs", /escaleras(?! de mano)/i],
    ["A6 'hora extra de pago' (reads as overtime)", /\d hora extra/i],
    ["A9 'empacadoras' for balers", /empacadora/i],
    ["A10 'Día del Trabajo' with no date", /(?<!primer lunes de septiembre, )Día del Trabajo(?! \(primer lunes de septiembre\))/],
    ["A11 'parrillas de techo' for broilers", /parrillas de techo/i],
    ["A12 'polipastos' for hoists", /polipasto/i],
  ];
  test.each(never)("no rule sentence says %s", (_, bad) => {
    expect(rows.filter((r) => bad.test(r.es)).map((r) => `${r.id}: ${r.es}`)).toEqual([]);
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
        expect(s).toMatch(/employers who broke|jobs that broke|empleadores que violaban|empleos que violaban/);
      }
    }
  });
  test("task buttons, and the age fix points to Mis datos", () => {
    expect(es.tasks.ladder).toBe("Escalera de mano");
    expect(es.tasks.baler_compactor).toBe("Embaladora o compactadora");
    expect(es.tasks.power_saw).toBe("Sierra con motor o astilladora");
    expect(es.tasks.crane_hoist).toContain("aparato para levantar carga (hoist)");
    expect(JSON.stringify(es)).not.toMatch(/página de Inicio/);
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
