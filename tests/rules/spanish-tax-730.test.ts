import { describe, expect, test } from "vitest";
import { isTaxLabel } from "@/lib/rules/taxLabel";
import { checkPaystub } from "@/lib/rules";

/* Job 730, step 5: Spanish names of payroll taxes are taxes. Other Spanish deductions are still charges to ask about. */
describe("Spanish tax labels", () => {
  test.each(["Impuesto estatal", "IMPUESTO ESTATAL", "Impuestos", "Impuesto sobre la renta", "Impuesto sobre ingresos", "Impuesto local", "Impuesto de la ciudad", "Impto. estatal", "Imp. estatal", "Imp. est.", "Imp. s/ renta",
    "Seguro social", "SEGURO SOCIAL", "Seguro Social (empleado)", "Seg. social", "Seg. Soc.", "Contribución al seguro social",
    "Retención estatal", "Retencion estatal", "Retención de impuestos", "Retenciones", "Contribución sobre ingresos", "Seguro de incapacidad estatal", "Seguro estatal por discapacidad", "Incapacidad del estado",
    "Impuesto federal", "Imp. fed.", "Retención federal", "Impuesto de Medicare", "FICA"])("%s is a tax", (l) => expect(isTaxLabel(l)).toBe(true));

  test.each(["Uniforme", "Seguro médico", "Seguro dental", "Seguro de vida", "Seguro de salud", "Club social", "Faltante de caja", "Retención por uniforme", "Retención por faltante de caja", "Contribución al plan de retiro",
    "Imprenta", "Imp. uniforme", "Importe de uniforme", "Impresión de gafete", "Préstamo", "Comida", "Adelanto de sueldo", "Cuota sindical", "Seguro de incapacidad", "Preparación de impuestos", "Taxi",
    // English ones that read as a tax before.
    "Federal credit union", "Navy Federal Credit Union", "Cooperativa de crédito federal", "Tax prep fee", "Withholding for uniform"])("%s is a charge to ask about", (l) => expect(isTaxLabel(l)).toBe(false));

  test("a Spanish stub with only taxes has no charge to ask about", () => {
    const stub = { period_start: "2027-01-11", period_end: "2027-01-17", rate: 20, hours: 10, gross: 200, net: 169.7,
      deductions: [{ label: "Impuesto estatal", amount: 15 }, { label: "Seguro social", amount: 12.4 }, { label: "Medicare", amount: 2.9 }], days_employed: 200 };
    const r = checkPaystub({ age_band: "18+", state: "TX", school_in_session: false }, stub, undefined);
    expect(r.lines.filter((l) => l.key === "deduction").map((l) => l.verdict)).toEqual(["ok", "ok", "ok"]);
    const u = checkPaystub({ age_band: "18+", state: "TX", school_in_session: false }, { ...stub, deductions: [{ label: "Uniforme", amount: 30.3 }] }, undefined);
    expect(u.lines.find((l) => l.key === "deduction")?.verdict).toBe("cant_tell");
  });
});

describe("review of job 730: tax labels", () => {
  test.each(["Withholding for Social Security", "Withholding for Medicare", "Withholding for FICA", "Withheld for OASDI", "Withheld for income tax", "Withholding for local tax", "Withholding for PA tax", "Withholding for state", "State tax withheld for period 12",
    "Retención por Medicare", "Retención por FICA", "Retención por Seguro Social", "Retención de ISR", "ISR", "Ret. estatal", "Imp. ciudad", "Imp. est. CA", "Imp. sobre la renta", "Federal", "Federal withholding"])("%s is a tax", (l) => expect(isTaxLabel(l)).toBe(true));
  test.each(["Imp. locker", "Imp. local uniforme", "Imp. sobre uniforme", "Imp. estuche", "Imp. rentada", "Impuesto uniforme", "Federal Savings", "Caja de ahorro federal", "Withholding for cash shortage", "Withholding for a loan", "Retención por daños"])("%s is a charge to ask about", (l) => expect(isTaxLabel(l)).toBe(false));
});

describe("second review of job 730: tax labels", () => {
  test.each(["Imp. sobre la renta estatal", "Imp. s/renta estatal", "Imp. estatal retenido", "Imp. est. California", "Imp. estatal YTD", "Imp. est. New York", "Imp. federal 2027",
    "Withholding for PA", "Withholding for New York", "Withholding for city", "Withholding for SUI", "Withholding for single", "Tax withheld for December"])("%s is a tax", (l) => expect(isTaxLabel(l)).toBe(true));
  test.each(["Tax withheld for tools", "Withholding for tools", "Withholding for cash drawer", "Withholding for meals", "Imp. estatal uniforme", "Imp. local comedor", "Retención por herramientas"])("%s is a charge to ask about", (l) => expect(isTaxLabel(l)).toBe(false));
});

describe("third review of job 730: tax labels", () => {
  test.each(["FICA withheld for cash tips", "Tax withheld for cash tips", "Social Security withheld for meals", "Tax withheld for training pay", "Imp. estatal sobre la renta"])("%s is a tax", (l) => expect(isTaxLabel(l)).toBe(true));
  test.each(["Tax withheld for tools", "Withholding for training", "Withholding for meals", "Withholding for cash advance", "Imp. estatal sobre uniforme"])("%s is a charge to ask about", (l) => expect(isTaxLabel(l)).toBe(false));
});
