import { describe, expect, test } from "vitest";
import { readListing, readRanges } from "@/lib/listing/read";
import { checkListing } from "@/lib/listing/check";

/* Job 730, step 4: more ways an ad says when the STORE is open. None of these is a shift. Made-up ads only. */
const texts = (ad: string) => readRanges(ad).map((r) => r.text);

describe("store hours are not a shift: forms the 710 job left open", () => {
  test.each([
    "Store open Mon-Sat 8am-9pm, Sun 10am-6pm",
    "Restaurante abierto los miércoles 8am-9pm",
    "Gym open 6am-9pm",
    "Our bakery is open 6am-8pm",
  ])("%s", (ad) => expect(texts(ad)).toEqual([]));
});

describe("store hours are not a shift: 24 new forms", () => {
  test.each([
    // A second line of hours, as on a door sign or a photo of one.
    "Store hours: Mon-Fri 8am-9pm, Sat-Sun 9am-6pm",
    "Our shop is open 8am-9pm weekdays and 9am-6pm weekends",
    "Store hours:\nMon-Fri 8am-9pm\nSat 9am-6pm\nSun 12pm-5pm",
    "Store open Mon-Fri 8am-9pm\nSat-Sun 9am-6pm",
    "HOURS OF OPERATION\nMonday - Friday 8:00 AM - 9:00 PM\nSaturday 9:00 AM - 6:00 PM",
    "Store open Mon. to Sat. 8am-9pm",
    // Other names for the hours.
    "Business hours: 8am-9pm",
    "Hours of operation: 8am-9pm",
    "Opening hours 8am-9pm",
    "Store hours are Monday through Saturday, 8am-9pm",
    "We are open Monday through Saturday from 8am to 9pm",
    "Open to the public 8am-9pm",
    "Open 7 days a week, 8am-9pm",
    "Open every day 8am-9pm",
    "8am-9pm (store hours)",
    // Other kinds of places.
    "The library is open 10am-8pm",
    "Supermarket open 7am-10pm",
    "Pharmacy open Mon-Sat 8am-10pm",
    // Spanish.
    "Horario de la tienda: 8am-9pm",
    "Horario de atención: lunes a sábado 8am-9pm",
    "Abierto al público 8am-9pm",
    "Estamos abiertos de lunes a sábado 8am-9pm",
    "La panadería está abierta 6am-8pm",
    "Farmacia abierta de lunes a viernes 8am-9pm, sábado 9am-6pm",
  ])("%s", (ad) => expect(texts(ad)).toEqual([]));

  test("the reported ad has no 'may break', with and without a second line of hours", () => {
    for (const ad of ["Our store is open 8am-9pm daily. Part-time cashier, 12 hours a week.", "Our store is open Mon-Sat 8am-9pm, Sun 10am-6pm. Part-time cashier, 12 hours a week."]) {
      const r = checkListing(readListing(ad), { age_band: "14-15", state: "TX", school_in_session: true });
      expect(r.items.filter((i) => i.verdict === "may_break")).toEqual([]);
    }
  });
});

