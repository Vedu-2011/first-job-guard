// Wilson 95% interval, precision/recall/F1, exact McNemar. Pure functions.
const Z = 1.96;

export function wilson(k, n) {
  if (n === 0) return { p: null, lo: null, hi: null, k, n };
  const p = k / n;
  const d = 1 + (Z * Z) / n;
  const centre = (p + (Z * Z) / (2 * n)) / d;
  const half = (Z * Math.sqrt((p * (1 - p)) / n + (Z * Z) / (4 * n * n))) / d;
  return { p, lo: Math.max(0, centre - half), hi: Math.min(1, centre + half), k, n };
}

export function prf(tp, fp, fn) {
  const prec = wilson(tp, tp + fp);
  const rec = wilson(tp, tp + fn);
  const f1 = 2 * tp + fp + fn === 0 ? null : (2 * tp) / (2 * tp + fp + fn);
  return { tp, fp, fn, precision: prec, recall: rec, f1 };
}

export const pct = (x) => (x === null || x === undefined ? "n/a" : (100 * x).toFixed(1) + "%");
export const fmtCI = (w) => (w.n === 0 ? "n/a (0)" : `${pct(w.p)} (${w.k}/${w.n}; 95% ${pct(w.lo)}–${pct(w.hi)})`);

// "Rule of three"-style exact upper bound for 0 events in n trials: 1 - 0.025^(1/n)
export function zeroUpper(n) {
  return 1 - Math.pow(0.025, 1 / n);
}

function logChoose(n, k) {
  let s = 0;
  for (let i = 1; i <= k; i++) s += Math.log((n - k + i) / i);
  return s;
}

// Two-sided exact McNemar from the discordant counts b and c.
export function mcnemarExact(b, c) {
  const n = b + c;
  if (n === 0) return 1;
  const m = Math.min(b, c);
  let tail = 0;
  for (let i = 0; i <= m; i++) tail += Math.exp(logChoose(n, i) - n * Math.log(2));
  return Math.min(1, 2 * tail);
}
