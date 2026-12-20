"""Sort every App-strict miss on v2 into a bucket (job 060 step 1). Reads the saved v2 run; no API calls.
Buckets: a = a rule for it is in the table, but the app's input (or the proof mapping / scoring map) could not express the fact;
b = no rule for it in the table; c = the label is debatable for what the app checks.
Usage: python3 -I scripts/proof/analysis/misses_v2.py > docs/proof/MISSES-V2.md"""
import json, sys, collections, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[3]
RUN = ROOT / "docs/proof/v2/runs/20261220T053354Z-v2/app-outputs.json"

# (case_id, fact_idx, code) -> (bucket, sub-reason key)
B = {}
def put(keys, bucket, why):
    for k in keys:
        B[k] = (bucket, why)

put([("whd20230208-0~jab", 0, "H_GT18_SCHOOL_WEEK"), ("whd20230310", 2, "H_GT18_SCHOOL_WEEK")], "a", "score_stricter_state")
put([("whd20230208-0~jab", 1, "T_TRASH_COMPACTOR"), ("whd20201230", 0, "T_TRASH_COMPACTOR"), ("whd20160718", 0, "T_POWER_MACHINERY"),
     ("whd20221019-0", 0, "T_BAKING_COOKING")], "a", "age_words")
put([("whd20150731", 0, "AGE_UNDER_14"), ("whd20190924-0", 0, "AGE_UNDER_14"), ("whd20230502-0~bauer", 0, "AGE_UNDER_14"),
     ("whd20250728", 0, "AGE_UNDER_14"), ("whd20180719", 0, "AGE_UNDER_14"), ("whd20220912-1~tuscan", 0, "AGE_UNDER_14"),
     ("whd20220207", 0, "AGE_UNDER_14"), ("mn-tonydowns-2023", 0, "AGE_UNDER_14")], "a", "under14_age")
put([("whd20150731", 0, "T_FORKLIFT")], "a", "under14_hazard")
put([("whd20220207", 1, "T_POWER_MACHINERY")], "c", "under14_1415rule")
put([("whd20230206-2", 2, "T_FRYER"), ("whd20260824", 0, "T_FRYER"), ("whd20240306", 1, "T_FRYER"),
     ("whd20220329~fiveguys", 0, "T_FRYER"), ("whd20220912-1~coughlin", 0, "T_FRYER")], "a", "fryer")
put([("whd20211208", 0, "T_DOUGH_MIXER"), ("whd20190108", 0, "T_DOUGH_MIXER")], "a", "dough_mixer")
put([("whd20230907", 0, "T_SAWMILL_WOOD"), ("whd20180917-0", 0, "T_SAWMILL_WOOD"), ("whd20151124-2", 0, "T_SAWMILL_WOOD"),
     ("whd20230310", 1, "T_SAWMILL_WOOD"), ("whd20150731", 1, "T_POWER_MACHINERY"), ("whd20180724", 0, "T_POWER_MACHINERY"),
     ("whd20220907-0", 0, "T_POWER_MACHINERY"), ("whd20250512", 0, "T_POWER_MACHINERY"), ("whd20210713", 0, "T_POWER_MACHINERY"),
     ("mn-tonydowns-2023", 0, "T_MEAT_POULTRY"), ("whd20210525", 0, "T_POWER_MACHINERY")], "a", "machine_task")
put([("whd20210525", 0, "T_ROOFING"), ("whd20230310", 0, "T_ROOFING")], "a", "roofing")
put([("whd20160517", 1, "T_DRIVING"), ("whd20210909", 0, "T_DRIVING"), ("whd20220912-1~dunkin", 1, "T_DRIVING")], "a", "driving_words")
put([("whd20160718", 1, "T_BAKING_COOKING")], "a", "oven_plural")
put([("whd20190924-0", 2, "H_AFTER_9PM"), ("whd20230328-0", 1, "H_AFTER_9PM"), ("whd20250728", 2, "H_AFTER_9PM"),
     ("whd20220719", 0, "H_AFTER_9PM"), ("whd20220314-0~abq", 0, "H_AFTER_9PM")], "a", "clock_words")
