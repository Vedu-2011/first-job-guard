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
    ["Engineers review crane and demolition plans.", "crane_hoist"],
    ["Engineers review crane and demolition plans.", "demolition"],
    ["Reviewing plans for cranes, hoists and demolition.", "crane_hoist"],
    ["Reviewing plans for cranes, hoists and demolition.", "demolition"],
    ["Prepare design calculations for pumps, fans and hoists.", "crane_hoist"],
    ["Take part in the inspection of the system for construction, demolition, or alteration to comply with the code.", "demolition"],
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
  ])("%j means %s", (text, task) => {
    expect(tasks(text)).toContain(task);
  });
});
