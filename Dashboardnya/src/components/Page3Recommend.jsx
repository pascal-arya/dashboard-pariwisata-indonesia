import React, { useEffect, useMemo, useRef, useState } from 'react';
import SlidingToggle from './SlidingToggle.jsx';
import { calcRegionGap, fmtDec, fmtInt, fmtRpShort } from '../utils/analytics.js';

const Q_FILL = { Q1: '#f43f5e', Q2: '#10b981', Q3: '#cbd5e1', Q4: '#38bdf8' };
const C_FILL = { 0: '#f59e0b', 1: '#10b981', 2: '#60a5fa', 3: '#8b5cf6' };
const CLUSTER_DESC = {
  0: 'Kawasan urban penyangga metropolitan dengan kepadatan fasilitas kesehatan, rumah makan, dan akses jalan tertinggi, serta kunjungan tinggi.',
  1: 'Destinasi wisata alam & rekreasi utama di Jawa Barat: unggul di Potensi ODTW, Hotel Nonbintang, serta infrastruktur jalan wilayah luas.',
  2: 'Daerah berkembang dengan kapasitas akomodasi hotel relatif moderat–rendah dan ODTW moderat; beberapa daerah tetap tinggi pengunjung karena wisata day-trip.',
  3: 'Pusat pariwisata metropolitan & MICE (Kota Bandung): kapasitas Hotel Bintang & akomodasi paling dominan se-Jabar dibanding daerah lain.'
};

const HOTEL_STAR_KEYS = new Set([
  'Jumlah Akomodasi yang Tersedia pada Hotel Bintang',
  'Jumlah Kamar yang Tersedia pada Hotel Bintang',
  'Jumlah Tempat Tidur yang Tersedia pada Hotel Bintang'
]);

const PRIMARY_DRIVER_KEYS = new Set([
  ...HOTEL_STAR_KEYS,
  'Jumlah Kamar yang Tersedia pada Hotel Nonbintang',
  'Jumlah Tempat Tidur yang Tersedia pada Hotel Nonbintang'
]);

const getUnitLabel = (key) => {
  if (key.includes('Jalan')) return 'km';
  if (key.includes('Kriminalitas')) return 'per 100 rb';
  if (key.includes('Kamar')) return 'kamar';
  if (key.includes('Tempat Tidur')) return 'tempat tidur';
  if (key.includes('ODTW')) return 'objek';
  return 'unit';
};

const PC_GROUPS = [
  {
    label: 'Hotel & Urban (PC1)',
    keys: [
      'Jumlah Tempat Tidur yang Tersedia pada Hotel Bintang',
      'Jumlah Kamar yang Tersedia pada Hotel Bintang',
      'Jumlah Akomodasi yang Tersedia pada Hotel Bintang',
      'Jumlah Kamar yang Tersedia pada Hotel Nonbintang',
      'Jumlah Tempat Tidur yang Tersedia pada Hotel Nonbintang',
      'Jumlah Puskesmas Non Rawat Inap',
      'Jumlah Rumah Sakit Khusus'
    ]
  },
  {
    label: 'Akses Jalan & Wilayah (PC2)',
    keys: ['Panjang Jalan (km)', 'Risiko Kriminalitas (Crime Rate)', 'Jumlah Posyandu', 'Jumlah Klinik Pratama', 'Jumlah Rumah Sakit Umum']
  },
  {
    label: 'ODTW & Nonbintang (PC3)',
    keys: ['Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)', 'Jumlah Akomodasi yang Tersedia pada Hotel Nonbintang']
  },
  {
    label: 'Kuliner & Rawat Inap (PC4)',
    keys: ['Jumlah Rumah Makan dan Restoran', 'Jumlah Puskesmas Rawat Inap']
  }
];

const PC_VARS = [
  [{ name: 'Hotel Bintang', dir: 'up' }, { name: 'Hotel Nonbintang', dir: 'up' }],
  [{ name: 'Panjang Jalan', dir: 'up' }, { name: 'Crime Rate', dir: 'down' }],
  [{ name: 'Potensi ODTW', dir: 'up' }, { name: 'Klinik Pratama', dir: 'down' }],
  [{ name: 'Rumah Makan', dir: 'up' }, { name: 'Pusk. Rawat Inap', dir: 'up' }]
];

