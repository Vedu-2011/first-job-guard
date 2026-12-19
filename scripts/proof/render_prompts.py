"""Render every baseline prompt for the proof set, using the FROZEN renderer (never retyped).

Usage: python3 -I scripts/proof/render_prompts.py <out.json>
Fails if a template hash differs from proof/baseline_prompt.json (the freeze).
Writes the prompts to a file only; it prints counts, never case facts.
"""
import hashlib
import importlib.util
import json
import sys
from pathlib import Path

DATA = Path.home() / "Hackathons" / "_data" / "cosmo" / "data"
PROOF = DATA / "proof"


def load_renderer():
    spec = importlib.util.spec_from_file_location("baseline_prompt", DATA / "scripts" / "09_baseline_prompt.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def check_frozen(mod):
    frozen = json.loads((PROOF / "baseline_prompt.json").read_text())
    templates = {"facts": mod.FACTS_TEMPLATE, "week": mod.WEEK_TEMPLATE, "paystub": mod.PAYSTUB_TEMPLATE}
    for name, text in templates.items():
        digest = hashlib.sha256(text.encode()).hexdigest()
        if digest != frozen["template_sha256"][name]:
            sys.exit(f"template '{name}' differs from the freeze: {digest[:16]}")
    if (mod.MODEL, mod.TEMPERATURE, mod.MAX_TOKENS) != (frozen["model"], frozen["temperature"], frozen["max_tokens"]):
        sys.exit("model / temperature / max_tokens differ from the freeze")


def render_all(mod):
    cases = json.loads((PROOF / "cases.json").read_text())
    facts = []
    for case in cases:
        which = case["split"]
        for idx, fact in enumerate(case["facts"]):
            facts.append({
                "set": which, "case_id": case["case_id"], "fact_idx": idx,
                "prompt": mod.render_facts_prompt(fact["age"], fact["what"], case["state"]),
            })
    weeks = json.loads((PROOF / "synthetic" / "weeks.json").read_text())["items"]
    stubs = json.loads((PROOF / "synthetic" / "paystubs.json").read_text())["items"]
    return {
        "facts": facts,
        "weeks": [{"set": "synthetic", "id": w["id"], "prompt": mod.render_week_prompt(w)} for w in weeks],
        "paystubs": [{"set": "synthetic", "id": s["id"], "prompt": mod.render_paystub_prompt(s)} for s in stubs],
    }


def main():
    mod = load_renderer()
    check_frozen(mod)
    out = render_all(mod)
    Path(sys.argv[1]).write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    counts = {}
    for f in out["facts"]:
        counts[f["set"]] = counts.get(f["set"], 0) + 1
    print("prompts:", counts, "weeks", len(out["weeks"]), "paystubs", len(out["paystubs"]))


if __name__ == "__main__":
    main()
