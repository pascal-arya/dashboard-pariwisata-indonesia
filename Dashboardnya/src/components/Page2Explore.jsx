import React, { useMemo, useState } from 'react';
import { calcInfraComparison, calcMedian, calcRegionGap, fmtDec, fmtInt, fmtRpShort } from '../utils/analytics.js';

const ODTW_KEY = 'Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)';
const HOTEL_KEY = 'Jumlah Kamar yang Tersedia pada Hotel Bintang';
const KLINIK_KEY = 'Jumlah Klinik Pratama';
const JALAN_KEY = 'Panjang Jalan (km)';
const RM_KEY = 'Jumlah Rumah Makan dan Restoran';
const CRIME_KEY = 'Risiko Kriminalitas (Crime Rate)';

const P2_INFRA_ITEMS = [
  { key: 'Jumlah Akomodasi yang Tersedia pada Hotel Bintang', name: 'Hotel Bintang' },
  { key: 'Jumlah Klinik Pratama', name: 'Klinik Pratama' },
  { key: 'Jumlah Akomodasi yang Tersedia pada Hotel Nonbintang', name: 'Akom. Nonbintang' },
  { key: RM_KEY, name: 'Rumah Makan' },
  { key: JALAN_KEY, name: 'Panjang Jalan' },
  { key: CRIME_KEY, name: 'Crime Rate' },
  { key: 'Jumlah Rumah Sakit Umum', name: 'RS Umum' },
  { key: 'Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)', name: 'Potensi ODTW' }
];

const CORR_KEYS = [
  'Jumlah Tempat Tidur yang Tersedia pada Hotel Bintang',
  'Jumlah Kamar yang Tersedia pada Hotel Bintang',
  'Jumlah Akomodasi yang Tersedia pada Hotel Bintang',
  'Jumlah Tempat Tidur yang Tersedia pada Hotel Nonbintang',
  CRIME_KEY,
  RM_KEY,
  JALAN_KEY,
  'Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)'
];

function getParadoxInfo(r, medOdtw, medY) {
  const hiO = r.metrics[ODTW_KEY].val >= medOdtw;
  const hiY = r.y_total >= medY;
  if (hiO && !hiY) return { code: 'hl', label: 'Banyak ODTW, Sepi Wisatawan', color: '#e11d48' };
  if (!hiO && hiY) return { code: 'lh', label: 'Sedikit ODTW, Ramai Wisatawan', color: '#0284c7' };
  if (hiO && hiY) return { code: 'hh', label: 'Banyak ODTW & Ramai Wisatawan', color: '#059669' };
  return { code: 'll', label: 'ODTW & Wisatawan Rendah', color: '#cbd5e1' };
}

function getVal(r, key) {
  if (key === 'y_total') return r.y_total;
  if (key === 'wasted_value_rp') return r.wasted?.wasted_value_rp ?? 0;
  return r.metrics[key]?.val ?? 0;
}

function describeCorr(r) {
  const abs = Math.abs(r);
  if (abs >= 0.5) return 'Korelasi Kuat';
  if (abs >= 0.3) return 'Korelasi Sedang';
  return 'Korelasi Lemah';
}

