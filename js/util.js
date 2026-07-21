/* util.js: small shared helpers. */

export function num(v, max = 2) {
  return Number(v).toLocaleString("en-US", { maximumFractionDigits: max });
}

// Significant-figure friendly formatting for values that span orders of magnitude.
export function sigfmt(v) {
  const a = Math.abs(v);
  if (a === 0) return "0";
  if (a >= 100) return num(v, 0);
  if (a >= 10) return num(v, 1);
  if (a >= 1) return num(v, 2);
  return num(v, 3);
}
