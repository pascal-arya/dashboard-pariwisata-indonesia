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
  { key: KLINIK_KEY, name: 'Klinik Pratama' },
  { key: 'Jumlah Akomodasi yang Tersedia pada Hotel Nonbintang', name: 'Hotel Nonbintang' },
  { key: RM_KEY, name: 'Rumah Makan' },
  { key: JALAN_KEY, name: 'Panjang Jalan' },
  { key: CRIME_KEY, name: 'Crime Rate' },
  { key: 'Jumlah Rumah Sakit Umum', name: 'RS Umum' },
  { key: ODTW_KEY, name: 'Potensi ODTW' }
];

const C_FILL = { 0: '#D9C48A', 1: '#8E9B92', 2: '#8FA3B3', 3: '#1C1C1C' };

function getParadoxInfo(r, medOdtw, medY) {
  const hiO = r.metrics[ODTW_KEY].val >= medOdtw;
  const hiY = r.y_total >= medY;
  if (hiO && !hiY) return { code: 'hl', label: 'Banyak ODTW, Sepi Wisatawan', color: '#C98B80' };
  if (!hiO && hiY) return { code: 'lh', label: 'Sedikit ODTW, Ramai Wisatawan', color: '#8FA3B3' };
  if (hiO && hiY) return { code: 'hh', label: 'Banyak ODTW & Ramai Wisatawan', color: '#8E9B92' };
  return { code: 'll', label: 'Keduanya Rendah', color: '#DCDDDB' };
}

function getVal(r, key) {
  if (key === 'y_total') return r.y_total;
  if (key === 'wasted_value_rp') return r.wasted?.wasted_value_rp ?? 0;
  return r.metrics[key]?.val ?? 0;
}

function describeCorr(r) {
  const abs = Math.abs(r);
  if (abs >= 0.5) return 'Korelasi kuat';
  if (abs >= 0.3) return 'Korelasi sedang';
  return 'Korelasi lemah';
}

