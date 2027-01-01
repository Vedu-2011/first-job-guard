# Before you send anything — job 700

Codex (OpenAI) wrote this part.

Base: origin/next fbbaa7f; branch feat/before-you-send-700. No merge or deploy authorized.

## Plan and observable checks
- Reuse the exact protection and limits from pressureCopy.ts; verify links live.
- Put the shared notice above choices and every actionable draft, including direct extension links, /pushed and Fix my week. Home is a non-actionable fictional sample.
- Offer manager, office, and save-only as equal choices with no selected default. Save-only downloads facts locally, with no send links.
- Remember a read notice only on the device; keep Read again reachable; blocked storage shows full copy.
- Check English/Spanish, no network sends, typecheck, unit, build and browser/axe when load permits.

## Design
Use the existing type, palette, spacing and choice buttons. One vertical reading section above the choices; no modal, new decoration or animation. Existing /pushed wording is the single source of truth.

## Progress
Step 1: existing worktree and branch confirmed clean; /act, extension, /pushed, Fix my week and fictional home sample traced; job 670 read.

Step 2: shared notice added to /act, extension draft, /pushed and Fix my week. /act starts with no selected choice; save-only creates a local text download and has no send controls. Existing school draft remains reachable. Typecheck and targeted lint pass (ran next typegen to create missing ignored Next declarations).

Step 3: full first visit, one-line title plus Read again on later visits; separate versioned EN/ES read flags only. Read, write, storage getter and silent-discard failures keep the full notice. Seven targeted unit tests pass.

Step 4: read both manager tones in EN/ES, listing questions, Fix my week message and /pushed scripts. They ask for clarification or a change, use may/puede, and contain no threat. Existing wording kept; six new draft regression tests pass, including save-only facts/source parity.

## Step 5 — sources opened live, January 1, 2027 (Pacific)

The DOL pages failed in the web reader but opened successfully with curl. Saved response bodies are in `_coord/700-{retaliation,77a,complaints,contacts}-live.html`, outside the repo. Both California sources opened in the web reader.

### Sentence-by-sentence legal review for the next reviewer

English and Spanish render the same existing `PRESSURE_COPY[lang].punish[0..1]` strings; they are not independently rewritten here. The following source fragments are deliberately short. The source page and section are the authority, not this review.

| Sentence shown (English; the same claim is translated in Spanish) | Live source and supporting words | Scope |
| --- | --- | --- |
| “Federal law says a boss can't fire you or treat you worse because you complained about your pay or about child labor rules.” | [DOL Retaliation](https://www.dol.gov/agencies/whd/retaliation), What is retaliation / protected issues: “fires an employee”; “Minimum wage and overtime pay”; “Youth employment”. | Reused job 670 wording about protected complaints; not every workplace disagreement. |
| “You can complain out loud or in writing.” | [Fact Sheet 77A](https://www.dol.gov/agencies/whd/fact-sheets/77a-flsa-prohibiting-retaliation), Prohibitions: “orally”; “in writing”. | Complaints under or related to the FLSA. |
| “Most courts say that covers a complaint to your own boss too.” | [Fact Sheet 77A](https://www.dol.gov/agencies/whd/fact-sheets/77a-flsa-prohibiting-retaliation), Prohibitions: “most courts have ruled that internal complaints to an employer are also protected”. | Keep “most courts”; not a universal guarantee. |
| “This may not cover saying no to a shift, or a complaint about a state rule, like breaks.” | [Fact Sheet 77A](https://www.dol.gov/agencies/whd/fact-sheets/77a-flsa-prohibiting-retaliation), statutory scope: “under or related to this Act”. [DOL Retaliation](https://www.dol.gov/agencies/whd/retaliation), Who is covered: “Coverage differs among WHD’s laws”. | A cautious limit inherited unchanged from 670, not a claim that refusing a shift is never protected. Neither page expressly settles every refusal or state-only complaint. |
| “Your state may have its own protection, so ask your state labor office.” | [DOL state labor offices](https://www.dol.gov/agencies/whd/state/contacts) lists offices; [California procedure](https://www.dir.ca.gov/dlse/RetaliationComplaintProcedure.htm), opening paragraph: “activity protected by a law under the jurisdiction of the Labor Commissioner”. | California is an example of state protection, not evidence about every state. No California-only protection is presented as nationwide. |

### Caution and practical suggestions

- The caution says punishment can still happen, including fewer shifts or losing a job, and explicitly promises no safety. [DOL Retaliation](https://www.dol.gov/agencies/whd/retaliation) gives firing and reduced-hours examples; its hours example concerns FMLA. This is labeled a caution, not a conclusion about the teen's facts or a prediction.
- Talking to a parent/trusted adult and keeping personal copies are practical suggestions, not legal requirements. [DOL complaint guidance](https://www.dol.gov/agencies/whd/contact/complaints) describes investigation of records; [California procedure](https://www.dir.ca.gov/dlse/RetaliationComplaintProcedure.htm), Preparing a Complaint, says “retain the originals for your records”.
- [DOL complaint guidance](https://www.dol.gov/agencies/whd/contact/complaints) supplies “Call 1-866-487-9243” and answers questions. The notice links that source beside the phone, the existing [state office list](https://www.dol.gov/agencies/whd/state/contacts), and the language-matched `/pushed` route.
- “The app never sends a message or files a complaint” describes app behavior. The choices only generate local text, copy/download it, or open a user-chosen external destination. Nothing is posted to a government office.

### California-only sources and omitted claims

[Current California procedure](https://www.dir.ca.gov/dlse/RetaliationComplaintProcedure.htm) and [Filing a Retaliation Complaint PDF](https://www.dir.ca.gov/dlse/FilingARetaliationComplaint1.pdf) were both opened. The PDF is dated June 2017 and gives an older general filing deadline than the current procedure. No deadline, remedy amount, or confidentiality promise was added. California-specific material is not used to expand federal protection. No new statistics.

The exact job 670 limits take precedence over shortening the rights paragraph: that part retains its five short sentences; caution is two sentences and contacts are links. A legal reviewer can shorten the shared wording later if needed.

Step 6: no researcher name, institution, personal quotation or endorsement was added. The notice cites government guidance only. Existing published study citations were left alone. AI-use credit for this contribution is recorded in CREDITS.md.

Step 7: searched all tracked repo text plus hidden/untracked source text (excluding dependencies, build output and Git internals), and all story text, for the denied-attribution name/contact and quotation context. No matching public repo text required removal. Four private story contact/draft files need their owner’s no-quote annotation before any public reuse; their paths are recorded privately in the handoff. Published studies remain intact.

Step 8: `git diff fbbaa7f --exit-code -- lib/rules lib/schema lib/listing` passes with no changes. Existing checking and rule data are untouched; only draft presentation, the save-only header, read-marker behavior and tests changed.