put([("whd20190924-0", 3, "H_GT40_NONSCHOOL_WEEK"), ("whd20230328-0", 0, "H_GT40_NONSCHOOL_WEEK"), ("whd20210525", 1, "H_GT8_NONSCHOOL_DAY"),
     ("whd20210525", 1, "H_GT40_NONSCHOOL_WEEK"), ("whd20201019-1", 0, "H_GT8_NONSCHOOL_DAY"), ("whd20201019-1", 0, "H_GT40_NONSCHOOL_WEEK"),
     ("whd20201019-1", 1, "H_GT3_SCHOOL_DAY"), ("whd20201019-1", 1, "H_GT18_SCHOOL_WEEK"), ("whd20230502-0~bell", 1, "H_GT3_SCHOOL_DAY"),
     ("whd20230502-0~bell", 1, "H_GT18_SCHOOL_WEEK"), ("whd20220329~fiveguys", 1, "H_GT18_SCHOOL_WEEK")], "a", "hours_words")
put([("whd20190924-0", 1, "T_FRYER"), ("whd20230502-0~bauer", 1, "H_AFTER_9PM"), ("whd20230502-0~bauer", 2, "T_FRYER")], "c", "under14_1415rule")

WHY = {
    "score_stricter_state": ("The app DID flag the week, but under the state's stricter school-week limit (Florida: 15 h). The scoring map only counted a limit of exactly 18.",
                             "Scoring map: a school-week finding whose hours are over 18 also counts as H_GT18_SCHOOL_WEEK (the federal limit is broken too). Disclosed as a scoring change."),
    "age_words": ("Age written as words (\"under 18\", \"15+\") could not be turned into an age band.",
                  "Age parser takes \"under 18\", \"under 16\", \"N+\" and ranges; each band is checked."),
    "under14_age": ("The app only took ages 14 and up, so a worker under 14 could not be entered at all. The rule is in the table (US.min_age.14, 29 CFR 570.2).",
                    "New age choice \"13 or younger\": the app says the job may break the federal minimum-age rule (14 for most jobs), with the exceptions in plain words."),
    "under14_hazard": ("Hazardous Orders cover every worker under 18, but an under-14 worker could not be entered.",
                       "Under-14 profiles are checked against every Hazardous Order (they apply to all minors)."),
    "fryer": ("The fryer rule is in the table (29 CFR 570.34(c): 14-15 may only use fryers with baskets that raise and lower by themselves), but the app had one \"grill or fryer\" task, so it could only say can't tell.",
              "New task \"Fryer where I lower or lift the basket by hand\" maps to that rule. Plain \"fryer\" still says can't tell (it could be automatic)."),
    "dough_mixer": ("Hazardous Order 11 (bakery machines, 29 CFR 570.62) is in the table, but \"dough mixer\" was mapped to the slicer task, which checks Order 10 instead.",
                    "New task \"Dough or batter mixer\" maps to Order 11 (and 570.33(e) power-driven machinery for 14-15)."),
    "machine_task": ("The Hazardous Order is in the table (Order 4 sawmills, 5 woodworking, 7 hoists/manlifts, 8 metal forming, 10 meat grinders, 14 saws/chippers/cutting discs) but the app had no task to pick for it, so the fact could not be entered.",
                     "New tasks for each machine + a word list (circular saw, chain saw, wood chipper, planer, man lift, grinder, metal press...) so typed or photo-read words map to the right order."),
    "roofing": ("Hazardous Order 16 (roofing, 29 CFR 570.67) is in the table, but the app had no roofing task.",
                "New task \"Roofing or work on a roof\" maps to Order 16."),
    "driving_words": ("The driving rule is in the table (Order 2), but the words \"drove\" / \"operated a motor vehicle\" were not recognised.",
                      "Word list: drove, drive, motor vehicle, car, van, truck."),
    "oven_plural": ("\"pizza ovens\" (plural) was not recognised as baking.", "Word list covers ovens."),
    "clock_words": ("Times written as \"after midnight\", \"between 10 p.m. and 7 a.m.\", \"at about 10:15 p.m.\", \"beyond 9 p.m.\" or \"as late as 1:00 a.m.\" were not read.",
                    "Clock reader in scripts/proof/mapping2.mjs: bound-only times follow jg2's counting rule (exactly at the limit is OK, one minute past is not; \"after 9 PM\" = 9:01 PM)."),
    "hours_words": ("Hours written as \"8 hours a day\", \"40 hours per week\", \"46 hours per workweek\", \"3 hours daily and 18 hours weekly\", \"more than the daily and weekly limits\", or a list that says \"more than\" once were not read.",
                    "Hours reader in scripts/proof/mapping2.mjs reads those forms; \"more than N\" = N h + 1 min, \"as many as N\" = N h."),
    "under14_1415rule": ("A worker under 14 did a 14-15 task or hour (fryer, 2 a.m.). Those rules are written for ages 14 and 15; for a younger child the rule broken is the minimum age itself, which the app now flags.",
                         "No change: the app flags the minimum-age rule for under-14 and does not stretch 14-15 rules to younger children."),
}

