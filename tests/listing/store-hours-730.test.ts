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