function useAnimatedNumber(target, duration = 550) {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const startVal = prevRef.current;
    if (startVal === target) return;
    let rafId;
    const startTime = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + (target - startVal) * eased);
      setDisplay(next);
      if (t < 1) rafId = requestAnimationFrame(tick);
      else prevRef.current = target;
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      prevRef.current = target;
    };
  }, [target, duration]);

  return display;
}

export default function Page3Recommend({ data, mapPaths, selectedRegion, onSelectRegion, onOpenMethod }) {
  const [mapMode, setMapMode] = useState('overview');
  const [selectedVar, setSelectedVar] = useState('Jumlah Akomodasi yang Tersedia pada Hotel Bintang');
  const [onlyQ1, setOnlyQ1] = useState(false);
  const [benchmarkMode, setBenchmarkMode] = useState('jabar');
  const [clusterOpen, setClusterOpen] = useState(false);
  const [simInfoOpen, setSimInfoOpen] = useState(false);
  const [checkedKeys, setCheckedKeys] = useState(() => new Set());
  const [mapTip, setMapTip] = useState(null);
  const [ipaTip, setIpaTip] = useState(null);

  useEffect(() => {
    setCheckedKeys(new Set());
  }, [selectedRegion]);

  const varMap = useMemo(() => Object.fromEntries(data.variables.map(v => [v.key, v])), [data]);
  const regMap = useMemo(() => Object.fromEntries(data.regions.map(r => [r.name, r])), [data]);
  const activeReg = regMap[selectedRegion] || data.regions[0];

  const syJabar = useMemo(() => {
    const ys = data.regions.map(r => r.y_total);
    const m = ys.reduce((a, b) => a + b, 0) / ys.length;
    return Math.sqrt(ys.reduce((s, y) => s + (y - m) ** 2, 0) / (ys.length - 1));
  }, [data]);

  const getPerf = (reg, key) => benchmarkMode === 'cluster' ? reg.metrics[key].gap_c_pct : reg.metrics[key].z;
  const getQuad = (reg, key) => {
    const highImp = varMap[key].high_imp;
    const highPerf = getPerf(reg, key) >= 0;
    if (highImp && !highPerf) return 'Q1';
    if (highImp && highPerf) return 'Q2';
    if (!highImp && !highPerf) return 'Q3';
    return 'Q4';
  };

  const calcPrioGain = (item) => {
    const dZ = benchmarkMode === 'cluster'
      ? Math.max(0, (item.c_mean - item.val) / (item.jabar_std || 1))
      : Math.max(0, -item.z);
    return Math.max(0, Math.round(item.imp_beta * dZ * syJabar));
  };

  const selectRegion = (name) => {
    onSelectRegion(name);
    setCheckedKeys(new Set());
  };

  const regionGap = calcRegionGap(activeReg, data.model_summary);

  const q1Items = useMemo(() => {
    return data.variables
      .map(v => ({
        ...v,
        ...activeReg.metrics[v.key],
        q_active: getQuad(activeReg, v.key),
        isPrimary: PRIMARY_DRIVER_KEYS.has(v.key)
      }))
      .filter(r => r.q_active === 'Q1')
      .sort((a, b) => (Number(b.isPrimary) - Number(a.isPrimary)) || (b.imp_beta - a.imp_beta));
  }, [data, activeReg, benchmarkMode]);

  const primaryQ1 = q1Items.filter(r => r.isPrimary);
  const supportQ1 = q1Items.filter(r => !r.isPrimary);

  const checkedStarCount = useMemo(
    () => [...checkedKeys].filter(k => HOTEL_STAR_KEYS.has(k)).length,
    [checkedKeys]
  );

  const totalGain = useMemo(() => {
    return q1Items.filter(r => checkedKeys.has(r.key)).reduce((s, r) => s + calcPrioGain(r), 0);
  }, [q1Items, checkedKeys, benchmarkMode]);

  const animatedTotal = useAnimatedNumber(activeReg.y_total + totalGain, 550);
  const animatedGain = useAnimatedNumber(totalGain, 550);

  const toggleCheck = (key) => {
    setCheckedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Focus counts
  const scopeRegions = benchmarkMode === 'cluster'
    ? data.regions.filter(r => r.cluster === activeReg.cluster)
    : data.regions;
  const qCounts = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
  scopeRegions.forEach(r => qCounts[getQuad(r, selectedVar)]++);

  // Cluster PC means
  const clusterMembers = data.regions.filter(r => r.cluster === activeReg.cluster);
  const pcMeans = [0, 1, 2, 3].map(i => clusterMembers.reduce((s, r) => s + r.pcs[i], 0) / clusterMembers.length);

  const describePC = (pcIdx, val) => {
    const n = data.regions.length;
    const pct = Math.round((data.regions.filter(r => r.pcs[pcIdx] <= val).length / n) * 100);
    const rank = data.regions.filter(r => r.pcs[pcIdx] > val).length + 1;
    let label = 'Rendah', color = '#e11d48';
    if (pct >= 80) { label = 'Sangat Tinggi'; color = '#047857'; }
    else if (pct >= 60) { label = 'Di Atas Rata-rata'; color = '#059669'; }
    else if (pct >= 40) { label = 'Rata-rata Jabar'; color = '#2563eb'; }
    else if (pct >= 20) { label = 'Di Bawah Rata-rata'; color = '#d97706'; }
    return { pct, rank, n, label, color };
  };

  // IPA chart geometry
  const xVals = data.variables.map(v => getPerf(activeReg, v.key));
  const bVals = data.variables.map(v => v.imp_beta);
  const xMin = benchmarkMode === 'cluster' ? Math.min(-110, Math.floor(Math.min(...xVals) / 10) * 10 - 15) : Math.min(-2.2, Math.floor(Math.min(...xVals) * 10) / 10 - 0.3);
  const xMax = benchmarkMode === 'cluster' ? Math.max(110, Math.ceil(Math.max(...xVals) / 10) * 10 + 15) : Math.max(2.2, Math.ceil(Math.max(...xVals) * 10) / 10 + 0.3);
  const yMin = Math.min(-0.10, Math.min(...bVals) - 0.03);
  const yMax = Math.max(0.26, Math.max(...bVals) + 0.03);
  const pad = { l: 48, r: 20, t: 24, b: 42 };
  const plotW = 520 - pad.l - pad.r, plotH = 380 - pad.t - pad.b;
  const sx = x => pad.l + ((x - xMin) / (xMax - xMin)) * plotW;
  const sy = y => pad.t + plotH - ((y - yMin) / (yMax - yMin)) * plotH;
  const x0 = sx(0), yCut = sy(0.05);

  const m = activeReg.metrics;
  const ex = activeReg.extra || {};
  const pcLabels = ['Hotel & Urban', 'Jalan & Wilayah', 'ODTW vs Faskes', 'Kuliner & R. Inap'];
  const pcIcons = [
    <svg key="0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18" /><path d="M5 21V7l8-4v18" /><path d="M19 21V11l-6-4" /></svg>,
    <svg key="1" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m8 3 4 8 5-5 5 15H2L8 3z" /></svg>,
    <svg key="2" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6v12" /><path d="M6 12h12" /><rect x="3" y="3" width="18" height="18" rx="4" /></svg>,
    <svg key="3" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12h4l3-9 4 18 3-9h6" /></svg>
  ];

  return (
    <div>
      <div className="action-banner">
        <span className="action-step">03 &bull; Rekomendasi Aksi</span>
        <div className="action-title-txt">
          Pilih daerah di peta untuk meninjau prioritas infrastruktur (IPA) dan simulasi penambahan pengunjung.
        </div>
      </div>

      <div className="main-grid">
        {/* Left: Map */}
        <aside className="card">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="card-title">Peta Jawa Barat</div>
              <div className="card-sub">
                {mapMode === 'overview'
                  ? 'Warna wilayah menunjukkan Cluster K-Means'
                  : benchmarkMode === 'cluster'
                    ? `Menyorot sesama ${activeReg.cluster_short}`
                    : `Merah (Q1) perlu memprioritaskan ${varMap[selectedVar].label}`}
              </div>
            </div>
            <SlidingToggle
              options={[
                { value: 'overview', label: 'Overview Cluster' },
                { value: 'focus', label: 'Fokus Variabel' }
              ]}
              value={mapMode}
              onChange={val => {
                setMapMode(val);
                if (val === 'overview') setOnlyQ1(false);
              }}
            />
          </div>

          {mapMode === 'focus' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10, padding: '10px 12px', background: 'var(--surface-2)', borderRadius: 10 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <select className="select-clean" value={selectedVar} onChange={e => setSelectedVar(e.target.value)} style={{ flex: 1, minWidth: 180 }}>
                  {PC_GROUPS.map(g => (
                    <optgroup key={g.label} label={g.label}>
                      {g.keys.map(k => varMap[k] && <option key={k} value={k}>{varMap[k].label}</option>)}
                    </optgroup>
                  ))}
                </select>
                <button type="button" className={`btn-pill ${onlyQ1 ? 'active' : ''}`} onClick={() => setOnlyQ1(v => !v)}>Hanya Prioritas (Q1)</button>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <span className="q-pill q1">Q1 Prioritas: {qCounts.Q1}</span>
                <span className="q-pill q2">Q2 Pertahankan: {qCounts.Q2}</span>
                <span className="q-pill q3">Q3 Rendah: {qCounts.Q3}</span>
                <span className="q-pill q4">Q4 Cukup: {qCounts.Q4}</span>
              </div>
            </div>
          )}

          <div className="map-wrap" onMouseLeave={() => setMapTip(null)}>
            <svg id="jabarMap" viewBox="0 0 800 560" style={{ width: '100%', maxHeight: 315, display: 'block' }}>
              {mapPaths.map(mp => {
                const r = regMap[mp.name];
                if (!r) return <path key={mp.name} className="map-region na-region" d={mp.d} onMouseEnter={() => setMapTip({ name: mp.name, na: true, reason: data.na_reasons?.[mp.name] })} />;
                let fill = C_FILL[r.cluster];
                let dimmed = false;
                if (mapMode === 'focus') {
                  const q = getQuad(r, selectedVar);
                  if (benchmarkMode === 'cluster' && r.cluster !== activeReg.cluster) {
                    fill = '#e2e8f0'; dimmed = true;
                  } else {
                    fill = Q_FILL[q];
                    if (onlyQ1 && q !== 'Q1') dimmed = true;
                  }
                }
                return (
                  <path
                    key={mp.name}
                    className={`map-region clickable ${r.name === selectedRegion ? 'selected' : ''} ${dimmed ? 'dimmed' : ''}`}
                    d={mp.d}
                    fill={fill}
                    onClick={() => selectRegion(r.name)}
                    onMouseEnter={() => setMapTip({ name: r.name, r, q: mapMode === 'focus' ? getQuad(r, selectedVar) : null })}
                  />
                );
              })}
              {mapPaths.filter(mp => !mp.name.startsWith('Kota ')).map(mp => (
                <text key={`p3lbl-${mp.name}`} className="map-label" x={mp.cx} y={mp.cy}>{mp.name}</text>
              ))}
            </svg>
            {mapTip && (
              <div className="tooltip" style={{ left: 10, top: 10 }}>
                {mapTip.na ? (
                  <><strong>{mapTip.name}</strong><br />{mapTip.reason || 'Data 2025: NA'}</>
                ) : mapMode === 'overview' ? (
                  <><strong>{mapTip.name}</strong><br />{mapTip.r.cluster_short} (C{mapTip.r.cluster})<br />Pengunjung: <strong>{fmtInt(mapTip.r.y_total)}</strong></>
                ) : (
                  <><strong>{mapTip.name} ({mapTip.q})</strong><br />{mapTip.r.cluster_short}<br />{varMap[selectedVar].label}: <strong>{fmtInt(mapTip.r.metrics[selectedVar].val)}</strong></>
                )}
              </div>
            )}
          </div>

          <div className="map-legend">
            {mapMode === 'overview' ? (
              <>
                <span className="legend-item"><span className="legend-swatch" style={{ background: C_FILL[1] }} />Wisata Alam (C1)</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: C_FILL[2] }} />Berkembang (C2)</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: C_FILL[0] }} />Urban/Industri (C0)</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: C_FILL[3] }} />Metropolitan (C3)</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: '#e2e8f0' }} />NA</span>
              </>
            ) : (
              <>
                <span className="legend-item"><span className="legend-swatch" style={{ background: Q_FILL.Q1 }} />Q1 Prioritas</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: Q_FILL.Q2 }} />Q2 Pertahankan</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: Q_FILL.Q3 }} />Q3 Rendah</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: Q_FILL.Q4 }} />Q4 Cukup</span>
              </>
            )}
          </div>

          <div className="na-note">
            <strong>Wilayah Abu-abu (6 NA):</strong> <em>Tasikmalaya, Kota Cimahi, Kota Banjar</em> (Hotel Bintang 2025 NA) &bull; <em>Bekasi, Kota Bekasi, Kota Depok</em> (Kriminalitas Polda Jabar 2025 NA / Polda Metro Jaya).
          </div>
        </aside>

        {/* Right: Overview + IPA */}
        <main className="right-stack">
          <section className="card">
            <div className="region-hero">
              <div className="region-hero-left">
                <h2>{activeReg.name}</h2>
                {regionGap > 50000 && (
                  <span className="region-gap-pill has-gap">
                    Potensi +{fmtDec(regionGap / 1e6, 2)} jt
                  </span>
                )}
                {activeReg.wasted?.wasted_value_rp > 0 && (
                  <span className="region-gap-pill has-gap">
                    Wasted Value {fmtRpShort(activeReg.wasted.wasted_value_rp)}
                  </span>
                )}
              </div>
              <button type="button" className={`cluster-badge ${clusterOpen ? 'expanded' : ''}`} style={{ background: activeReg.cluster_color }} onClick={() => setClusterOpen(v => !v)}>
                <span>Cluster {activeReg.cluster}: {activeReg.cluster_short}</span>
                <span className="chev">&rsaquo;</span>
              </button>
            </div>

            <div className={`overview-body ${clusterOpen ? 'expanded' : ''}`}>
              <div className="overview-main">
                <div className="kpi-grid">
                  <div className={`kpi-box ${totalGain > 0 ? 'hero-simulated' : 'hero-default'}`}>
                    <div className="kpi-label">{totalGain > 0 ? 'Simulasi Pengunjung 2025' : 'Total Pengunjung 2025'}</div>
                    <div className="kpi-val">{fmtInt(animatedTotal)}</div>
                    <div className="kpi-sub">
                      {totalGain > 0
                        ? <>Awal: {fmtInt(activeReg.y_total)} &bull; <strong>+{fmtInt(animatedGain)} (+{((totalGain / activeReg.y_total) * 100).toFixed(1).replace('.', ',')}%)</strong></>
                        : <>Lokal: {fmtInt(activeReg.y_nusan)} &bull; Asing: {fmtInt(activeReg.y_manca)}</>}
                    </div>
                  </div>
                  <div className="kpi-box">
                    <div className="kpi-label">Hotel Bintang</div>
                    <div className="kpi-val">{fmtInt(m['Jumlah Akomodasi yang Tersedia pada Hotel Bintang'].val)} unit</div>
                    <div className="kpi-sub">{fmtInt(m['Jumlah Kamar yang Tersedia pada Hotel Bintang'].val)} kamar tersedia</div>
                  </div>
                  <div className="kpi-box">
                    <div className="kpi-label">Hotel Nonbintang</div>
                    <div className="kpi-val">{fmtInt(m['Jumlah Akomodasi yang Tersedia pada Hotel Nonbintang'].val)} unit</div>
                    <div className="kpi-sub">{fmtInt(m['Jumlah Kamar yang Tersedia pada Hotel Nonbintang'].val)} kamar tersedia</div>
                  </div>
                  <div className="kpi-box">
                    <div className="kpi-label">Potensi ODTW</div>
                    <div className="kpi-val">{fmtInt(m['Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)'].val)} objek</div>
                    <div className="kpi-sub">Gap Cluster: {m['Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)'].gap_c_pct >= 0 ? '+' : ''}{fmtDec(m['Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)'].gap_c_pct, 1)}%</div>
                  </div>
                </div>

                <div className="pc-section">
                  <div className="pc-section-title">Karakteristik Wilayah (4 Dimensi Utama)</div>
                  <div className="pc-strip">
                    {activeReg.pcs.map((v, i) => {
                      const d = describePC(i, v);
                      return (
                        <div key={i} className="pc-chip">
                          <div className="pc-chip-head">
                            <span className="pc-chip-ico">{pcIcons[i]}</span>
                            <span className="pc-chip-lbl">{pcLabels[i]}</span>
                          </div>
                          <span className="pc-chip-val" style={{ color: d.color }}>{d.label}</span>
                          <span className="pc-chip-rank">Peringkat #{d.rank} dari {d.n} daerah</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pc-section" style={{ marginTop: 8 }}>
                  <div className="pc-section-title">Indikator Baru 2025 (Akses, Kuliner &amp; Keamanan)</div>
                  <div className="pc-strip" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                    <div className="pc-chip">
                      <div className="pc-chip-lbl">Panjang Jalan (2025)</div>
                      <div className="pc-chip-val" style={{ color: 'var(--text)' }}>{fmtInt(m['Panjang Jalan (km)'].val)} km</div>
                      <div className="pc-chip-rank">Negara {fmtInt(ex.jalan_negara_km || 0)} &bull; Prov {fmtInt(ex.jalan_provinsi_km || 0)} &bull; Kab {fmtInt(ex.jalan_kabkota_km || 0)}</div>
                    </div>
                    <div className="pc-chip">
                      <div className="pc-chip-lbl">Rumah Makan &amp; Restoran</div>
                      <div className="pc-chip-val" style={{ color: 'var(--text)' }}>{fmtInt(m['Jumlah Rumah Makan dan Restoran'].val)} unit</div>
                      <div className="pc-chip-rank">Gap Cluster: {m['Jumlah Rumah Makan dan Restoran'].gap_c_pct >= 0 ? '+' : ''}{fmtDec(m['Jumlah Rumah Makan dan Restoran'].gap_c_pct, 1)}%</div>
                    </div>
                    <div className="pc-chip">
                      <div className="pc-chip-lbl">Risiko Kriminalitas (2025)</div>
                      <div className="pc-chip-val" style={{ color: 'var(--text)' }}>{fmtInt(m['Risiko Kriminalitas (Crime Rate)'].val)} / 100 rb</div>
                      <div className="pc-chip-rank">Selesai {fmtDec(ex.crime_selesai_pct_2025 || 0, 0)}% &bull; {activeReg.name === 'Bandung Barat' ? 'Polres Cimahi' : (ex.polres || 'Polres')}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="cluster-drawer" aria-hidden={!clusterOpen}>
                <div style={{ fontSize: '0.75rem' }}><strong>{activeReg.cluster_name}</strong> ({clusterMembers.length} daerah)</div>
                <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.35 }}>
                  {CLUSTER_DESC[activeReg.cluster]} <em>(Dihitung dari 4 Principal Component PC1&ndash;PC4)</em>
                </div>
                <div className="cluster-pc-grid">
                  {pcMeans.map((v, i) => {
                    const d = describePC(i, v);
                    return (
                      <div key={i} className="cluster-pc-box">
                        <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontWeight: 700 }}>{pcLabels[i]} (PC{i + 1})</div>
                        <div style={{ fontSize: '0.74rem', fontWeight: 800, color: d.color, marginTop: 1 }}>{d.label}</div>
                        <div className="pc-meter"><div className="pc-meter-fill" style={{ width: `${Math.max(8, d.pct)}%`, background: d.color }} /></div>
                        <div className="pc-var-tags">
                          {PC_VARS[i].slice(0, 2).map(item => <span key={item.name} className={`pc-var-tag ${item.dir}`}>{item.dir === 'up' ? '↑' : '↓'} {item.name}</span>)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div className="card-title">IPA Matrix &amp; Prioritas Peningkatan</div>
              <SlidingToggle
                options={[
                  { value: 'jabar', label: 'vs Jabar' },
                  { value: 'cluster', label: 'vs Cluster' }
                ]}
                value={benchmarkMode}
                onChange={val => {
                  setBenchmarkMode(val);
                  setCheckedKeys(new Set());
                }}
              />
            </div>

            <div className="ipa-split">
              <div className="svg-wrap" onMouseLeave={() => setIpaTip(null)}>
                <svg id="ipaChart" viewBox="0 0 520 380" style={{ width: '100%', maxHeight: 215, display: 'block' }}>
                  <rect x={pad.l} y={pad.t} width={x0 - pad.l} height={yCut - pad.t} fill="#fff1f2" opacity="0.7" />
                  <rect x={x0} y={pad.t} width={pad.l + plotW - x0} height={yCut - pad.t} fill="#ecfdf5" opacity="0.7" />
                  <rect x={pad.l} y={yCut} width={x0 - pad.l} height={pad.t + plotH - yCut} fill="#f8fafc" opacity="0.9" />
                  <rect x={x0} y={yCut} width={pad.l + plotW - x0} height={pad.t + plotH - yCut} fill="#f0f9ff" opacity="0.7" />
                  <text x={pad.l + 8} y={pad.t + 16} fontSize="10" fontWeight="800" fill="#be123c">Q1: PRIORITAS UTAMA</text>
                  <text x={pad.l + plotW - 8} y={pad.t + 16} textAnchor="end" fontSize="10" fontWeight="800" fill="#047857">Q2: PERTAHANKAN</text>
                  <text x={pad.l + 8} y={pad.t + plotH - 8} fontSize="10" fontWeight="700" fill="#64748b">Q3: PRIORITAS RENDAH</text>
                  <text x={pad.l + plotW - 8} y={pad.t + plotH - 8} textAnchor="end" fontSize="10" fontWeight="700" fill="#0369a1">Q4: SUDAH CUKUP</text>
                  <line x1={x0} y1={pad.t} x2={x0} y2={pad.t + plotH} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth="1.2" />
                  <line x1={pad.l} y1={yCut} x2={pad.l + plotW} y2={yCut} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth="1.2" />
                  <text x={pad.l + plotW / 2} y={372} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#475569">
                    {benchmarkMode === 'cluster' ? 'Selisih Fasilitas vs Sesama Cluster (0% = Setara Cluster)' : 'Posisi Fasilitas vs Rata-rata Jabar (0 = Setara Rata-rata)'}
                  </text>
                  <text x={14} y={pad.t + plotH / 2} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#475569" transform={`rotate(-90 14 ${pad.t + plotH / 2})`}>
                    Tingkat Pengaruh ke Wisatawan (Bobot Model)
                  </text>
                  {data.variables.map(v => {
                    const q = getQuad(activeReg, v.key);
                    const isFilt = mapMode === 'focus' && selectedVar === v.key;
                    return (
                      <circle
                        key={v.key}
                        cx={sx(getPerf(activeReg, v.key))}
                        cy={sy(v.imp_beta)}
                        r={isFilt ? 8 : 5.5}
                        fill={Q_FILL[q]}
                        stroke={isFilt ? '#0f172a' : '#ffffff'}
                        strokeWidth={isFilt ? 2.5 : 1.5}
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setIpaTip({ v, m: activeReg.metrics[v.key], q })}
                        onClick={() => { setMapMode('focus'); setSelectedVar(v.key); }}
                      />
                    );
                  })}
                </svg>
                {ipaTip && (
                  <div className="tooltip" style={{ left: 10, top: 10 }}>
                    <strong>{ipaTip.v.label} ({ipaTip.q})</strong><br />
                    {benchmarkMode === 'cluster' ? (
                      <>
                        Nilai: <strong>{fmtInt(ipaTip.m.val)}</strong> (Cluster: {fmtDec(ipaTip.m.c_mean, 1)})<br />
                        Gap Cluster: <strong>{ipaTip.m.gap_c_pct >= 0 ? '+' : ''}{fmtDec(ipaTip.m.gap_c_pct, 1)}%</strong>
                      </>
                    ) : (
                      <>
                        Nilai: <strong>{fmtInt(ipaTip.m.val)}</strong> (Jabar: {fmtDec(ipaTip.v.jabar_mean, 1)})<br />
                        {ipaTip.m.z >= 0 ? 'Di atas rata-rata Jabar' : 'Di bawah rata-rata Jabar'} (Z = {fmtDec(ipaTip.m.z, 2)})
                      </>
                    )}
                  </div>
                )}
              </div>

              <div>
                <div className="prio-hdr">
                  <div className="card-title" style={{ fontSize: '0.84rem' }}>Prioritas Peningkatan (Q1)</div>
                  <span className="info-wrap" onMouseEnter={() => setSimInfoOpen(true)} onMouseLeave={() => setSimInfoOpen(false)}>
                    <button type="button" className="info-btn" onClick={() => setSimInfoOpen(true)} onBlur={() => setSimInfoOpen(false)} aria-label="Penjelasan Simulasi Q1">i</button>
                    {simInfoOpen && (
                      <div className="info-pop prio-pop">
                        <strong>Cara Hitung Simulasi:</strong><br />
                        Estimasi indikatif jika indikator Q1 dinaikkan menyamai rata-rata <strong>{benchmarkMode === 'cluster' ? 'Cluster' : 'Jabar'}</strong> berdasarkan bobot model PCR (<code>&beta; &times; &Delta;Z &times; s_Y</code>). Bersifat korelatif, bukan jaminan kausal.<br />
                        <button type="button" className="info-pop-link" onClick={() => { setSimInfoOpen(false); onOpenMethod(); }}>
                          Lihat metodologi lengkap &rarr;
                        </button>
                      </div>
                    )}
                  </span>
                </div>
                {checkedStarCount >= 2 && (
                  <div className="sim-warn">
                    Catatan: sub-indikator Hotel Bintang saling berkorelasi; hasil merupakan batas atas estimasi.
                  </div>
                )}
                <div className="priority-box">
                  {q1Items.length === 0 ? (
                    <div className="empty-q1">
                      Tidak ada variabel di Kuadran Q1 untuk {activeReg.name} ({benchmarkMode === 'cluster' ? 'sesama Cluster' : 'rata-rata Jabar'}).
                    </div>
                  ) : (
                    <>
                      {[
                        { lbl: 'Driver Utama (Signifikan)', cls: 'prio-group-lbl', list: primaryQ1 },
                        { lbl: 'Indikator Pendukung (Indikatif)', cls: 'prio-group-lbl muted', list: supportQ1 }
                      ].filter(g => g.list.length > 0).map(g => (
                        <React.Fragment key={g.lbl}>
                          <div className={g.cls}>{g.lbl}</div>
                          {g.list.map(item => {
                            const gain = calcPrioGain(item);
                            const isChk = checkedKeys.has(item.key);
                            const targetMean = benchmarkMode === 'cluster' ? item.c_mean : item.jabar_mean;
                            const gapUnits = Math.max(1, Math.ceil(targetMean - item.val));
                            const gapPct = benchmarkMode === 'cluster'
                              ? item.gap_c_pct
                              : (item.jabar_mean > 0 ? ((item.val - item.jabar_mean) / item.jabar_mean) * 100 : 0);
                            const unit = getUnitLabel(item.key);
                            return (
                              <label key={item.key} className={`prio-item ${isChk ? 'checked' : ''}`}>
                                <input
                                  type="checkbox"
                                  checked={isChk}
                                  onChange={() => toggleCheck(item.key)}
                                  style={{ marginTop: 3, accentColor: '#059669', width: 15, height: 15, cursor: 'pointer', flexShrink: 0 }}
                                />
                                <div style={{ flex: 1 }}>
                                  <div className="prio-item-top">
                                    <span>{item.label}</span>
                                    <span style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>+{fmtInt(gain)} wisatawan</span>
                                  </div>
                                  <div className="prio-item-sub">
                                    {fmtInt(item.val)} &rarr; {fmtDec(targetMean, 1)} {unit} (<strong>+{fmtInt(gapUnits)}</strong> &bull; Gap <strong>{gapPct >= 0 ? '+' : ''}{fmtDec(gapPct, 1)}%</strong>)
                                  </div>
                                </div>
                              </label>
                            );
                          })}
                        </React.Fragment>
                      ))}
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