export default function Page2Explore({ data, mapPaths, onGoRecommend, onGoPolicy }) {
  const ms = data.model_summary;
  const paradoxMedOdtw = ms?.med_odtw ?? 31;
  const paradoxMedY = ms?.med_y ?? 1894233;

  const infraComp = useMemo(() => calcInfraComparison(data.regions, P2_INFRA_ITEMS), [data]);
  const [metricKey, setMetricKey] = useState('paradox');
  const [rankMode, setRankMode] = useState('wasted');
  const [scatterXKey, setScatterXKey] = useState(ODTW_KEY);
  const [highlightReg, setHighlightReg] = useState(null);
  const [paradoxFilt, setParadoxFilt] = useState('ALL');

  const [mapTip, setMapTip] = useState(null);
  const [scatTip, setScatTip] = useState(null);
  const [infraTip, setInfraTip] = useState(null);

  const varMap = useMemo(() => Object.fromEntries(data.variables.map(v => [v.key, v])), [data]);
  const regMap = useMemo(() => Object.fromEntries(data.regions.map(r => [r.name, r])), [data]);

  const filteredRegs = useMemo(() => data.regions.filter(r =>
    paradoxFilt === 'ALL' || getParadoxInfo(r, paradoxMedOdtw, paradoxMedY).code === paradoxFilt
  ), [data, paradoxFilt, paradoxMedOdtw, paradoxMedY]);

  const filteredSet = useMemo(() => new Set(filteredRegs.map(r => r.name)), [filteredRegs]);
  const baseRegs = filteredRegs.length ? filteredRegs : data.regions;
  const activeMetKey = metricKey === 'paradox' ? 'y_total' : metricKey;
  const maxVal = useMemo(() => Math.max(...data.regions.map(r => getVal(r, activeMetKey)), 1), [data, activeMetKey]);

  const toggleHl = (name) => setHighlightReg(prev => prev === name ? null : name);

  // Scatter calculations
  const xMeta = varMap[scatterXKey];
  const pts = data.regions.map(r => ({
    name: r.name,
    x: r.metrics[scatterXKey].val,
    y: r.y_total / 1e6,
    color: C_FILL[r.cluster] || '#8E9B92',
    cluster: r.cluster_short
  }));
  const xs = [...pts].map(p => p.x).sort((a, b) => a - b);
  const ys = [...pts].map(p => p.y).sort((a, b) => a - b);
  const medX = calcMedian(xs);
  const medY = calcMedian(ys);
  const xMax = Math.max(...xs) * 1.08 || 10;
  const yMax = Math.max(...ys) * 1.08 || 8;
  const pad = { l: 54, r: 22, t: 22, b: 42 };
  const pW = 560 - pad.l - pad.r, pH = 340 - pad.t - pad.b;
  const sx = x => pad.l + (x / xMax) * pW;
  const sy = y => pad.t + pH - (y / yMax) * pH;

  // Top 8 Wasted Potential
  const wastedList = useMemo(() => {
    if (rankMode === 'wasted' && data.wasted_all_regions?.length) {
      return data.wasted_all_regions
        .filter(w => w.wasted_value_rp > 0)
        .map(w => ({ name: w.name, gap: w.wasted_value_rp, modeled: Boolean(regMap[w.name]) }))
        .sort((a, b) => b.gap - a.gap)
        .slice(0, 8);
    }
    return baseRegs.map(r => ({
      name: r.name,
      gap: calcRegionGap(r, ms),
      modeled: true
    })).sort((a, b) => b.gap - a.gap).slice(0, 8);
  }, [rankMode, baseRegs, data.wasted_all_regions, regMap, ms]);
  const maxGap = Math.max(...wastedList.map(w => w.gap), 1);

  const odtwCorr = varMap[ODTW_KEY]?.corr_y ?? 0.22;

  return (
    <section>
      <div className="action-banner">
        <div className="action-banner-left">
          <span className="action-step">02 &bull; Bukti Data</span>
          <div className="action-title-txt">
            Jumlah objek wisata hanya berkorelasi lemah dengan kunjungan (r = +{odtwCorr.toFixed(2).replace('.', ',')})&mdash;penentu sebenarnya adalah kesiapan hotel, layanan kesehatan, dan kuliner.
          </div>
        </div>
      </div>

      {/* Unified Page-Level Control Bar */}
      <div className="p2-control-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>Saring Pola Daerah:</span>
          <div className="city-chips">
            {[
              { id: 'ALL', label: `Semua (${data.regions.length})` },
              { id: 'hl', label: 'Banyak ODTW, Sepi' },
              { id: 'lh', label: 'Sedikit ODTW, Ramai' },
              { id: 'hh', label: 'Keduanya Tinggi' },
              { id: 'll', label: 'Keduanya Rendah' }
            ].map(o => (
              <button
                key={o.id}
                type="button"
                className={`city-chip ${paradoxFilt === o.id ? 'selected' : ''}`}
                onClick={() => setParadoxFilt(o.id)}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {highlightReg ? (
            <>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Terpilih: <strong style={{ color: 'var(--text)' }}>{highlightReg}</strong>
              </span>
              <button type="button" className="btn-primary" style={{ padding: '6px 12px', fontSize: '0.76rem' }} onClick={() => onGoPolicy(highlightReg)}>
                Aksi Pemerintah &rarr;
              </button>
              <button type="button" className="btn-secondary" style={{ padding: '6px 10px', fontSize: '0.76rem' }} onClick={() => onGoRecommend(highlightReg)}>
                Detail IPA
              </button>
              <button type="button" className="btn-pill" onClick={() => setHighlightReg(null)}>Reset</button>
            </>
          ) : (
            <span style={{ fontSize: '0.76rem', color: 'var(--text-subtle)' }}>
              Klik wilayah pada peta atau grafik untuk membandingkan posisinya
            </span>
          )}
        </div>
      </div>

      {/* Focused 2x2 Grid */}
      <div className="p2-grid-2">
        {/* 1. Peta Paradoks */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap' }}>
            <div>
              <div className="card-title">Sebaran Ketimpangan Destinasi Jawa Barat</div>
              <div className="card-sub">
                {metricKey === 'paradox' ? 'Terracotta = Banyak objek wisata, namun kunjungan masih rendah' : 'Gradasi nilai indikator tahun 2025'}
              </div>
            </div>
            <select className="select-clean" value={metricKey} onChange={e => setMetricKey(e.target.value)} aria-label="Metrik peta">
              <option value="paradox">Paradoks ODTW vs Wisatawan</option>
              <option value="y_total">Total Pengunjung 2025</option>
              <option value="wasted_value_rp">Wasted Value (Rp)</option>
              <option value={ODTW_KEY}>Jumlah ODTW</option>
              <option value={HOTEL_KEY}>Kamar Hotel Bintang</option>
              <option value={KLINIK_KEY}>Klinik Pratama</option>
              <option value={RM_KEY}>Rumah Makan &amp; Restoran</option>
              <option value={JALAN_KEY}>Panjang Jalan (km)</option>
              <option value={CRIME_KEY}>Risiko Kriminalitas</option>
            </select>
          </div>

          <div className="map-wrap" onMouseLeave={() => setMapTip(null)}>
            <svg viewBox="0 0 800 560" style={{ width: '100%', maxHeight: 245, display: 'block' }}>
              {mapPaths.map(mp => {
                const r = regMap[mp.name];
                if (!r) return <path key={mp.name} className="map-region na-region" d={mp.d} onMouseEnter={() => setMapTip({ name: mp.name, info: data.na_reasons?.[mp.name] || 'Data NA' })} />;
                let fill;
                if (metricKey === 'paradox') {
                  fill = getParadoxInfo(r, paradoxMedOdtw, paradoxMedY).color;
                } else {
                  const t = Math.pow(getVal(r, activeMetKey) / maxVal, 0.55);
                  fill = `rgb(${Math.round(200 - t * 115)},${Math.round(213 - t * 105)},${Math.round(187 - t * 92)})`;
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
          {metricKey === 'paradox' && (
            <div className="map-legend">
              <span className="legend-item"><span className="legend-swatch" style={{ background: '#C98B80' }} />Banyak ODTW, Sepi</span>
              <span className="legend-item"><span className="legend-swatch" style={{ background: '#8FA3B3' }} />Sedikit ODTW, Ramai</span>
              <span className="legend-item"><span className="legend-swatch" style={{ background: '#8E9B92' }} />Keduanya Tinggi</span>
              <span className="legend-item"><span className="legend-swatch" style={{ background: '#E5E5E5' }} />Data NA</span>
            </div>
          )}
        </div>

        {/* 2. Top 8 Wasted Value */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap' }}>
            <div>
              <div className="card-title">8 Daerah dengan Peluang Terbesar yang Belum Tergarap</div>
              <div className="card-sub">
                {rankMode === 'wasted' ? 'Peringkat nilai ekonomi yang hilang (Wasted Value, 27 Kab/Kota)' : 'Selisih kapasitas model infrastruktur vs realisasi kunjungan'}
              </div>
            </div>
            <div style={{ display: 'inline-flex', gap: 4 }}>
              <button type="button" className={`btn-pill ${rankMode === 'wasted' ? 'active' : ''}`} onClick={() => setRankMode('wasted')}>Wasted (Rp)</button>
              <button type="button" className={`btn-pill ${rankMode === 'model' ? 'active' : ''}`} onClick={() => setRankMode('model')}>Gap Kunjungan (Jt)</button>
            </div>
          </div>

          <div className="p2-bars-compact">
            {wastedList.map((item, idx) => (
              <div
                key={item.name}
                className={`p2-rank-row ${highlightReg === item.name ? 'active' : ''}`}
                style={!item.modeled ? { opacity: 0.75, cursor: 'default' } : undefined}
                onClick={() => item.modeled && toggleHl(item.name)}
                title={!item.modeled ? 'Wilayah NA pada model 21 daerah (lihat sorotan khusus di Tab Aksi Pemerintah)' : undefined}
              >
                <span className="p2-rank-name">{idx + 1}. {item.name}{!item.modeled ? ' (NA)' : ''}</span>
                <div className="p2-bar-track"><div className="p2-bar-fill" style={{ width: `${Math.max(5, (item.gap / maxGap) * 100)}%` }} /></div>
                <span className="p2-rank-val">{rankMode === 'wasted' ? fmtRpShort(item.gap) : `+${(item.gap / 1e6).toFixed(2).replace('.', ',')} jt`}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Scatter Hubungan Fasilitas */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap' }}>
            <div>
              <div className="card-title">Uji Korelasi: Fasilitas mana yang Menarik Wisatawan?</div>
              <div className="card-sub">
                {describeCorr(xMeta.corr_y)} (r = {xMeta.corr_y >= 0 ? '+' : ''}{xMeta.corr_y.toFixed(2).replace('.', ',')}) &bull; Garis putus-putus = nilai tengah
              </div>
            </div>
            <select className="select-clean" value={scatterXKey} onChange={e => setScatterXKey(e.target.value)} aria-label="Variabel sumbu X">
              {data.variables.map(v => <option key={v.key} value={v.key}>X: {v.label}</option>)}
            </select>
          </div>

          <div className="svg-wrap" onMouseLeave={() => setScatTip(null)}>
            <svg viewBox="0 0 560 340" style={{ width: '100%', maxHeight: 245, display: 'block' }}>
              <rect x={sx(medX)} y={sy(medY)} width={pad.l + pW - sx(medX)} height={pad.t + pH - sy(medY)} fill="rgba(201, 139, 128, 0.14)" />
              <line x1={sx(medX)} y1={pad.t} x2={sx(medX)} y2={pad.t + pH} stroke="#DCDDDB" strokeDasharray="4 4" strokeWidth="1.2" />
              <line x1={pad.l} y1={sy(medY)} x2={pad.l + pW} y2={sy(medY)} stroke="#DCDDDB" strokeDasharray="4 4" strokeWidth="1.2" />
              <text x={pad.l + pW / 2} y={332} textAnchor="middle" fontSize="12" fontWeight="400" fill="rgba(28,28,28,0.6)">{xMeta.label}</text>
              <text x={14} y={pad.t + pH / 2} textAnchor="middle" fontSize="12" fontWeight="400" fill="rgba(28,28,28,0.6)" transform={`rotate(-90 14 ${pad.t + pH / 2})`}>Total Pengunjung 2025 (Juta)</text>
              {pts.map(pt => {
                const isHl = highlightReg === pt.name;
                const op = !filteredSet.has(pt.name) ? 0.15 : (highlightReg && !isHl) ? 0.28 : 1;
                return (
                  <circle
                    key={pt.name} cx={sx(pt.x)} cy={sy(pt.y)} r={isHl ? 8.5 : 6}
                    fill={pt.color} stroke={isHl ? '#1C1C1C' : '#FFFFFF'} strokeWidth={isHl ? 2.5 : 1.5}
                    opacity={op} style={{ cursor: 'pointer' }}
                    onClick={() => toggleHl(pt.name)}
                    onMouseEnter={() => setScatTip(pt)}
                  />
                );
              })}
            </svg>
            {scatTip && (
              <div className="tooltip" style={{ left: 10, top: 10 }}>
                <strong>{scatTip.name}</strong> ({scatTip.cluster})<br />
                {xMeta.label}: <strong>{fmtInt(scatTip.x)}</strong><br />
                Wisatawan: <strong>{scatTip.y.toFixed(2).replace('.', ',')} jt</strong>
              </div>
            )}
          </div>
        </div>

        {/* 4. Dampak Infrastruktur Kurang vs Mapan */}
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Seberapa Besar Dampak Kesiapan Infrastruktur?</div>
              <div className="card-sub">Rata-rata wisatawan 2025 (juta): daerah di bawah median vs di atas median provinsi</div>
            </div>
          </div>

          <div className="svg-wrap" onMouseLeave={() => setInfraTip(null)}>
            <svg viewBox="0 0 540 270" style={{ width: '100%', maxHeight: 245, display: 'block' }}>
              <circle cx={124} cy={12} r={4} fill="#B2C0AA" /><text x={132} y={15} fontSize="11" fontWeight="500" fill="rgba(28,28,28,0.6)">Fasilitas Kurang (&lt; Median)</text>
              <circle cx={290} cy={12} r={4} fill="#1C1C1C" /><text x={298} y={15} fontSize="11" fontWeight="500" fill="#1C1C1C">Fasilitas Mapan (&ge; Median)</text>
              {infraComp.map((c, i) => {
                const rowH = (270 - 34) / infraComp.length;
                const y = 26 + i * rowH + 2;
                const bh = Math.max(5, (rowH - 9) / 2);
                const stPW = 540 - 122 - 48;
                return (
                  <g key={c.name} onMouseEnter={() => setInfraTip(c)} style={{ cursor: 'pointer' }}>
                    <text x={114} y={y + bh + 4} textAnchor="end" fontSize="10.5" fontWeight="500" fill="#1C1C1C">{c.name}</text>
                    <rect x={122} y={y} width={(c.k / 5.0) * stPW} height={bh} rx="4" fill="#B2C0AA" />
                    <rect x={122} y={y + bh + 2} width={(c.m / 5.0) * stPW} height={bh} rx="4" fill="#1C1C1C" />
                    <text x={127 + (c.m / 5.0) * stPW} y={y + bh + 2 + bh - 1} fontSize="10" fontWeight="500" fill="#1C1C1C">{fmtDec(c.m, 2)} jt</text>
                  </g>
                );
              })}
            </svg>
            {infraTip && (
              <div className="tooltip" style={{ left: 10, top: 8 }}>
                <strong>{infraTip.name}</strong><br />
                Kurang: {fmtDec(infraTip.k, 2)} jt &bull; Mapan: {fmtDec(infraTip.m, 2)} jt (+{Math.round(((infraTip.m - infraTip.k) / infraTip.k) * 100)}%)
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