describe("work times next to those words are still shifts", () => {
  test.each([
    ["Store hours: 8am-9pm\nEvening shift 4pm-10pm", ["4pm-10pm"]],
    ["Store hours:\nMon-Sat 8am-9pm\nShifts:\nMon-Fri 4pm-10pm", ["4pm-10pm"]],
    ["Store hours:\nMon-Sat 8am-9pm\nYou work Sat 4pm-10pm", ["4pm-10pm"]],
    ["Store open Mon-Sat 8am-9pm, Sun shift 10am-6pm", ["10am-6pm"]],
    ["Store open Mon-Sat 8am-9pm, Sun 10am-6pm shift", ["10am-6pm"]],
    ["Store open 8am-9pm, 4pm-10pm", ["4pm-10pm"]],
    ["Store open 8am-9pm, Saturdays 4pm-9pm", ["4pm-9pm"]],
    ["Store open 8am-9pm\nSat 4pm-9pm", ["4pm-9pm"]],
    ["Store open Mon-Sun 8am-9pm\nSat-Sun 4pm-9pm", ["4pm-9pm"]],
    ["Store open 8 a.m.-9 p.m. Sat 4 p.m.-10 p.m.", ["4 p.m.-10 p.m."]],
    ["4pm-9pm, store hours 8am-9pm", ["4pm-9pm"]],
    ["Shift 4pm-9pm\nStore hours 8am-9pm", ["4pm-9pm"]],
    ["Work during business hours 9am-5pm", ["9am-5pm"]],
    ["Must be available during our business hours: 4pm-9pm", ["4pm-9pm"]],
    ["Help keep our busy grocery store open 4pm-9pm", ["4pm-9pm"]],
    ["Must work whenever the gym is open 4pm-9pm", ["4pm-9pm"]],
    ["Gym open shift 4pm-9pm", ["4pm-9pm"]],
    ["Kitchen open 4pm-9pm", ["4pm-9pm"]],
    ["Open Mon-Fri 5am-1pm", ["5am-1pm"]],
    ["Opening shift 5am-1pm", ["5am-1pm"]],
    ["Hours: 4pm-9pm", ["4pm-9pm"]],
    ["Horario: lunes a viernes 4pm-9pm", ["4pm-9pm"]],
    ["Horario de trabajo: 4pm-9pm", ["4pm-9pm"]],
    ["Work schedule:\nMon-Fri 4pm-9pm\nSat 9am-5pm", ["4pm-9pm", "9am-5pm"]],
  ] as const)("%s", (ad, want) => expect(texts(ad)).toEqual(want));
});

describe("review of job 730: a real shift after store hours is never dropped", () => {
  test.each([
    ["Cashier. Store hours: Mon-Sun 8am-9pm\nFri-Sat 3pm-11pm", ["3pm-11pm"]],
    ["Cashier. Our store is open Mon-Sun 8am-9pm. Mon-Fri 4pm-10pm.", ["4pm-10pm"]],
    ["Cashier. Store open 8am-9pm, weekdays 4pm-10pm.", ["4pm-10pm"]],
    ["Store open Mon-Sat 8am-9pm, Sat 4pm-9pm", ["4pm-9pm"]],
    ["Store open 8am-9pm and Mon-Fri 3pm-11pm", ["3pm-11pm"]],
    ["Schedule\nStore open Mon-Sat 8am-9pm\nMon 4pm-10pm\nTue 4pm-10pm\nWed 4pm-10pm", ["4pm-10pm"]],
    ["Tienda abierta de lunes a sábado 8am-9pm. Lunes a viernes 4pm-10pm", ["4pm-10pm"]],
    ["Store open Mon-Fri 8am-9pm\nSat 4pm-10pm", ["4pm-10pm"]],
    ["Store open Mon-Fri 8am-9pm. Sat 9am-5pm.", ["9am-5pm"]],
    ["Store open Mon-Fri 8am-9pm, Sat 5am-1pm", ["5am-1pm"]],
    ["Store open weekdays 8am-9pm, Mon 9am-5pm", ["9am-5pm"]],
    ["Schedule: 9am-5pm business hours.", ["9am-5pm"]],
    ["4pm-9pm business hours", ["4pm-9pm"]],
    ["2 jobs at our bakery open: 5am-1pm", ["5am-1pm"]],
    ["Spots at our gym open weekends 9am-5pm", ["9am-5pm"]],
    ["Job openings: Park open 4pm-9pm", ["4pm-9pm"]],
    ["Open every day 4pm-10pm", ["4pm-10pm"]],
    ["Abierto todos los días 4pm-10pm", ["4pm-10pm"]],
    ["Must be available any time the store is open 4pm-9pm", ["4pm-9pm"]],
    ["You will work the hours the store is open, 4pm-9pm", ["4pm-9pm"]],
    ["Shifts at our store open Mon-Fri 4pm-9pm", ["4pm-9pm"]],
    ["Work whenever our downtown Main Street store is open 4pm-9pm", ["4pm-9pm"]],
    ["Mantén la tienda abierta 4pm-9pm", ["4pm-9pm"]],
    ["Trabajas las horas que la tienda está abierta, 4pm-9pm", ["4pm-9pm"]],
  ] as const)("%s", (ad, want) => expect(texts(ad).map((x) => x.replace(/\.$/, ""))).toEqual(want));

  test.each([
    "Store hours: Mon-Thu 11am-9pm, Fri-Sat 11am-11pm, Sun 12pm-8pm",
    "Now hiring cashiers, our store is open 8am-9pm daily",
    "Abierto todos los días 8am-9pm",
    "Horario de la tienda:\nlunes a viernes 8am-9pm\nsábado 9am-6pm\ndomingo 10am-5pm",
  ])("still store hours: %s", (ad) => expect(texts(ad)).toEqual([]));

  test("a 14-year-old's late shift after store hours may break a rule", () => {
    for (const ad of ["Cashier. Store hours: Mon-Sun 8am-9pm\nFri-Sat 3pm-11pm", "Cashier. Our store is open Mon-Sun 8am-9pm. Mon-Fri 4pm-10pm."])
      expect(checkListing(readListing(ad), { age_band: "14-15", state: "TX", school_in_session: true }).items.some((i) => i.verdict === "may_break")).toBe(true);
  });
});

