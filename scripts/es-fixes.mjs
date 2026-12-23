// Spanish wording fixes that must survive `npm run sync:rules` (job 646, Dec 23 2026).
// lib/rules/extra/es-fixes.json lists them: id, which review items it fixes (A1-A12), the English it was
// checked against ("en"), the old Spanish ("was") and the new one ("es").

/** Put each fixed Spanish sentence into the synced wording. A rule whose English or Spanish the source has changed since is left alone and reported, never overwritten. */
export function applyEsFixes(wording, fixes) {
  const byId = new Map(wording.map((w) => [w.id, w]));
  const report = { applied: [], already: [], stale: [], missing: [] };
  for (const fix of fixes) {
    const w = byId.get(fix.id);
    if (!w) report.missing.push(fix.id);
    else if (w.en !== fix.en) report.stale.push(fix.id);
    else if (w.es === fix.es) report.already.push(fix.id);
    else if (w.es === fix.was) { w.es = fix.es; report.applied.push(fix.id); }
    else report.stale.push(fix.id);
  }
  return report;
}
