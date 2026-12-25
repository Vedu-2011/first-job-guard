"""Render every v3 input: the plain-AI prompts and, for the legal weeks, the story a teen would type.

Usage: python3 -I scripts/proof/render_prompts_v3.py <out.json>
Real-case facts use the FROZEN facts template, unchanged (same as v2). The legal weeks are not California
only, so their prompt is the frozen week template with three stated changes (PRE-RUN.md): the state's own
law instead of "California if the state is California", one extra code STATE_OTHER, and the job line also
carries the tasks and the stated facts. Writes prompts to a file only; prints counts, never case facts.
"""
import datetime as dt
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render_prompts as rp  # noqa: E402

V3 = rp.PROOF / "v3"

STATES = {"CA": "California", "WA": "Washington", "OR": "Oregon", "MN": "Minnesota", "NY": "New York", "TX": "Texas",
          "FL": "Florida", "IL": "Illinois", "PA": "Pennsylvania", "VA": "Virginia", "NJ": "New Jersey",
          "TN": "Tennessee", "OH": "Ohio"}
TASKS = {"cashier": "running the register", "stocking": "stocking shelves", "cleaning": "cleaning",
         "food_prep_cold": "making cold food", "cooking_grill_fryer": "cooking on the grill and fryer"}
CA_ONLY = "under California child labor law if the state is California"
ANY_STATE = "under the child labor law of the state named below"
STATE_CODE = ("STATE_OTHER", "any other hours, meal-break or days-per-week rule of the state named below")
PERMIT = "I have a work permit on file."


def also_true(week):
    return " ".join([PERMIT] + week["stated_facts"])


def tasks_of(week):
    return ", ".join(TASKS[t] for t in week["tasks"])


def week_prompt(mod, week):
    if mod.WEEK_TEMPLATE.count(CA_ONLY) != 1:
        sys.exit("week template changed: cannot make the any-state variant")
    school = week["school"]
    if school["in_session_that_week"]:
        school_line = f"School is in session this week. School hours on school days: {school['school_hours_on_school_days']}."
    else:
        school_line = "School is closed all week (no school days)."
    return mod.WEEK_TEMPLATE.replace(CA_ONLY, ANY_STATE).format(
        codes=mod._codes_block(mod.week_codes() + [STATE_CODE]), state=STATES[week["state"]],
        age=week["teen"]["age"], job=f"{week['job']}\nTasks: {tasks_of(week)}\nAlso true: {also_true(week)}",
        school_line=school_line, days=mod.render_week_text(week),
        total_line=f"Week total: {week['week_total_hours']:.1f} h.")


def week_story(week):
    """The same week the way a teen might type it (one line per stretch of work)."""
    in_session = week["school"]["in_session_that_week"]
    hours = f" School hours on school days are {week['school']['school_hours_on_school_days']}." if in_session else ""
    lines = [f"I'm {week['teen']['age']}. I work as a {week['job']}. My tasks: {tasks_of(week)}. {also_true(week)}{hours}",
             "A gap between two entries on the same day is unpaid.",
             "Here is my work week " + ("(school is in session):" if in_session else "(no school this week):")]
    for day in week["days"]:
        name = dt.date.fromisoformat(day["date"]).strftime("%A")
        tag = "(school day)" if day["school_day"] else "(no school)"
        for sh in day["shifts"]:
            lines.append(f"{name} {day['date']} {tag}: {sh['start'][11:16]} to {sh['end'][11:16]}")
    lines.append(f"Week total: {week['week_total_hours']:g} hours.")
    return "\n".join(lines)


def main():
    mod = rp.load_renderer()
    rp.check_frozen(mod)
    cases = {c["case_id"]: c for c in json.loads((V3 / "cases.json").read_text())}
    order = json.loads((V3 / "split.json").read_text())["scoring_order"]
    facts = []
    for cid in order:
        case = cases[cid]
        for idx, fact in enumerate(case["facts"]):
            facts.append({"case_id": cid, "fact_idx": idx,
                          "prompt": mod.render_facts_prompt(fact["age"], fact["what"], case["state"])})
    weeks = json.loads((V3 / "legal_weeks.json").read_text())["items"]
    out_weeks = [{"id": w["id"], "prompt": week_prompt(mod, w), "story": week_story(w)} for w in weeks]
    Path(sys.argv[1]).write_text(json.dumps({"facts": facts, "weeks": out_weeks}, ensure_ascii=False, indent=1) + "\n")
    print("v3 prompts:", len(facts), "facts in", len(order), "cases;", len(out_weeks), "legal weeks")


if __name__ == "__main__":
    main()