def main():
    rows = json.load(open(RUN))
    misses = []
    for f in rows:
        if not f.get("age_stated"):
            continue
        for code in f["labels"]:
            if code in f["app"]["predicted"]:
                continue
            key = (f["case_id"], f["fact_idx"], code)
            if key not in B:
                sys.exit(f"unbucketed miss {key}")
            misses.append((f, code) + B[key])
    by_b = collections.Counter(m[2] for m in misses)
    by_w = collections.Counter(m[3] for m in misses)
    p = print
    p("# Why the rule table missed 59 real violations on v2 (job 060, analysis)")
    p()
    p("v2 was scored once for claims (docs/proof/RESULTS-V2.md). From job 060 on, v2 is an **analysis set**: I looked at every miss to find")
    p("what to fix, so any later v2 number is not a held-out number. Claims will come from a fresh v3. Generated by")
    p("`scripts/proof/analysis/misses_v2.py` from the saved run `docs/proof/v2/runs/20261220T053354Z-v2` (no API calls).")
    p()
    p(f"**{len(misses)} misses** (strict view, facts with an age stated):")
    p()
    p("| Bucket | What it means | Misses |")
    p("|---|---|---|")
    p(f"| (a) | A rule for it is in the table, but the app's input (or the proof's typing or scoring map) could not express the fact | {by_b['a']} |")
    p(f"| (b) | No rule for it in the table | {by_b['b']} |")
    p(f"| (c) | The label is debatable for what the app checks | {by_b['c']} |")
    p()
    p("Bucket (b) is 0 because jg2's table already has the Hazardous Orders these cases needed (2, 4, 5, 7, 8, 10, 11, 12, 14, 16) and the 14-15 task")
    p("rules in 29 CFR 570.33 / 570.34. The app just had no way to enter those tasks. The three orders that WERE missing from the table")
    p("(3 coal mining, 9 other mining, 13 brick and tile) caused no v2 miss; job 060 adds them anyway so the list of orders is complete.")
    p()
    p("## By reason")
    p()
    p("| Bucket | Reason | Misses | Fix in job 060 |")
    p("|---|---|---|---|")
    for why, n in by_w.most_common():
        b = next(m[2] for m in misses if m[3] == why)
        p(f"| ({b}) | {WHY[why][0]} | {n} | {WHY[why][1]} |")
    p()
    p("## Every miss")
    p()
    p("| # | Fact | State | Age | Code | What the release said | Bucket |")
    p("|---|---|---|---|---|---|---|")
    for i, (f, code, b, why) in enumerate(misses, 1):
        what = f["what"].replace("|", "/")
        what = what if len(what) <= 110 else what[:107] + "..."
        p(f"| {i} | {f['case_id']}#{f['fact_idx']} | {f['state']} | {f['age']} | {code} | {what} | ({b}) {why} |")
    p()
    p("Information, not legal advice. Labels are jg3's reading of what the Department of Labor or Minnesota DLI published.")

main()