describe("second review of job 730: real shifts that were dropped", () => {
  test.each([
    // The job words come after the time.
    ["Store open Mon-Fri 8am-9pm\nSat-Sun 10am-8pm cashier shifts", ["10am-8pm"]],
    ["Store open 8am-9pm Mon-Fri\n9am-8pm Saturday shift", ["9am-8pm"]],
    ["Store open Mon-Fri 8am-9pm, Sat 9am-5pm cashier shift", ["9am-5pm"]],
    ["Tienda abierta lunes a viernes 8am-9pm\nsábado 10am-8pm cajero", ["10am-8pm"]],
    // An interview is not the start of a list of store hours.
    ["Orientation Monday 9am-1pm, Tue-Fri 10am-8pm", ["10am-8pm"]],
    ["Hiring event Sat 10am-2pm\nMon-Fri 11am-8pm", ["11am-8pm"]],
    ["Walk-in interviews Mon 9am-12pm\nTue-Fri 9am-5pm", ["9am-5pm"]],
    // The full stop after a day ends the sentence when an afternoon time follows.
    ["Our shop is open Mon-Sun. 4pm-10pm cashier needed.", ["4pm-10pm"]],
    ["Our store is open Mon-Sat. 4pm-9pm, $15/hr.", ["4pm-9pm"]],
    ["We're open Mon-Sun. 4-10pm cashier needed.", ["4-10pm"]],
    // Still shifts after the fixes for the lists below.
    ["Store open Mon-Fri 8am-9pm, Sat 5am-1pm", ["5am-1pm"]],
    ["Store hours: Sun 10am-6pm, Mon-Fri 5am-1pm", ["5am-1pm"]],
    ["Availability: any time the store is open 4pm-9pm", ["4pm-9pm"]],
  ] as const)("%s", (ad, want) => expect(texts(ad)).toEqual(want));

  test("a shift after 'Mon.' keeps its day", () => expect(readRanges("Mon. 4pm-9pm, Sat. 2pm-10pm").map((r) => r.days)).toEqual(["weekday", "weekend"]));
});

describe("second review of job 730: store hours that were read as a shift", () => {
  test.each([
    "Shifts vary (store is open 8am-9pm)",
    "Cashier position (store open 8am-9pm)",
    "Cashier jobs: our store is open 8am-9pm daily",
    "Se busca cajero, turnos flexibles (tienda abierta 8am-9pm)",
    "Store hours: Sun 10am-6pm, Mon-Sat 8am-9pm",
    "Store hours: Sun 12pm-5pm, Mon-Sat 10am-6pm",
    "Store hours: Sun 10am-6pm, Mon-Sat 6am-10pm",
    "Store hours: Mon-Fri 8am-9pm, Sat 9-6pm, Sun 11-5pm",
    "Horario de la tienda: lunes a viernes 8:00-21:00, sábado 9:00-19:00",
    "Interviews Mon. 2pm-4pm",
  ])("%s", (ad) => expect(texts(ad)).toEqual([]));
});

