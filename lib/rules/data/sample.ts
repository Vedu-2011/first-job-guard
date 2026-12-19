import type { Rule } from "@/lib/schema";

/**
 * SAMPLE rule set (jg1 stand-in until jg2's rules JSON lands in lib/rules/data/).
 * Every quote below was found word-for-word in the saved official page text in ~/Hackathons/_data/cosmo/rules/src/text
 * (see tests/rules/sample-quotes.test.ts). Read on 2026-12-19.
 */
const READ_ON = "2026-12-19";
const ECFR = (n: string) => `https://www.ecfr.gov/current/title-29/section-${n}`;
const CA_CHART = "https://www.dir.ca.gov/dlse/MinorsSummaryCharts.pdf";
const USC206 = "https://www.govinfo.gov/content/pkg/USCODE-2023-title29/html/USCODE-2023-title29-chap8-sec206.htm";
const USC207 = "https://www.govinfo.gov/content/pkg/USCODE-2023-title29/html/USCODE-2023-title29-chap8-sec207.htm";
const T = ["14-15"] as Rule["applies_to"];
const S = ["16-17"] as Rule["applies_to"];
const ALL = ["14-15", "16-17", "18+"] as Rule["applies_to"];

const hazard1415 = (
  id: string, tasks: string[], label: string, label_es: string, quote: string,
  unsure?: string, unsure_es?: string,
): Rule => ({
  id: `US.14-15.banned.${id}`, jurisdiction: "federal", applies_to: T, kind: "hazardous_task",
  params: { tasks, label, label_es, ...(unsure ? { unsure, unsure_es } : {}) },
  plain: `At 14–15, this job task is not allowed: ${label}.`,
  plain_es: `A los 14–15 años, esta tarea no está permitida: ${label_es}.`,
  cite: "29 CFR 570.33", source_url: ECFR("570.33"), source_quote_short: quote, read_on: READ_ON, sample: true,
});

const hazard1617 = (
  id: string, tasks: string[], label: string, label_es: string, cite: string, sec: string, quote: string,
  unsure?: string, unsure_es?: string,
): Rule => ({
  id: `US.16-17.hazard.${id}`, jurisdiction: "federal", applies_to: S, kind: "hazardous_task",
  params: { tasks, label, label_es, ...(unsure ? { unsure, unsure_es } : {}) },
  plain: `Under 18, this is a hazardous job task: ${label}.`,
  plain_es: `Si tienes menos de 18 años, esta tarea es peligrosa: ${label_es}.`,
  cite, source_url: ECFR(sec), source_quote_short: quote, read_on: READ_ON, sample: true,
});

