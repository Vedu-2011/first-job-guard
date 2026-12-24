import { describe, expect, test } from "vitest";
import { readListing, readRanges } from "@/lib/listing/read";
import { checkListing } from "@/lib/listing/check";

/* Job 710, FJG-4: when the store is open is not when you work. Made-up ads only.
   A bare "Open 8am-9pm" may be the opening shift, so it is still checked. */
const texts = (ad: string) => readRanges(ad).map((r) => r.text);

describe("FJG-4: a store's opening hours are not a shift", () => {
  test.each(["Store open 8am-9pm", "Store open from 8am to 9pm", "Our store is open 8am-9pm", "The shop is open daily, 8am-9pm", "Restaurant open 7 days a week 11am-10pm", "Stores are open Mon-Sat 8am-9pm",
    "Doors open 8am-9pm", "Store hours: 8am-9pm", "We're open 8am-9pm", "The mall is open 10am-9pm", "Hours: open 8am to 9pm",
    "Tienda abierta 8am-9pm", "Nuestra tienda está abierta todos los días 8am-9pm",
    "Tienda abierta de lunes a sábado 8am-9pm", "Restaurante abierto de martes a domingo 8am-9pm", "Horario: abierto 8am-9pm", "Our store opens 8am-9pm", "Pizzeria open 6 days a week 8am-9pm"])("%s", (ad) => {
    expect(texts(ad)).toEqual([]);
  });
  test("the reported ad: no 'may break' from store hours", () => {
    const ad = "Cashier wanted. Store open 8am-9pm. 12 hours a week.";
    const r = checkListing(readListing(ad), { age_band: "14-15", state: "TX", school_in_session: true });
    expect(r.items.filter((i) => i.verdict === "may_break")).toEqual([]);
  });
  test.each(["Must be open 4pm-9pm", "Shifts open 4pm-9pm", "Position open 4pm-9pm", "Open shifts 4pm-9pm", "Open shift: 4pm-9pm", "Open availability 4pm-9pm", "Now hiring, open positions 4pm-9pm",
    "Store open late, shifts 4pm-9pm", "Help keep the store open 4pm-9pm", "Our store is open and you work 4pm-9pm", "Restaurant opening shift 4pm-9pm", "Shop 4pm-9pm",
    "Keep store open 4pm-9pm", "Need someone to get the store open 4pm-9pm", "Must work when the store is open 4pm-9pm", "Ayuda a mantener la tienda abierta 4pm-9pm", "Store open: 4pm-9pm shift",
    "OPEN MON-FRI 4PM-9PM".toLowerCase(), "Open 4pm-9pm", "Open: 4pm-9pm", "Abierto 4pm-9pm", "Turno abierto 4pm-9pm", "Turno 4pm-9pm"])("still a shift: %s", (ad) => {
    expect(texts(ad)).toEqual(["4pm-9pm"]);
  });
  test("'open' between two shift times is not the start of a line", () => {
    expect(texts("Shifts 3pm-7pm open 4pm-9pm")).toEqual(["3pm-7pm", "4pm-9pm"]);
    expect(texts(`Shifts ${"for a friendly crew ".repeat(6)}open 4pm-9pm`)).toEqual(["4pm-9pm"]);
  });
  test("'Open' can be the name of the opening shift, so it still counts", () => {
    expect(texts("Shifts available:\nOpen 5am-1pm\nClose 3pm-11pm")).toEqual(["5am-1pm", "3pm-11pm"]);
    expect(texts("Open 5am-1pm, Mid 10am-6pm, Close 2pm-10pm")).toEqual(["5am-1pm", "10am-6pm", "2pm-10pm"]);
  });
  test("a shift after the store hours still counts", () => {
    expect(texts("Store open 8am-9pm. Shifts 4pm-10pm.")).toEqual(["4pm-10pm"]);
    expect(texts("Store open 8am-9pm, you work 4pm-10pm")).toEqual(["4pm-10pm"]);
    expect(texts("Store open 8am-9pm\nEvening shift 4pm-10pm")).toEqual(["4pm-10pm"]);
  });
});