describe("third review of job 730", () => {
  test.each([
    // The next sentence, or words after a comma, dash or bar, are not about the last time in the list.
    ["Store hours: Mon-Fri 8am-9pm, Sat 9am-8pm. Crew members needed.", []],
    ["Store open Mon-Fri 6am-10pm, Sat-Sun 7am-10pm. Shifts 4pm-6pm.", ["4pm-6pm"]],
    ["Now hiring cashiers! Store hours: Mon-Sat 8am-9pm, Sun 10am-6pm. Help wanted, apply inside.", []],
    ["Tienda abierta lunes a sábado 8am-9pm, domingo 10am-9pm. Se busca cajero.", []],
    ["Store hours: Mon-Fri 8am-9pm, Sat-Sun 9am-7pm, now hiring!", []],
    ["Store hours: Mon-Fri 8am-9pm, Sat 9am-6pm - Now hiring cashiers", []],
    ["Store hours: Mon-Sat 8am-9pm, Sun 10am-6pm, flexible shifts available", []],
    ["Store hours: Mon-Sat 8am-9pm, Sun 10am-6pm | Jobs available now", []],
    // Dotted day names before an afternoon opening.
    ["Restaurant open Tues. - Sat. 4pm - 11pm. Hosts wanted.", []],
    ["Restaurant open Mon.-Fri. 4pm-11pm. Dishwashers needed", []],
    ["Pizzeria open Wed., Thu., Fri. 4pm-11pm", []],
    ["We're open Wed. - Sun. 5pm-10pm", []],
    ["Horario de atención: mar. a dom. 5pm-11pm", []],
    // Store words in brackets with hours short enough to be a shift: it could be either, so it stays.
    ["Cashier shifts (store open 4pm-11pm)", ["4pm-11pm"]],
    ["Lifeguard shifts (pool open 6am-2pm)", ["6am-2pm"]],
    ["Work hours: the store is open 4pm-9pm", ["4pm-9pm"]],
    // Long shifts that start before the store does.
    ["Store open Mon-Fri 9am-9pm\nSat-Sun 5am-3pm, $15/hr", ["5am-3pm"]],
    ["Store open Mon-Fri 8am-9pm, Sat 12am-10am", ["12am-10am"]],
    ["Store open Mon-Fri 9am-9pm, Sat 6am-4pm", ["6am-4pm"]],
    // An event on two days.
    ["Hiring event: Fri 10am-4pm, Sat 9am-8pm", []],
    ["Interviews Sat 10am-2pm, Sun 11am-8pm", []],
    ["Open house Saturday 10am-2pm and Sunday 12pm-3pm", []],
  ] as const)("%s", (ad, want) => expect(texts(ad).map((x) => x.replace(/\.$/, ""))).toEqual(want));
});

describe("last review of job 730", () => {
  test.each([
    // More hours than one shift are the store's, even with work words before them.
    ["Work at a busy restaurant open 11am-10pm. No experience needed", []],
    ["Jobs available: restaurant open 11am-10pm", []],
    ["All shifts available our store is open 7am-10pm", []],
    ["hiring for summer jobs store open 9am-8pm", []],
    ["Part-time jobs | Store open 9am-9pm", []],
    ["Must be available to work weekends as our store is open 9am-9pm", []],
    ["Trabajo en restaurante abierto 11am-10pm", []],
    ["Puestos disponibles: tienda abierta 9am-9pm", []],
    // The shifts vary, so the hours in brackets are the store's.
    ["Flexible shifts (store open 10am-6pm)", []],
    ["Shifts vary (store open 7am-3pm)", []],
    ["Turnos flexibles (tienda abierta 10am-6pm)", []],
    // Real shifts.
    ["Our shop is open Mon-Sat. 9am-5pm cashier needed.", ["9am-5pm"]],
    ["Orientation Friday 4pm-6pm, Sat-Sun 9am-5pm", ["9am-5pm"]],
    ["Interviews Mon-Fri 2pm-4pm, weekends 9am-6pm", ["9am-6pm"]],
  ] as const)("%s", (ad, want) => expect(texts(ad)).toEqual(want));
  test("'closed Sun.' does not name the day of the next shift", () => expect(readRanges("We are closed Sun. 3pm-7pm Mon-Fri, $12/hr").map((r) => r.days)).toEqual(["weekday"]));
});
