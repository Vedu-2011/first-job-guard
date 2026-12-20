"""Render the frozen baseline prompts for the v2 held-out facts, in scoring_order. Never retypes the template.

Usage: python3 -I scripts/proof/render_prompts_v2.py <out.json>
Fails if a template hash differs from proof/baseline_prompt.json (the freeze).
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import render_prompts as rp  # noqa: E402

V2 = rp.PROOF / "v2"


def main():
    mod = rp.load_renderer()
    rp.check_frozen(mod)
    cases = {c["case_id"]: c for c in json.loads((V2 / "cases.json").read_text())}
    order = json.loads((V2 / "split.json").read_text())["scoring_order"]
    facts = []
    for cid in order:
        case = cases[cid]
        for idx, fact in enumerate(case["facts"]):
            facts.append({"case_id": cid, "fact_idx": idx, "prompt": mod.render_facts_prompt(fact["age"], fact["what"], case["state"])})
    Path(sys.argv[1]).write_text(json.dumps({"facts": facts}, ensure_ascii=False, indent=1) + "\n")
    print("v2 prompts:", len(facts), "facts in", len(order), "cases")


if __name__ == "__main__":
    main()
