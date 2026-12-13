export const fmtInt = (n) => Math.round(n).toLocaleString('id-ID');

export const fmtDec = (n, d = 2) =>
  Number(n).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });

export const fmtRpShort = (rp) => {
  const val = Number(rp) || 0;
  if (val >= 1e12) return `Rp ${fmtDec(val / 1e12, 2)} T`;
  if (val >= 1e9) return `Rp ${fmtDec(val / 1e9, 1)} M`;
  if (val >= 1e6) return `Rp ${fmtDec(val / 1e6, 1)} Jt`;
  return `Rp ${fmtInt(val)}`;
};

export function calcMedian(sortedArr) {
  if (!sortedArr.length) return 0;
  const mid = Math.floor(sortedArr.length / 2);
  return sortedArr.length % 2 === 0
    ? (sortedArr[mid - 1] + sortedArr[mid]) / 2
    : sortedArr[mid];
}

export function calcPcrPrediction(reg, modelSummary) {
  const [pc0, pc1, pc2, pc3] = reg.pcs;
  const intercept = modelSummary?.intercept ?? 2944880.19;
  const [b0, b1, b2, b3] = modelSummary?.betas ?? [496088.91, -110744.71, -116080.93, 434890.06];
  return intercept + b0 * pc0 + b1 * pc1 + b2 * pc2 + b3 * pc3;
}

export function calcRegionGap(reg, modelSummary) {
  return Math.max(0, calcPcrPrediction(reg, modelSummary) - reg.y_total);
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

export function calcEconomicImpact(visitsGain, wastedSummary) {
  const gain = Math.max(0, Number(visitsGain) || 0);
  const spendPerVisit = wastedSummary?.spend_per_visit_rp || 1456330;
  const totalRp = gain * spendPerVisit;
  const assumptions = wastedSummary?.assumptions || [];
  const breakdown = assumptions.map((a) => ({
    komponen: a.komponen,
    nilaiPerVisit: a.nilai_rp,
    rp: gain * (a.nilai_rp || 0),
    sharePct: spendPerVisit > 0 ? Math.round(((a.nilai_rp || 0) / spendPerVisit) * 100) : 0
  }));
  return { totalRp, spendPerVisit, breakdown };
}
