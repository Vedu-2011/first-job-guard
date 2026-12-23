import { describe, expect, test } from "vitest";
import { readListing } from "@/lib/listing/read";

/** Job 620: phrases that use a task word for something else (found by the 50-ad test; every line here is made up). */
const tasks = (s: string) => readListing(s).tasks;

describe("phrases that are not job duties", () => {
  test.each([
    ["Resume/CV\nAttach\nDropbox\nGoogle Drive\nEnter manually", "driving"],
    ["Share your portfolio with a Google Drive link.", "driving"],
    ["Tell us what drives you.", "driving"],
    ["Curiosity is what really drives us.", "driving"],
    ["You are responsible for driving profitability and tidy shelves.", "driving"],
    ["Help drive store profitability.", "driving"],
    ["We are known for soups, salads and baked goods.", "baking"],
    ["Our cafe sells coffee and fresh baked goods.", "baking"],
    ["Serve ice cream and baked goods.", "baking"],
    ["Engineers review crane and demolition plans.", "crane_hoist"],
    ["Engineers review crane and demolition plans.", "demolition"],
    ["Reviewing plans for cranes, hoists and demolition.", "crane_hoist"],
    ["Reviewing plans for cranes, hoists and demolition.", "demolition"],
    ["Help with preparation of contract drawings & specifications, design calculations and estimates for process mechanical, HVAC, and plumbing systems equipment such as large valves, pumps, engines, hoists, fans, etc.", "crane_hoist"],
    ["Prepare design calculations for pumps, fans and hoists.", "crane_hoist"],
    ["Take part in the inspection of the system for construction, demolition, or alteration to comply with the code.", "demolition"],
    ["Reviews maps, plans, drawings and specifications for the construction, demolition or alteration of structures.", "demolition"],
    ["Prepare design calculations and estimates for mechanical and plumbing systems equipment such as large valves, pumps and hoists.", "crane_hoist"],
  ])("%j does not mean %s", (text, task) => {
    expect(tasks(text)).not.toContain(task);
  });
});

describe("real duties close to those phrases still count", () => {
  test.each([
    ["Attach your resume with Google Drive. Drive the van to customers.", "driving"],
    ["Tell us what drives you. You will be driving to deliver pizzas.", "driving"],
    ["Drive customer orders across town.", "driving"],
    ["Make sandwiches and baked goods every morning.", "baking"],
    ["Prepare baked goods.", "baking"],
    ["Baking bread and selling baked goods.", "baking"],
    ["Review the plans and operate cranes.", "crane_hoist"],
    ["Review crane plans. Operate the crane.", "crane_hoist"],
    ["Review plans, then help with demolition.", "demolition"],
    ["Join our demolition crew.", "demolition"],
    ["Use design drawings to operate hoists.", "crane_hoist"],
    // Found by the reviewer: each of these was hidden by the first version of the fix.
    ["Review plans, demolition, excavation and trenching.", "demolition"],
    ["Duties: review building plans, scaffolding, demolition.", "demolition"],
    ["Follow design drawings to install hoists.", "crane_hoist"],
    ["Read design drawings and erect cranes.", "crane_hoist"],
    ["Follow design drawings, assemble frames and signal the crane.", "crane_hoist"],
    ["Daily inspection of tools, demolition of walls to comply with the work order.", "demolition"],
    ["Drive profitable routes across town.", "driving"],
    ["Bakery helper: scoop, proof and glaze baked goods.", "baking"],
    ["Responsible for baked goods from scratch.", "baking"],
    ["Make bread, rolls, muffins, cookies, cakes, pies, pastries, bagels and other baked goods.", "baking"],
    ["You will make fresh:\nBread\nBaked goods", "baking"],
    ["Cook food including baked goods.", "baking"],
    ["Follow design calculations for cranes and hoists.", "crane_hoist"],
    ["Check design drawings, erect cranes and hoists.", "crane_hoist"],
    ["Follow design drawings for construction and demolition of walls.", "demolition"],
    ["Use design drawings for installation of hoists.", "crane_hoist"],
    ["Work from design drawings for excavation and demolition.", "demolition"],
    ["Review plans for the site, demolition, excavation and trenching.", "demolition"],
    ["Duties\nServe customers\nLoad and unload baked goods from hot racks", "baking"],
    ["Serve customers, weigh, portion and tray baked goods.", "baking"],
  ])("%j means %s", (text, task) => {
    expect(tasks(text)).toContain(task);
  });
});

test("a very long odd ad doesn't freeze the popup", () => {
  const long = "coffee, ".repeat(1250) + "baked goods ".repeat(830);
  const from = performance.now();
  readListing(long);
  expect(performance.now() - from).toBeLessThan(3000);
});