export default function Page2Explore({ data, mapPaths, onGoRecommend }) {
  const ms = data.model_summary;
  const paradoxMedOdtw = ms?.med_odtw ?? 31;
  const paradoxMedY = ms?.med_y ?? 1894233;

  const infraComp = useMemo(() => calcInfraComparison(data.regions, P2_INFRA_ITEMS), [data]);
  const [metricKey, setMetricKey] = useState('paradox');
  const [rankMode, setRankMode] = useState('model');
  const [scatterXKey, setScatterXKey] = useState(ODTW_KEY);
  const [highlightReg, setHighlightReg] = useState(null);
  const [paradoxFilt, setParadoxFilt] = useState('ALL');
  const [minY, setMinY] = useState(0);
  const [minOdtw, setMinOdtw] = useState(0);
  const [minHotel, setMinHotel] = useState(0);
  const [minKlinik, setMinKlinik] = useState(0);

  const [mapTip, setMapTip] = useState(null);
  const [scatTip, setScatTip] = useState(null);
  const [histTip, setHistTip] = useState(null);
  const [infraTip, setInfraTip] = useState(null);

  const varMap = useMemo(() => Object.fromEntries(data.variables.map(v => [v.key, v])), [data]);
  const regMap = useMemo(() => Object.fromEntries(data.regions.map(r => [r.name, r])), [data]);

  const filteredRegs = useMemo(() => data.regions.filter(r =>
    (r.y_total / 1e6) >= minY &&
    r.metrics[ODTW_KEY].val >= minOdtw &&
    r.metrics[HOTEL_KEY].val >= minHotel &&
    r.metrics[KLINIK_KEY].val >= minKlinik &&
    (paradoxFilt === 'ALL' || getParadoxInfo(r, paradoxMedOdtw, paradoxMedY).code === paradoxFilt)
  ), [data, minY, minOdtw, minHotel, minKlinik, paradoxFilt, paradoxMedOdtw, paradoxMedY]);

  const filteredSet = useMemo(() => new Set(filteredRegs.map(r => r.name)), [filteredRegs]);
  const baseRegs = filteredRegs.length ? filteredRegs : data.regions;
  const activeMetKey = metricKey === 'paradox' ? 'y_total' : metricKey;
  const maxVal = useMemo(() => Math.max(...data.regions.map(r => getVal(r, activeMetKey)), 1), [data, activeMetKey]);

  const sumY = filteredRegs.reduce((s, r) => s + r.y_total, 0);
  const sumOdtw = filteredRegs.reduce((s, r) => s + r.metrics[ODTW_KEY].val, 0);
  const avgY = filteredRegs.length ? sumY / filteredRegs.length : 0;
  const avgHotel = filteredRegs.length ? filteredRegs.reduce((s, r) => s + r.metrics[HOTEL_KEY].val, 0) / filteredRegs.length : 0;

  const toggleHl = (name) => setHighlightReg(prev => prev === name ? null : name);
  const resetFilters = () => {
    setMinY(0); setMinOdtw(0); setMinHotel(0); setMinKlinik(0); setParadoxFilt('ALL');
  };

  // Scatter calculations
  const xMeta = varMap[scatterXKey];
  const pts = data.regions.map(r => ({
    name: r.name, x: r.metrics[scatterXKey].val, y: r.y_total / 1e6,
    color: r.cluster_color, cluster: r.cluster_short
  }));
  const xs = [...pts].map(p => p.x).sort((a, b) => a - b);
  const ys = [...pts].map(p => p.y).sort((a, b) => a - b);
  const medX = calcMedian(xs);
  const medY = calcMedian(ys);
  const xMax = Math.max(...xs) * 1.08 || 10;
  const yMax = Math.max(...ys) * 1.08 || 8;
  const pad = { l: 54, r: 22, t: 22, b: 42 };
  const pW = 560 - pad.l - pad.r, pH = 355 - pad.t - pad.b;
  const sx = x => pad.l + (x / xMax) * pW;
  const sy = y => pad.t + pH - (y / yMax) * pH;

  // Top 8 Wasted Potential (Model Gap vs Wasted Value Rp)
  const wastedList = useMemo(() => {
    if (rankMode === 'wasted' && data.wasted_all_regions?.length) {
      return data.wasted_all_regions
        .filter(w => w.wasted_value_rp > 0)
        .map(w => ({ name: w.name, gap: w.wasted_value_rp, modeled: Boolean(regMap[w.name]) }))
        .sort((a, b) => b.gap - a.gap)
        .slice(0, 8);
    }
    return baseRegs.map(r => {
      const gap = calcRegionGap(r, ms);
      return { name: r.name, gap, modeled: true };
    }).sort((a, b) => b.gap - a.gap).slice(0, 8);
  }, [rankMode, baseRegs, data.wasted_all_regions, regMap, ms]);
  const maxGap = Math.max(...wastedList.map(w => w.gap), 1);

  // Histogram
  const bins = 6;
  const binSize = maxVal / bins;
  const binData = Array.from({ length: bins }, (_, b) => {
    const lo = b * binSize, hi = (b + 1) * binSize;
    const mem = baseRegs.filter(r => {
      const v = getVal(r, activeMetKey);
      return b === bins - 1 ? (v >= lo && v <= hi) : (v >= lo && v < hi);
    });
    return { lo, hi, count: mem.length, names: mem.map(m => m.name) };
  });
  const maxBin = Math.max(...binData.map(b => b.count), 1);
  const valsAll = baseRegs.map(r => getVal(r, activeMetKey)).sort((a, b) => a - b);
  const meanV = valsAll.reduce((a, b) => a + b, 0) / valsAll.length;
  const medV = calcMedian(valsAll);
  const fStat = v => {
    if (activeMetKey === 'y_total') return `${(v / 1e6).toFixed(2).replace('.', ',')} jt`;
    if (activeMetKey === 'wasted_value_rp') return fmtRpShort(v);
    return fmtInt(v);
  };
  const odtwCorr = varMap[ODTW_KEY]?.corr_y ?? 0.25;

  return (
    <section>
      <div className="action-banner">
        <span className="action-step">02 &bull; Pembuktian Data</span>
        <div className="action-title-txt">
          Korelasi ODTW terhadap kunjungan lemah (r = {odtwCorr >= 0 ? '+' : ''}{odtwCorr.toFixed(2).replace('.', ',')}); Hotel Bintang adalah penggerak utama yang signifikan secara statistik ({data.regions.length} Kab/Kota).
        </div>
      </div>

      <div className="p2-layout">
        <aside className="p2-sidebar">
          <div className="p2-side-panel">
            <div className="p2-side-title">Filter Kategori Paradoks</div>
            <div className="city-chips">
              {[
                { id: 'ALL', label: 'Semua' },
                { id: 'hl', label: 'ODTW Tinggi, Sepi' },
                { id: 'lh', label: 'ODTW Sedikit, Ramai' },
                { id: 'hh', label: 'Keduanya Tinggi' },
                { id: 'll', label: 'Keduanya Rendah' }
              ].map(o => (
                <button key={o.id} type="button" className={`city-chip ${paradoxFilt === o.id ? 'selected' : ''}`} onClick={() => setParadoxFilt(o.id)}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p2-side-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="p2-side-title">Filter Ambang Batas</span>
              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--accent)' }}>{filteredRegs.length} / {data.regions.length}</span>
            </div>
            <div className="p2-slider-grp">
              <div className="p2-slider-hdr"><span>Min. Wisatawan</span><span className="p2-slider-val">{minY.toString().replace('.', ',')} jt</span></div>
              <input className="p2-range" type="range" min="0" max="7" step="0.5" value={minY} onChange={e => setMinY(parseFloat(e.target.value))} />
            </div>
            <div className="p2-slider-grp">
              <div className="p2-slider-hdr"><span>Min. Potensi ODTW</span><span className="p2-slider-val">{minOdtw} objek</span></div>
              <input className="p2-range" type="range" min="0" max="220" step="10" value={minOdtw} onChange={e => setMinOdtw(parseInt(e.target.value, 10))} />
            </div>
            <div className="p2-slider-grp">
              <div className="p2-slider-hdr"><span>Min. Kamar Hotel Bintang</span><span className="p2-slider-val">{fmtInt(minHotel)} kamar</span></div>
              <input className="p2-range" type="range" min="0" max="8000" step="500" value={minHotel} onChange={e => setMinHotel(parseInt(e.target.value, 10))} />
            </div>
            <div className="p2-slider-grp">
              <div className="p2-slider-hdr"><span>Min. Klinik Pratama</span><span className="p2-slider-val">{fmtInt(minKlinik)} unit</span></div>
              <input className="p2-range" type="range" min="0" max="450" step="25" value={minKlinik} onChange={e => setMinKlinik(parseInt(e.target.value, 10))} />
            </div>
            <button type="button" className="btn-pill" onClick={resetFilters} style={{ width: '100%', padding: '6px 10px', fontSize: '0.73rem' }}>
              Reset Semua Filter
            </button>
          </div>

          <div className="p2-side-panel">
            <div className="p2-side-title">Ringkasan Daerah Tersaring</div>
            <div className="p2-paradox-mini">
              <div className="p2-pm-box"><div className="p2-pm-num" style={{ color: 'var(--accent)' }}>{(sumY / 1e6).toFixed(1).replace('.', ',')} jt</div><div className="p2-pm-lbl">Total Wisatawan</div></div>
              <div className="p2-pm-box"><div className="p2-pm-num">{fmtInt(sumOdtw)}</div><div className="p2-pm-lbl">Total ODTW</div></div>
              <div className="p2-pm-box"><div className="p2-pm-num">{(avgY / 1e6).toFixed(2).replace('.', ',')} jt</div><div className="p2-pm-lbl">Rata-rata Wisatawan</div></div>
              <div className="p2-pm-box"><div className="p2-pm-num">{fmtInt(avgHotel)}</div><div className="p2-pm-lbl">Rata-rata Kmr Bintang</div></div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                {highlightReg ? <>Sorot: <strong style={{ color: 'var(--accent)' }}>{highlightReg}</strong></> : 'Klik daerah di peta/grafik untuk sorot'}
              </span>
              {highlightReg && <button type="button" className="btn-pill" onClick={() => setHighlightReg(null)} style={{ padding: '4px 8px', fontSize: '0.68rem' }}>Reset</button>}
            </div>
            {highlightReg && (
              <button type="button" className="p2-rec-btn" onClick={() => onGoRecommend(highlightReg)}>
                Lihat Rekomendasi {highlightReg} &rarr;
              </button>
            )}
          </div>
        </aside>

        <div>
          <div className="p2-grid-3">
            {/* Map */}
            <div className="card" style={{ padding: '11px 13px' }}>
              <div className="card-header" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                <div>
                  <div className="card-title">Peta Paradoks ODTW</div>
                  <div className="card-sub">{metricKey === 'paradox' ? 'Merah = Banyak ODTW tapi sepi' : 'Gradasi nilai terpilih'}</div>
                </div>
                <select className="select-clean" value={metricKey} onChange={e => setMetricKey(e.target.value)} style={{ fontSize: '0.72rem', padding: '4px 8px', maxWidth: 165 }}>
                  <option value="paradox">Paradoks ODTW vs Wisatawan</option>
                  <option value="y_total">Total Pengunjung 2025</option>
                  <option value="wasted_value_rp">Wasted Value (Rp)</option>
                  <option value={ODTW_KEY}>Potensi ODTW</option>
                  <option value={HOTEL_KEY}>Kamar Hotel Bintang</option>
                  <option value={KLINIK_KEY}>Klinik Pratama</option>
                  <option value={RM_KEY}>Rumah Makan &amp; Restoran</option>
                  <option value={JALAN_KEY}>Panjang Jalan (km)</option>
                  <option value={CRIME_KEY}>Risiko Kriminalitas</option>
                </select>
              </div>
              <div className="map-wrap" style={{ padding: 4 }} onMouseLeave={() => setMapTip(null)}>
                <svg viewBox="0 0 800 560" style={{ width: '100%', maxHeight: 178, display: 'block' }}>
                  {mapPaths.map(mp => {
                    const r = regMap[mp.name];
                    if (!r) return <path key={mp.name} className="map-region na-region" d={mp.d} onMouseEnter={() => setMapTip({ name: mp.name, info: data.na_reasons?.[mp.name] || 'Data NA' })} />;
                    let fill;
                    if (metricKey === 'paradox') {
                      fill = getParadoxInfo(r, paradoxMedOdtw, paradoxMedY).color;
                    } else {
                      const t = Math.pow(getVal(r, activeMetKey) / maxVal, 0.55);
                      fill = `rgb(${Math.round(255 - t * 23)},${Math.round(237 - t * 155)},${Math.round(230 - t * 185)})`;
                    }
                    const isSel = highlightReg === r.name;
                    const isDim = (!filteredSet.has(r.name)) || (highlightReg && highlightReg !== r.name);
                    return (
                      <path
                        key={mp.name}
                        className={`map-region clickable ${isSel ? 'selected' : ''} ${isDim ? 'dimmed' : ''}`}
                        d={mp.d}
                        fill={fill}
                        onClick={() => toggleHl(r.name)}
                        onMouseEnter={() => setMapTip({ name: r.name, info: metricKey === 'paradox' ? getParadoxInfo(r, paradoxMedOdtw, paradoxMedY).label : activeMetKey === 'wasted_value_rp' ? fmtRpShort(getVal(r, activeMetKey)) : `${fmtInt(getVal(r, activeMetKey))}` })}
                      />
                    );
                  })}
                  {mapPaths.filter(mp => !mp.name.startsWith('Kota ')).map(mp => (
                    <text key={`lbl-${mp.name}`} className="map-label" x={mp.cx} y={mp.cy}>{mp.name}</text>
                  ))}
                </svg>
                {mapTip && <div className="tooltip" style={{ left: 10, top: 10 }}><strong>{mapTip.name}</strong><br />{mapTip.info}</div>}
              </div>
            </div>

            {/* Scatter */}
            <div className="card" style={{ padding: '11px 13px' }}>
              <div className="card-header" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                <div>
                  <div className="card-title">Hubungan Fasilitas vs Wisatawan</div>
                  <div className="card-sub">{describeCorr(xMeta.corr_y)} (r = {xMeta.corr_y >= 0 ? '+' : ''}{xMeta.corr_y.toFixed(2).replace('.', ',')}) &bull; Garis = Median</div>
                </div>
                <select className="select-clean" value={scatterXKey} onChange={e => setScatterXKey(e.target.value)} style={{ fontSize: '0.72rem', padding: '4px 8px', maxWidth: 155 }}>
                  {data.variables.map(v => <option key={v.key} value={v.key}>X: {v.label}</option>)}
                </select>
              </div>
              <div className="svg-wrap" style={{ padding: 4 }} onMouseLeave={() => setScatTip(null)}>
                <svg viewBox="0 0 560 355" style={{ width: '100%', maxHeight: 178, display: 'block' }}>
                  <rect x={sx(medX)} y={sy(medY)} width={pad.l + pW - sx(medX)} height={pad.t + pH - sy(medY)} fill="#fff1f2" opacity="0.65" />
                  <rect x={pad.l} y={pad.t} width={sx(medX) - pad.l} height={sy(medY) - pad.t} fill="#f0f9ff" opacity="0.65" />
                  <line x1={sx(medX)} y1={pad.t} x2={sx(medX)} y2={pad.t + pH} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth="1.2" />
                  <line x1={pad.l} y1={sy(medY)} x2={pad.l + pW} y2={sy(medY)} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth="1.2" />
                  <text x={pad.l + pW / 2} y={347} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#475569">{xMeta.label}</text>
                  <text x={14} y={pad.t + pH / 2} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#475569" transform={`rotate(-90 14 ${pad.t + pH / 2})`}>Total Pengunjung 2025 (Juta)</text>
                  {pts.map(pt => {
                    const isHl = highlightReg === pt.name;
                    const op = !filteredSet.has(pt.name) ? 0.15 : (highlightReg && !isHl) ? 0.28 : 1;
                    return (
                      <circle
                        key={pt.name} cx={sx(pt.x)} cy={sy(pt.y)} r={isHl ? 8.5 : 5.8}
                        fill={pt.color} stroke={isHl ? '#18181b' : '#ffffff'} strokeWidth={isHl ? 2.5 : 1.5}
                        opacity={op} style={{ cursor: 'pointer' }}
                        onClick={() => toggleHl(pt.name)}
                        onMouseEnter={() => setScatTip(pt)}
                      />
                    );
                  })}
                </svg>
                {scatTip && <div className="tooltip" style={{ left: 10, top: 10 }}><strong>{scatTip.name}</strong> ({scatTip.cluster})<br />{xMeta.label}: <strong>{fmtInt(scatTip.x)}</strong><br />Wisatawan: <strong>{scatTip.y.toFixed(2).replace('.', ',')} jt</strong></div>}
              </div>
            </div>

            {/* Top 8 Wasted Potential */}
            <div className="card" style={{ padding: '11px 13px' }}>
              <div className="card-header" style={{ marginBottom: 6, flexWrap: 'wrap', gap: 4 }}>
                <div>
                  <div className="card-title">Top 8 Potensi Belum Tergarap</div>
                  <div className="card-sub">{rankMode === 'wasted' ? 'Wasted Value ODTW (27 Kab/Kota)' : 'Selisih potensi model vs realisasi'}</div>
                </div>
                <div style={{ display: 'inline-flex', gap: 4 }}>
                  <button type="button" className={`btn-pill ${rankMode === 'model' ? 'active' : ''}`} style={{ padding: '3px 8px', fontSize: '0.67rem' }} onClick={() => setRankMode('model')}>Model (Jt)</button>
                  <button type="button" className={`btn-pill ${rankMode === 'wasted' ? 'active' : ''}`} style={{ padding: '3px 8px', fontSize: '0.67rem' }} onClick={() => setRankMode('wasted')}>Wasted (Rp)</button>
                </div>
              </div>
              <div className="p2-bars-compact">
                {wastedList.map((item, idx) => (
                  <div
                    key={item.name}
                    className={`p2-rank-row ${highlightReg === item.name ? 'active' : ''}`}
                    style={!item.modeled ? { opacity: 0.72, cursor: 'default' } : undefined}
                    onClick={() => item.modeled && toggleHl(item.name)}
                    title={!item.modeled ? 'Wilayah NA pada model PCR 21 daerah' : undefined}
                  >
                    <span className="p2-rank-name">{idx + 1}. {item.name}{!item.modeled ? ' (NA)' : ''}</span>
                    <div className="p2-bar-track"><div className="p2-bar-fill sig" style={{ width: `${Math.max(4, (item.gap / maxGap) * 100)}%` }} /></div>
                    <span className="p2-rank-val">{rankMode === 'wasted' ? fmtRpShort(item.gap) : `+${(item.gap / 1e6).toFixed(2).replace('.', ',')} jt`}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="p2-grid-3" style={{ marginBottom: 0 }}>
            {/* Histogram */}
            <div className="card" style={{ padding: '11px 13px' }}>
              <div className="card-header" style={{ marginBottom: 6 }}>
                <div>
                  <div className="card-title">Sebaran &amp; Ketimpangan</div>
                  <div className="card-sub">Distribusi daerah berdasarkan metrik peta</div>
                </div>
              </div>
              <div className="svg-wrap" style={{ padding: 4 }} onMouseLeave={() => setHistTip(null)}>
                <svg viewBox="0 0 520 210" style={{ width: '100%', maxHeight: 112, display: 'block' }}>
                  {binData.map((b, i) => {
                    const hPad = { l: 30, r: 16, t: 20, b: 30 };
                    const hpW = 520 - hPad.l - hPad.r, hpH = 210 - hPad.t - hPad.b;
                    const barW = hpW / bins, bh = (b.count / maxBin) * hpH;
                    const bx = hPad.l + i * barW + 6, by = hPad.t + hpH - bh, bw = barW - 12;
                    return (
                      <g key={i} onMouseEnter={() => setHistTip(b)} style={{ cursor: 'pointer' }}>
                        <rect x={bx} y={by} width={bw} height={Math.max(4, bh)} rx="6" fill={i === 0 ? '#18181b' : '#f25c3b'} opacity="0.85" />
                        <text x={bx + bw / 2} y={by - 5} textAnchor="middle" fontSize="10" fontWeight="800" fill="#18181b">{b.count}</text>
                        <text x={bx + bw / 2} y={hPad.t + hpH + 14} textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#71717a">
                          {activeMetKey === 'y_total' ? `${(b.lo / 1e6).toFixed(1)}jt` : activeMetKey === 'wasted_value_rp' ? `${(b.lo / 1e12).toFixed(1)}T` : fmtInt(b.lo)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
                {histTip && <div className="tooltip" style={{ left: 10, top: 8 }}><strong>{histTip.count} daerah:</strong> {histTip.names.join(', ') || '-'}</div>}
              </div>
              <div className="p2-stat-pills">
                <div className="p2-stat-pill"><div className="p2-stat-pill-lbl">Min</div><div className="p2-stat-pill-val">{fStat(valsAll[0])}</div></div>
                <div className="p2-stat-pill"><div className="p2-stat-pill-lbl">Median</div><div className="p2-stat-pill-val">{fStat(medV)}</div></div>
                <div className="p2-stat-pill"><div className="p2-stat-pill-lbl">Rata-rata</div><div className="p2-stat-pill-val">{fStat(meanV)}</div></div>
                <div className="p2-stat-pill"><div className="p2-stat-pill-lbl">Maks</div><div className="p2-stat-pill-val">{fStat(valsAll[valsAll.length - 1])}</div></div>
              </div>
            </div>

            {/* Kurang vs Mapan */}
            <div className="card" style={{ padding: '11px 13px' }}>
              <div className="card-header" style={{ marginBottom: 6 }}>
                <div>
                  <div className="card-title">Dampak Infrastruktur: Kurang vs Mapan</div>
                  <div className="card-sub">Rata-rata wisatawan 2025 ({data.regions.length} daerah)</div>
                </div>
              </div>
              <div className="svg-wrap" style={{ padding: 4 }} onMouseLeave={() => setInfraTip(null)}>
                <svg viewBox="0 0 540 270" style={{ width: '100%', maxHeight: 168, display: 'block' }}>
                  <circle cx={124} cy={10} r={4} fill="#18181b" /><text x={132} y={13} fontSize="9.5" fontWeight="700" fill="#18181b">Fasilitas Kurang (&lt; Med)</text>
                  <circle cx={276} cy={10} r={4} fill="#f25c3b" /><text x={284} y={13} fontSize="9.5" fontWeight="700" fill="#f25c3b">Fasilitas Mapan (&ge; Med)</text>
                  {infraComp.map((c, i) => {
                    const rowH = (270 - 30) / infraComp.length, y = 22 + i * rowH + 2, bh = Math.max(5, (rowH - 8) / 2), stPW = 540 - 118 - 44;
                    return (
                      <g key={c.name} onMouseEnter={() => setInfraTip(c)} style={{ cursor: 'pointer' }}>
                        <text x={112} y={y + bh + 4} textAnchor="end" fontSize="9.5" fontWeight="700" fill="#18181b">{c.name}</text>
                        <rect x={118} y={y} width={(c.k / 5.0) * stPW} height={bh} rx="3" fill="#18181b" />
                        <rect x={118} y={y + bh + 2} width={(c.m / 5.0) * stPW} height={bh} rx="3" fill="#f25c3b" />
                        <text x={123 + (c.m / 5.0) * stPW} y={y + bh + 2 + bh - 1} fontSize="8.8" fontWeight="800" fill="#f25c3b">{fmtDec(c.m, 2)} jt</text>
                      </g>
                    );
                  })}
                </svg>
                {infraTip && <div className="tooltip" style={{ left: 10, top: 8 }}><strong>{infraTip.name}</strong><br />Kurang: {fmtDec(infraTip.k, 2)} jt &bull; Mapan: {fmtDec(infraTip.m, 2)} jt (+{Math.round(((infraTip.m - infraTip.k) / infraTip.k) * 100)}%)</div>}
              </div>
            </div>

            {/* Korelasi Indikator */}
            <div className="card" style={{ padding: '11px 13px' }}>
              <div className="card-header" style={{ marginBottom: 6 }}>
                <div>
                  <div className="card-title">Korelasi Indikator ke Wisatawan (r)</div>
                  <div className="card-sub">Korelasi terhadap kunjungan ({data.regions.length} daerah)</div>
                </div>
              </div>
              <div className="p2-bars-compact">
                {CORR_KEYS.map(k => varMap[k]).filter(Boolean).map(v => {
                  const isHi = v.corr_y >= 0.5, isOdtw = v.label === 'Potensi ODTW';
                  return (
                    <div key={v.key} className="p2-bar-item" style={isOdtw ? { background: '#fff1f2' } : undefined}>
                      <div className="p2-bar-top">
                        <span>{v.label}{isOdtw ? ' (Lemah)' : ''}</span>
                        <span style={{ color: isHi ? 'var(--accent)' : 'var(--text-muted)' }}>r = {v.corr_y >= 0 ? '+' : ''}{v.corr_y.toFixed(2).replace('.', ',')}</span>
                      </div>
                      <div className="p2-bar-track"><div className={`p2-bar-fill ${isHi ? 'sig' : ''}`} style={{ width: `${Math.max(4, Math.abs(v.corr_y) * 100)}%` }} /></div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