export const SAMPLE_RULES: Rule[] = [
  // ---- Federal hours, ages 14–15 (29 CFR 570.35) ----
  {
    id: "US.14-15.daily_hours", jurisdiction: "federal", applies_to: T, kind: "daily_hours",
    params: { school_day: 3, non_school_day: 8 },
    plain: "At 14–15: up to 3 hours on a school day (Fridays too), up to 8 hours on a day with no school.",
    plain_es: "A los 14–15 años: hasta 3 horas en un día de escuela (viernes también), hasta 8 horas en un día sin escuela.",
    cite: "29 CFR 570.35", source_url: ECFR("570.35"),
    source_quote_short: "Not more than 3 hours in any 1 day when school is in session, including Fridays",
    read_on: READ_ON, sample: true,
  },
  {
    id: "US.14-15.weekly_hours", jurisdiction: "federal", applies_to: T, kind: "weekly_hours",
    params: { school_week: 18, non_school_week: 40 },
    plain: "At 14–15: up to 18 hours in a school week, up to 40 hours in a week with no school.",
    plain_es: "A los 14–15 años: hasta 18 horas en una semana de escuela, hasta 40 en una semana sin escuela.",
    cite: "29 CFR 570.35", source_url: ECFR("570.35"),
    source_quote_short: "Not more than 18 hours in any 1 week when school is in session",
    read_on: READ_ON, sample: true,
  },
  {
    id: "US.14-15.time_window", jurisdiction: "federal", applies_to: T, kind: "time_window",
    params: { earliest: "07:00", latest: "19:00", summer_latest: "21:00" },
    plain: "At 14–15: work only between 7 AM and 7 PM (9 PM from June 1 to Labor Day).",
    plain_es: "A los 14–15 años: trabaja solo entre las 7:00 y las 19:00 (21:00 del 1 de junio al Día del Trabajo).",
    cite: "29 CFR 570.35", source_url: ECFR("570.35"),
    source_quote_short: "Between 7 a.m. and 7 p.m. in any 1 day, except during the summer (June 1 through Labor Day)",
    read_on: READ_ON, sample: true,
  },
  // ---- Federal banned tasks, ages 14–15 (29 CFR 570.33) ----
  hazard1415("baking", ["baking"], "baking", "hornear",
    "All baking and cooking activities except that cooking which is permitted by § 570.34(c)."),
  hazard1415("cooking", ["cooking_grill_fryer"], "cooking", "cocinar",
    "All baking and cooking activities except that cooking which is permitted by § 570.34(c).",
    "Some cooking is allowed at 14–15, like an electric grill with no open flame or a fryer that lifts the basket by itself. Ask what equipment you use.",
    "Algo de cocina está permitido a los 14–15, como una parrilla eléctrica sin llama o una freidora que sube la canasta sola. Pregunta qué equipo usas."),
  hazard1415("food_slicer", ["food_slicer"], "food slicers and mixers", "rebanadoras y batidoras",
    "food slicers, food grinders, food choppers, food processors, food cutters, and food mixers"),
  hazard1415("freezer", ["freezer_meat_cooler"], "work in freezers and meat coolers", "trabajo en congeladores y cámaras de carne",
    "Work in freezers and meat coolers and all work in the preparation of meats for sale",
    "Stepping into a freezer for a moment to grab something can be allowed. Working inside one is not.",
    "Entrar un momento a un congelador para sacar algo puede estar permitido. Trabajar adentro no."),
  hazard1415("driving", ["driving"], "driving for work", "manejar para el trabajo",
    "The operation of motor vehicles; the service as helpers on such vehicles"),
  hazard1415("ladders", ["ladder"], "work on ladders or scaffolds", "trabajo en escaleras o andamios",
    "all work requiring the use of ladders, scaffolds, or their substitutes"),
  hazard1415("power_machinery", ["power_mower", "forklift", "baler_compactor"], "power-driven machines", "máquinas eléctricas o de motor",
    "Occupations that involve operating, tending, setting up, adjusting, cleaning, oiling, or repairing any power-driven machinery"),
  hazard1415("peddling", ["door_to_door_selling"], "selling door to door", "vender de puerta en puerta",
    "Youth peddling, which entails the selling of goods or services to customers at locations other than the youth-employer's establishment"),
  // ---- Federal hazardous orders, ages 16–17 ----
  hazard1617("forklift", ["forklift"], "forklifts and other power hoists", "montacargas y otros elevadores", "29 CFR 570.58", "570.58",
    "The following occupations involved in the operation of power-driven hoisting apparatus are particularly hazardous for minors between 16 and 18 years of age"),
  hazard1617("meat_slicer", ["food_slicer"], "meat slicers", "rebanadoras de carne", "29 CFR 570.61", "570.61",
    "meat slicers, knives (except bacon-slicing machines), headsplitters, and guillotine cutters",
    "Meat slicers are banned under 18. If your slicer only cuts vegetables or cheese, ask your labor office.",
    "Las rebanadoras de carne están prohibidas antes de los 18. Si la tuya solo corta verduras o queso, pregunta en la oficina laboral."),
  hazard1617("baler", ["baler_compactor"], "balers and compactors", "compactadoras y empacadoras", "29 CFR 570.63", "570.63",
    "Occupations involved in the operation of balers, compactors, and paper-products machines (Order 12)"),
  hazard1617("driving", ["driving"], "driving on public roads for work", "manejar en calles públicas para el trabajo", "29 CFR 570.52", "570.52",
    "the occupations of motor-vehicle driver and outside helper on any public road, highway",
    "16-year-olds may not drive for work. Some 17-year-olds may, with strict limits.",
    "A los 16 no se puede manejar para el trabajo. A los 17 a veces sí, con límites estrictos."),
  // ---- Federal pay, all ages ----
  {
    id: "US.min_wage", jurisdiction: "federal", applies_to: ALL, kind: "min_wage",
    params: { hourly: 7.25, youth: { hourly: 4.25, under_age: 20, first_days: 90 } },
    plain: "The federal minimum wage is $7.25 an hour. Under 20, an employer may pay $4.25 for your first 90 days.",
    plain_es: "El salario mínimo federal es $7.25 la hora. Si tienes menos de 20, pueden pagarte $4.25 tus primeros 90 días.",
    cite: "29 U.S.C. 206", source_url: USC206,
    source_quote_short: "$7.25 an hour, beginning 24 months after that 60th day",
    read_on: READ_ON, sample: true,
  },
  {
    id: "US.overtime", jurisdiction: "federal", applies_to: ALL, kind: "overtime",
    params: { weekly_over: 40, multiplier: 1.5 },
    plain: "Hours over 40 in a week are paid at 1.5 times your rate.",
    plain_es: "Las horas de más de 40 en una semana se pagan a 1.5 veces tu tarifa.",
    cite: "29 U.S.C. 207", source_url: USC207,
    source_quote_short: "at a rate not less than one and one-half times the regular rate at which he is employed",
    read_on: READ_ON, sample: true,
  },
  // ---- California, ages 16–17 (Labor Code 1391, DLSE summary chart) ----
  {
    id: "CA.16-17.daily_hours", jurisdiction: "CA", applies_to: S, kind: "daily_hours",
    params: { school_day: 4, non_school_day: 8, day_before_non_school: 8 },
    plain: "In California at 16–17: up to 4 hours on a school day, up to 8 on a day with no school or the day before one.",
    plain_es: "En California a los 16–17: hasta 4 horas en día de escuela, hasta 8 en un día sin escuela o el día antes de uno.",
    cite: "CA Labor Code 1391", source_url: CA_CHART,
    source_quote_short: "4 hours per day on any schoolday", read_on: READ_ON, sample: true,
  },
  {
    id: "CA.16-17.weekly_hours", jurisdiction: "CA", applies_to: S, kind: "weekly_hours",
    params: { school_week: 48, non_school_week: 48 },
    plain: "In California at 16–17: up to 48 hours in a week.",
    plain_es: "En California a los 16–17: hasta 48 horas por semana.",
    cite: "CA Labor Code 1391", source_url: CA_CHART,
    source_quote_short: "48 hours per week [LC 1391(a)(3)]", read_on: READ_ON, sample: true,
  },
  {
    id: "CA.16-17.time_window", jurisdiction: "CA", applies_to: S, kind: "time_window",
    params: { earliest: "05:00", latest: "22:00", latest_before_non_school_min: 1470 },
    plain: "In California at 16–17: work between 5 AM and 10 PM (until 12:30 AM before a day with no school).",
    plain_es: "En California a los 16–17: trabaja entre las 5:00 y las 22:00 (hasta las 0:30 antes de un día sin escuela).",
    cite: "CA Labor Code 1391", source_url: CA_CHART,
    source_quote_short: "5 a.m. – 10 p.m. However, until 12:30", read_on: READ_ON, sample: true,
  },
];
