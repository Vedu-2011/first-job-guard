import { expect, test } from "vitest";
import { buildDraft } from "@/lib/drafts";
import { checkShifts } from "@/lib/rules";
import { MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";

const input = { profile: MAYA_PROFILE, findings: checkShifts(MAYA_PROFILE, MAYA_SHIFTS).findings, owed: 12.5 };

for (const lang of ["en", "es"] as const) {
  for (const tone of ["friendly", "facts"] as const) {
    test(`manager message requests a review without accusation or threat: ${lang}, ${tone}`, () => {
      const text = buildDraft("manager", tone, lang, input);
      expect(text).toMatch(lang === "en" ? /may not/ : /Puede que/i);
      expect(text).toContain(lang === "en" ? (tone === "friendly" ? "Could we look at this together?" : "Please let me know how we can fix this.") : (tone === "friendly" ? "¿Podemos revisarlo juntos?" : "Por favor díganme cómo lo podemos arreglar."));
      expect(text).not.toMatch(/broke the law|illegal|sue you|report you|rompió la ley|ilegal|denunciarte|demandarte/i);
    });
  }
  test(`save-only preserves facts and sources without promising a complaint: ${lang}`, () => {
    const saved = buildDraft("save", "facts", lang, input);
    const office = buildDraft("office", "facts", lang, input);
    expect(saved.split("\n\n").slice(1)).toEqual(office.split("\n\n").slice(1));
    expect(saved).not.toMatch(/I will send|yo la enviaré|my complaint|mi queja/);
    expect(saved).toMatch(/nothing sent|no se ha enviado nada/);
    expect(saved).toMatch(/https:\/\//);
  });
}
