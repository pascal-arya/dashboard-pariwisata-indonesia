export const fmtInt = (n) => Math.round(n).toLocaleString('id-ID');

export const fmtDec = (n, d = 2) =>
  Number(n).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });

export function calcMedian(sortedArr) {
  if (!sortedArr.length) return 0;
  const mid = Math.floor(sortedArr.length / 2);
  return sortedArr.length % 2 === 0
    ? (sortedArr[mid - 1] + sortedArr[mid]) / 2
    : sortedArr[mid];
}

export function calcPcrPrediction(reg) {
  const [pc0, pc1, pc2, pc3] = reg.pcs;
  return 2825078.04 + 497469.26 * pc0 + 30509.17 * pc1 - 110224.37 * pc2 + 620639.18 * pc3;
}

export function calcRegionGap(reg) {
  return Math.max(0, calcPcrPrediction(reg) - reg.y_total);
}

export function calcInfraComparison(regions, items) {
  return items.map(({ key, name }) => {
    const vals = regions.map(r => r.metrics[key].val).sort((a, b) => a - b);
    const med = calcMedian(vals);
    const low = regions.filter(r => r.metrics[key].val < med);
    const hi = regions.filter(r => r.metrics[key].val >= med);
    const avgM = (arr) => (arr.length ? arr.reduce((s, r) => s + r.y_total, 0) / arr.length / 1e6 : 0);
    return { name, k: avgM(low), m: avgM(hi) };
  });
}
