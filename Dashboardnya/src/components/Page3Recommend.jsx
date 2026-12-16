import React, { useEffect, useMemo, useRef, useState } from 'react';
import SlidingToggle from './SlidingToggle.jsx';
import Disclosure from './Disclosure.jsx';
import CustomSelect from './CustomSelect.jsx';
import InfraIcon from './InfraIcon.jsx';
import { calcEconomicImpact, calcRegionGap, fmtDec, fmtInt, fmtRpShort } from '../utils/analytics.js';
import { computeReadinessIndex } from '../utils/policyEngine.js';

const Q_FILL = { Q1: '#2C322D', Q2: '#7B917E', Q3: '#CED2CB', Q4: '#AFC1AA' };
const C_FILL = { 0: '#9BB099', 1: '#6D8370', 2: '#BCC9B6', 3: '#181918' };
const CLUSTER_META = {
  0: {
    traits: ['Fasilitas kesehatan & kuliner padat', 'Akses jalan tertinggi se-Jabar'],
    strategy: 'Optimalkan wisata perkotaan, transit, dan konektivitas antar-kawasan.'
  },
  1: {
    traits: ['Jumlah objek wisata alam (ODTW) tertinggi', 'Akomodasi & sanitasi masih tertinggal'],
    strategy: 'Bangun hotel berbintang, klinik wisata, dan pengolahan sampah di sentra alam.'
  },
  2: {
    traits: ['Kapasitas hotel moderat–rendah', 'Kunjungan ditopang wisata harian (day-trip)'],
    strategy: 'Perkuat penginapan & sentra kuliner agar wisatawan menginap lebih lama.'
  },
  3: {
    traits: ['Kapasitas Hotel Bintang tertinggi se-Jabar', 'Pusat MICE & amenitas metropolitan'],
    strategy: 'Jaga kualitas layanan premium, event internasional, dan lama tinggal.'
  }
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
    label: 'Akomodasi & Perkotaan',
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
    label: 'Akses Jalan & Keamanan',
    keys: ['Panjang Jalan (km)', 'Risiko Kriminalitas (Crime Rate)', 'Jumlah Posyandu', 'Jumlah Klinik Pratama', 'Jumlah Rumah Sakit Umum']
  },
  {
    label: 'Objek Wisata & Penginapan Lokal',
    keys: ['Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)', 'Jumlah Akomodasi yang Tersedia pada Hotel Nonbintang']
  },
  {
    label: 'Kuliner & Kesehatan Dasar',
    keys: ['Jumlah Rumah Makan dan Restoran', 'Jumlah Puskesmas Rawat Inap']
  }
];

function useAnimatedNumber(target, duration = 450) {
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
      setDisplay(Math.round(startVal + (target - startVal) * eased));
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

function levelBadge(z) {
  if (z >= 0.6) return { text: 'Kuat', color: '#1F6E43', dot: '#22C55E', bg: '#E6F4EC' };
  if (z >= -0.25) return { text: 'Sedang', color: '#9A5B13', dot: '#F59E0B', bg: '#FEF3C7' };
  return { text: 'Perlu Ditingkatkan', color: '#B42318', dot: '#EF4444', bg: '#FEE4E2' };
}

function wasteBadge(pct) {
  if (pct >= 50) return { text: 'Baik', color: '#1F6E43', dot: '#22C55E', bg: '#E6F4EC' };
  if (pct >= 20) return { text: 'Sedang', color: '#9A5B13', dot: '#F59E0B', bg: '#FEF3C7' };
  return { text: 'Minim', color: '#B42318', dot: '#EF4444', bg: '#FEE4E2' };
}

function crimeBadge(z) {
  if (z <= -0.25) return { text: 'Aman', color: '#1F6E43', dot: '#22C55E' };
  if (z <= 0.6) return { text: 'Sedang', color: '#9A5B13', dot: '#F59E0B' };
  return { text: 'Waspada', color: '#B42318', dot: '#EF4444' };
}

function driverStrengthBadge(beta) {
  if (beta >= 0.12) return { text: 'Sangat Kuat', color: '#15803D', bg: '#DCFCE7', dot: '#16A34A' };
  if (beta >= 0.07) return { text: 'Kuat', color: '#B45309', bg: '#FEF3C7', dot: '#F59E0B' };
  return { text: 'Pendukung', color: '#1D4ED8', bg: '#DBEAFE', dot: '#3B82F6' };
}

export default function Page3Recommend({ data, mapPaths, selectedRegion, onSelectRegion, onGoPolicy, onOpenMethod }) {
  const [mapMode, setMapMode] = useState('overview');
  const [selectedVar, setSelectedVar] = useState('Jumlah Akomodasi yang Tersedia pada Hotel Bintang');
  const [onlyQ1, setOnlyQ1] = useState(false);
  const [mapFocusQuad, setMapFocusQuad] = useState(null);
  const [mapClusterFilter, setMapClusterFilter] = useState(null);
  const [benchmarkMode, setBenchmarkMode] = useState('jabar');
  const [ipaView, setIpaView] = useState('sim');
  const [hoverQuad, setHoverQuad] = useState(null);
  const [lockedQuad, setLockedQuad] = useState(null);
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
        q_active: getQuad(activeReg, v.key)
      }))
      .filter(r => r.q_active === 'Q1')
      .sort((a, b) => b.imp_beta - a.imp_beta);
  }, [data, activeReg, benchmarkMode]);

  const veryStrongQ1 = q1Items.filter(r => r.imp_beta >= 0.12);
  const strongQ1 = q1Items.filter(r => r.imp_beta >= 0.07 && r.imp_beta < 0.12);
  const supportQ1 = q1Items.filter(r => r.imp_beta < 0.07);

  const checkedStarCount = useMemo(
    () => [...checkedKeys].filter(k => HOTEL_STAR_KEYS.has(k)).length,
    [checkedKeys]
  );

  const totalGain = useMemo(() => {
    return q1Items.filter(r => checkedKeys.has(r.key)).reduce((s, r) => s + calcPrioGain(r), 0);
  }, [q1Items, checkedKeys, benchmarkMode]);

  const econImpact = useMemo(
    () => calcEconomicImpact(totalGain, data.wasted_summary),
    [totalGain, data.wasted_summary]
  );

  const animatedTotal = useAnimatedNumber(activeReg.y_total + totalGain, 450);
  const animatedGain = useAnimatedNumber(totalGain, 450);

  const toggleCheck = (key) => {
    setCheckedKeys(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const scopeRegions = benchmarkMode === 'cluster'
    ? data.regions.filter(r => r.cluster === activeReg.cluster)
    : data.regions;
  const qCounts = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
  const qRegions = { Q1: [], Q2: [], Q3: [], Q4: [] };
  scopeRegions.forEach(r => {
    const q = getQuad(r, selectedVar);
    qCounts[q]++;
    qRegions[q].push(r.name);
  });

  const clusterMembers = data.regions.filter(r => r.cluster === activeReg.cluster);

  // IPA chart geometry
  const xVals = data.variables.map(v => getPerf(activeReg, v.key));
  const bVals = data.variables.map(v => v.imp_beta);
  const xMin = benchmarkMode === 'cluster' ? Math.min(-110, Math.floor(Math.min(...xVals) / 10) * 10 - 15) : Math.min(-2.2, Math.floor(Math.min(...xVals) * 10) / 10 - 0.3);
  const xMax = benchmarkMode === 'cluster' ? Math.max(110, Math.ceil(Math.max(...xVals) / 10) * 10 + 15) : Math.max(2.2, Math.ceil(Math.max(...xVals) * 10) / 10 + 0.3);
  const yMin = Math.min(-0.10, Math.min(...bVals) - 0.03);
  const yMax = Math.max(0.26, Math.max(...bVals) + 0.03);
  const pad = { l: 48, r: 20, t: 24, b: 42 };
  const plotW = 520 - pad.l - pad.r, plotH = 360 - pad.t - pad.b;
  const sx = x => pad.l + ((x - xMin) / (xMax - xMin)) * plotW;
  const sy = y => pad.t + plotH - ((y - yMin) / (yMax - yMin)) * plotH;
  const x0 = sx(0), yCut = sy(0.05);

  const m = activeReg.metrics;
  const ex = activeReg.extra || {};
  const hotelLvl = levelBadge(m['Jumlah Kamar yang Tersedia pada Hotel Bintang']?.z ?? 0);
  const jalanLvl = levelBadge(m['Panjang Jalan (km)']?.z ?? 0);
  const rmLvl = levelBadge(m['Jumlah Rumah Makan dan Restoran']?.z ?? 0);
  const sampahPct = ex.sampah_terolah_pct ?? 0;
  const sampahLvl = wasteBadge(sampahPct);
  const crimeLvl = crimeBadge(m['Risiko Kriminalitas (Crime Rate)']?.z ?? 0);
  const readinessScore = useMemo(() => computeReadinessIndex(activeReg, data), [activeReg, data]);

  return (
    <section>
      <div className="action-banner">
        <div className="action-banner-left">
          <span className="action-step">03 | Simulasi Daerah</span>
          <div className="action-title-txt">
            Peta Kesiapan &amp; Simulasi Dampak Infrastruktur Daerah: setiap wilayah memiliki klaster wilayah dan celah fasilitas berbeda, sehingga pembenahan tepat sasaran pada fasilitas prioritas berpotensi mendorong lonjakan kunjungan serta dampak ekonomi daerah secara signifikan.
          </div>
        </div>
      </div>

      <div className="main-grid">
        {/* Left: Map */}
        <aside className="card card-frameless-map">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div className="card-title">Peta Jawa Barat</div>
            <SlidingToggle
              options={[
                { value: 'overview', label: 'Klaster Wilayah' },
                { value: 'focus', label: 'Fokus Fasilitas' }
              ]}
              value={mapMode}
              onChange={val => {
                setMapMode(val);
                if (val === 'overview') setOnlyQ1(false);
              }}
            />
          </div>

          {mapMode === 'focus' && (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <CustomSelect
                  fullWidth
                  value={selectedVar}
                  onChange={setSelectedVar}
                  ariaLabel="Pilih fasilitas untuk difokuskan di peta"
                  groups={PC_GROUPS.map(g => ({
                    label: g.label,
                    options: g.keys.filter(k => varMap[k]).map(k => ({ value: k, label: varMap[k].label }))
                  }))}
                />
              </div>
              <button
                type="button"
                className={`btn-pill ${onlyQ1 || mapFocusQuad === 'Q1' ? 'active' : ''}`}
                style={{ whiteSpace: 'nowrap' }}
                onClick={() => {
                  const next = !(onlyQ1 || mapFocusQuad === 'Q1');
                  setOnlyQ1(next);
                  setMapFocusQuad(null);
                }}
              >
                Sorot Prioritas
              </button>
            </div>
          )}

          <div className="map-wrap" onMouseLeave={() => setMapTip(null)}>
            <svg id="jabarMap" viewBox="0 0 800 560" style={{ width: '100%', maxHeight: 230, display: 'block' }}>
              {mapPaths.map(mp => {
                const r = regMap[mp.name];
                if (!r) {
                  const naDim = mapMode === 'overview' && mapClusterFilter !== null && mapClusterFilter !== 'NA';
                  return <path key={mp.name} className={`map-region na-region ${naDim ? 'dimmed' : ''}`} d={mp.d} onMouseEnter={() => setMapTip({ name: mp.name, na: true, reason: data.na_reasons?.[mp.name] })} />;
                }
                let fill = C_FILL[r.cluster];
                let dimmed = false;
                if (mapMode === 'overview') {
                  if (mapClusterFilter !== null && (mapClusterFilter === 'NA' || r.cluster !== mapClusterFilter)) {
                    dimmed = true;
                  }
                } else if (mapMode === 'focus') {
                  const q = getQuad(r, selectedVar);
                  if (benchmarkMode === 'cluster' && r.cluster !== activeReg.cluster) {
                    fill = '#DCDFD9'; dimmed = true;
                  } else {
                    fill = Q_FILL[q];
                    if ((onlyQ1 && q !== 'Q1') || (mapFocusQuad && q !== mapFocusQuad)) dimmed = true;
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
                  <><strong>{mapTip.name}</strong><br />{mapTip.r.cluster_short}<br />Pengunjung: <strong>{fmtInt(mapTip.r.y_total)}</strong></>
                ) : (
                  <>
                    <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <span>{mapTip.name} ({({ Q1: 'Prioritas Utama', Q2: 'Pertahankan', Q3: 'Prioritas Rendah', Q4: 'Sudah Cukup' })[mapTip.q] || mapTip.q})</span>
                    </strong>
                    <br />
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <InfraIcon nameOrKey={selectedVar} size={13} color="#FFFFFF" />
                      <span>{varMap[selectedVar].label}: <strong>{fmtInt(mapTip.r.metrics[selectedVar].val)}</strong></span>
                    </span>
                  </>
                )}
              </div>
            )}
            {((mapMode === 'overview' && mapClusterFilter !== null) || (mapMode === 'focus' && (mapFocusQuad !== null || onlyQ1))) && (
              <button
                type="button"
                aria-label="Keluar dari filter peta"
                onClick={() => {
                  if (mapMode === 'overview') setMapClusterFilter(null);
                  else {
                    setMapFocusQuad(null);
                    setOnlyQ1(false);
                  }
                }}
                style={{
                  position: 'absolute',
                  top: 8,
                  right: 8,
                  border: '1px solid rgba(24,25,24,0.16)',
                  background: 'rgba(255,255,255,0.92)',
                  backdropFilter: 'blur(8px)',
                  color: '#181918',
                  borderRadius: 999,
                  padding: '4px 10px',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  boxShadow: '0 4px 12px rgba(24,25,24,0.08)'
                }}
              >
                <span>
                  {mapMode === 'overview'
                    ? ({ 1: 'Wisata Alam', 2: 'Berkembang', 0: 'Urban/Penyangga', 3: 'Metropolitan', NA: 'NA' })[mapClusterFilter]
                    : ({ Q1: 'Prioritas Utama', Q2: 'Pertahankan', Q3: 'Prioritas Rendah', Q4: 'Sudah Cukup' })[onlyQ1 ? 'Q1' : mapFocusQuad]}
                </span>
                <span aria-hidden="true" style={{ fontSize: '0.9rem', lineHeight: 1 }}>&times;</span>
              </button>
            )}
          </div>

          <div className="map-legend">
            {mapMode === 'overview' ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {[
                  { id: 1, label: `Wisata Alam (${data.regions.filter(r => r.cluster === 1).length})`, fill: C_FILL[1] },
                  { id: 2, label: `Berkembang (${data.regions.filter(r => r.cluster === 2).length})`, fill: C_FILL[2] },
                  { id: 0, label: `Urban/Penyangga (${data.regions.filter(r => r.cluster === 0).length})`, fill: C_FILL[0] },
                  { id: 3, label: `Metropolitan (${data.regions.filter(r => r.cluster === 3).length})`, fill: C_FILL[3] },
                  { id: 'NA', label: `NA (${Object.keys(data.na_reasons || {}).length})`, fill: '#DCDFD9' }
                ].map(item => {
                  const isAct = mapClusterFilter === item.id;
                  return (
                    <button
                      key={String(item.id)}
                      type="button"
                      onClick={() => setMapClusterFilter(prev => (prev === item.id ? null : item.id))}
                      style={{
                        border: isAct ? '1px solid rgba(24,25,24,0.28)' : '1px solid transparent',
                        background: isAct ? 'rgba(255,255,255,0.9)' : 'transparent',
                        borderRadius: 999,
                        padding: '3px 9px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        fontSize: '0.72rem',
                        fontWeight: isAct ? 700 : 500,
                        color: 'var(--ink-charcoal)',
                        cursor: 'pointer',
                        fontFamily: 'inherit'
                      }}
                    >
                      <span className="legend-swatch" style={{ background: item.fill }} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div style={{ width: '100%' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {[
                    { id: 'Q1', label: `Prioritas Utama (${qCounts.Q1})`, fill: Q_FILL.Q1 },
                    { id: 'Q2', label: `Pertahankan (${qCounts.Q2})`, fill: Q_FILL.Q2 },
                    { id: 'Q3', label: `Prioritas Rendah (${qCounts.Q3})`, fill: Q_FILL.Q3 },
                    { id: 'Q4', label: `Sudah Cukup (${qCounts.Q4})`, fill: Q_FILL.Q4 }
                  ].map(item => {
                    const activeFilterQ = onlyQ1 ? 'Q1' : mapFocusQuad;
                    const isAct = (activeFilterQ || (qRegions.Q1.length > 0 ? 'Q1' : 'Q2')) === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setOnlyQ1(false);
                          setMapFocusQuad(prev => (prev === item.id ? null : item.id));
                        }}
                        style={{
                          border: isAct ? '1px solid rgba(24,25,24,0.28)' : '1px solid transparent',
                          background: isAct ? 'rgba(255,255,255,0.9)' : 'transparent',
                          borderRadius: 999,
                          padding: '3px 9px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: '0.72rem',
                          fontWeight: isAct ? 700 : 500,
                          color: 'var(--ink-charcoal)',
                          cursor: 'pointer',
                          fontFamily: 'inherit'
                        }}
                      >
                        <span className="legend-swatch" style={{ background: item.fill }} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const activeQ = (onlyQ1 ? 'Q1' : mapFocusQuad) || (qRegions.Q1.length > 0 ? 'Q1' : 'Q2');
                  const names = qRegions[activeQ] || [];
                  const facLabel = varMap[selectedVar].label;
                  const headings = {
                    Q1: `Prioritaskan ${facLabel} di:`,
                    Q2: `Pertahankan ${facLabel} di:`,
                    Q3: `Prioritas rendah untuk ${facLabel} di:`,
                    Q4: `${facLabel} sudah cukup di:`
                  };
                  const reasons = {
                    Q1: 'Perlu ditingkatkan segera karena fasilitas ini berdampak besar menaikkan jumlah wisatawan, tapi kondisinya masih tertinggal.',
                    Q2: 'Sudah unggul dan berdampak besar menaikkan wisatawan. Jaga agar kualitasnya tetap terjaga.',
                    Q3: 'Masih tertinggal, namun pengaruhnya terhadap kenaikan jumlah wisatawan relatif kecil.',
                    Q4: 'Sudah memadai, dengan pengaruh langsung ke jumlah wisatawan yang relatif kecil.'
                  };
                  return (
                    <div style={{ marginTop: 6, padding: '8px 10px', borderRadius: 12, background: 'rgba(255,255,255,0.82)', color: 'var(--ink-charcoal)' }}>
                      <div style={{ fontSize: '0.73rem', fontWeight: 700, marginBottom: 2 }}>
                        {headings[activeQ]}
                      </div>
                      <div style={{ fontSize: '0.69rem', color: 'var(--ink-muted)', marginBottom: 6, lineHeight: 1.35 }}>
                        {reasons[activeQ]}
                      </div>
                      {names.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, maxHeight: 62, overflowY: 'auto' }}>
                          {names.map(name => {
                            const isCur = name === selectedRegion;
                            return (
                              <button
                                key={name}
                                type="button"
                                onClick={() => selectRegion(name)}
                                style={{
                                  border: 'none',
                                  borderRadius: 999,
                                  padding: '2px 8px',
                                  fontSize: '0.69rem',
                                  fontWeight: isCur ? 700 : 500,
                                  background: isCur ? '#181918' : 'rgba(24,25,24,0.08)',
                                  color: isCur ? '#FFFFFF' : '#181918',
                                  cursor: 'pointer',
                                  fontFamily: 'inherit'
                                }}
                              >
                                {name}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.71rem', color: 'var(--ink-muted)' }}>Tidak ada wilayah pada kategori ini.</div>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {selectedRegion && (
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%', justifyContent: 'center', display: 'inline-flex', alignItems: 'center', gap: 8 }}
                onClick={() => onGoPolicy(activeReg.name)}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                </svg>
                <span>Baca Playbook Aksi {activeReg.name} &rarr;</span>
              </button>
            )}
            <Disclosure title="Info 6 Wilayah Data NA (2025)" badge="6 Daerah">
              <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Kab. Tasikmalaya, Kota Cimahi, Kota Banjar (Hotel Bintang NA) | Bekasi, Kota Bekasi, Kota Depok (Kriminalitas Polda Metro Jaya). Profil parsial Kab. Tasikmalaya (Potensi Ekonomi Rp 6,81 T) tersedia di Tab <strong>Aksi Pemprov</strong>.
              </div>
            </Disclosure>
          </div>
        </aside>

        {/* Right: 3 Clean Blocks */}
        <main className="right-stack">
          {/* Block 1 & 2: Header, 4 KPIs, Economic Sim Bar & Plain-Language Profile */}
          <section className="card">
            <div className="region-hero">
              <div className="region-hero-left">
                <h2>{activeReg.name}</h2>
                {regionGap > 50000 && (
                  <span className="region-gap-pill">Potensi Model +{fmtDec(regionGap / 1e6, 2)} jt</span>
                )}
              </div>
              <button
                type="button"
                className="cluster-badge"
                title="Klik untuk melihat definisi klaster & daftar daerah anggotanya"
                style={{ background: C_FILL[activeReg.cluster], color: activeReg.cluster === 3 || activeReg.cluster === 1 ? '#FFFFFF' : '#181918' }}
                onClick={() => setClusterOpen(v => !v)}
              >
                <span style={{ opacity: 0.8, fontWeight: 500 }}>Klaster:</span>
                <span>{activeReg.cluster_short}</span>
                <span aria-hidden="true">{clusterOpen ? '▲' : '▼'}</span>
              </button>
              {totalGain > 0 && (
                <span
                  className="region-gap-pill num"
                  title={econImpact.breakdown.map(b => `${b.komponen.split('/')[0].trim()}: +${fmtRpShort(b.rp)}`).join(' | ')}
                  style={{ marginLeft: 'auto', background: '#DCFCE7', color: '#15803D', fontWeight: 700, border: '1px solid #86EFAC' }}
                >
                  Est. Ekonomi +{fmtRpShort(econImpact.totalRp)}
                </span>
              )}
            </div>

            {clusterOpen && (
              <div className="cluster-drawer" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.15fr', gap: 12, alignItems: 'start' }}>
                <div>
                  <div style={{ fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-muted)', marginBottom: 4 }}>
                    Ciri Utama ({activeReg.cluster_short})
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: '0.76rem', lineHeight: 1.45, color: 'var(--ink-charcoal)' }}>
                    {(CLUSTER_META[activeReg.cluster]?.traits || []).map(t => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div style={{ fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-muted)', marginBottom: 4 }}>
                    Arah Pengembangan
                  </div>
                  <div style={{ fontSize: '0.76rem', lineHeight: 1.45, color: 'var(--ink-charcoal)', fontWeight: 500 }}>
                    {CLUSTER_META[activeReg.cluster]?.strategy}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-muted)', marginBottom: 5 }}>
                    Daerah Sekelas ({clusterMembers.length})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {clusterMembers.map(cm => {
                      const isCur = cm.name === activeReg.name;
                      return (
                        <button
                          key={cm.name}
                          type="button"
                          onClick={() => selectRegion(cm.name)}
                          style={{
                            border: 'none',
                            borderRadius: 999,
                            padding: '2px 8px',
                            fontSize: '0.7rem',
                            fontWeight: isCur ? 700 : 500,
                            background: isCur ? '#181918' : 'rgba(24,25,24,0.08)',
                            color: isCur ? '#FFFFFF' : '#181918',
                            cursor: 'pointer',
                            fontFamily: 'inherit'
                          }}
                        >
                          {cm.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <div className="kpi-grid" style={{ marginTop: clusterOpen ? 12 : 0 }}>
              <div className={`kpi-box ${totalGain > 0 ? 'hero-simulated' : 'hero-default'}`}>
                <div className="kpi-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  <span>{totalGain > 0 ? 'Simulasi Pengunjung 2025' : 'Total Pengunjung 2025'}</span>
                </div>
                <div className="kpi-val">{fmtInt(animatedTotal)}</div>
                <div className="kpi-sub">
                  {totalGain > 0 ? (
                    <>Awal: {fmtInt(activeReg.y_total)} | <strong>+{fmtInt(animatedGain)} (+{((totalGain / activeReg.y_total) * 100).toFixed(1).replace('.', ',')}%)</strong></>
                  ) : (
                    <div style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'center', gap: 4, marginTop: 4 }}>
                      <span
                        title="Wisnus = Wisatawan Nusantara (Domestik)"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                          background: 'rgba(255,255,255,0.92)',
                          borderRadius: 999,
                          padding: '2px 6px',
                          fontSize: '9.5px',
                          fontWeight: 600,
                          color: '#181918',
                          textShadow: 'none',
                          whiteSpace: 'nowrap',
                          cursor: 'help'
                        }}
                      >
                        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                        <span>Wisnus: {fmtInt(activeReg.y_nusan)}</span>
                        <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 11, height: 11, borderRadius: 999, background: 'rgba(24,25,24,0.12)', fontSize: '8px', fontWeight: 800 }}>i</span>
                      </span>
                      <span
                        title="Wisman = Wisatawan Mancanegara (Asing)"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                          background: 'rgba(255,255,255,0.92)',
                          borderRadius: 999,
                          padding: '2px 6px',
                          fontSize: '9.5px',
                          fontWeight: 600,
                          color: '#181918',
                          textShadow: 'none',
                          whiteSpace: 'nowrap',
                          cursor: 'help'
                        }}
                      >
                        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                          <circle cx="12" cy="12" r="10" />
                          <line x1="2" y1="12" x2="22" y2="12" />
                          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                        </svg>
                        <span>Wisman: {fmtInt(activeReg.y_manca)}</span>
                        <span aria-hidden="true" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 11, height: 11, borderRadius: 999, background: 'rgba(24,25,24,0.12)', fontSize: '8px', fontWeight: 800 }}>i</span>
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="kpi-box">
                <div className="kpi-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <InfraIcon nameOrKey="Hotel Bintang" size={13} />
                  <span>Hotel Bintang</span>
                </div>
                <div className="kpi-val">{fmtInt(m['Jumlah Akomodasi yang Tersedia pada Hotel Bintang'].val)} unit</div>
                <div className="kpi-sub">{fmtInt(m['Jumlah Kamar yang Tersedia pada Hotel Bintang'].val)} kamar tersedia</div>
              </div>

              <div className="kpi-box">
                <div className="kpi-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <InfraIcon nameOrKey="ODTW" size={13} />
                  <span>Potensi Objek Wisata</span>
                </div>
                <div className="kpi-val" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span>{fmtInt(m['Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)'].val)} ODTW</span>
                  <span
                    title="ODTW = Obyek Daya Tarik Wisata"
                    aria-label="ODTW = Obyek Daya Tarik Wisata"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 15,
                      height: 15,
                      borderRadius: 999,
                      background: 'rgba(24, 25, 24, 0.1)',
                      color: 'var(--ink-muted)',
                      fontSize: '10px',
                      fontWeight: 800,
                      cursor: 'help'
                    }}
                  >
                    i
                  </span>
                </div>
                <div className="kpi-sub">Nonbintang: {fmtInt(m['Jumlah Akomodasi yang Tersedia pada Hotel Nonbintang'].val)} unit</div>
              </div>

              <div className="kpi-box">
                <div className="kpi-label" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M14.5 9.5a2.5 2.5 0 0 0-5 0c0 2 5 1.5 5 4a2.5 2.5 0 0 1-5 0" />
                    <path d="M12 6.5v11" />
                  </svg>
                  <span>Potensi Ekonomi 2025</span>
                </div>
                <div className="kpi-val" style={{ color: (activeReg.wasted?.wasted_value_rp || 0) > 0 ? 'var(--crit)' : 'var(--good)' }}>
                  {(activeReg.wasted?.wasted_value_rp || 0) > 0 ? fmtRpShort(activeReg.wasted.wasted_value_rp) : 'Optimal'}
                </div>
                <div className="kpi-sub">
                  {(activeReg.wasted?.wasted_value_rp || 0) > 0
                    ? `Target ideal: ${fmtDec((activeReg.wasted.target_ideal_kunjungan || 0) / 1e6, 2)} jt`
                    : 'Melampaui benchmark Jabar'}
                </div>
              </div>
            </div>

            {/* Plain-language 2025 Profile Strip (Progressive Disclosure) */}
            <div style={{ marginTop: 14 }}>
              <Disclosure
                title="Profil Kesiapan Lokal 2025"
                subtitle="Ringkasan hotel, akses jalan, sentra kuliner, keamanan & pengelolaan sampah"
                badge={`Skor Kesiapan: ${readinessScore}/100`}
              >
                <div className="profile-strip" style={{ marginTop: 4 }}>
                  <div className="profile-chip">
                    <div className="profile-chip-lbl" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <InfraIcon nameOrKey="Hotel Bintang" size={14} />
                      <span>Daya Tampung Hotel</span>
                    </div>
                    <div className="profile-chip-val" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: hotelLvl.color }}>
                      <span style={{ width: 8, height: 8, borderRadius: 999, background: hotelLvl.dot, flexShrink: 0 }} />
                      <span>{hotelLvl.text}</span>
                    </div>
                    <div className="profile-chip-sub">{fmtInt(m['Jumlah Kamar yang Tersedia pada Hotel Bintang'].val)} kamar bintang</div>
                  </div>
                  <div className="profile-chip">
                    <div className="profile-chip-lbl" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <InfraIcon nameOrKey="Panjang Jalan" size={14} />
                      <span>Akses Jalan (2025)</span>
                    </div>
                    <div className="profile-chip-val" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: jalanLvl.color }}>
                      <span style={{ width: 8, height: 8, borderRadius: 999, background: jalanLvl.dot, flexShrink: 0 }} />
                      <span>{jalanLvl.text}</span>
                    </div>
                    <div className="profile-chip-sub">{fmtInt(m['Panjang Jalan (km)'].val)} km total ruas</div>
                  </div>
                  <div className="profile-chip">
                    <div className="profile-chip-lbl" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <InfraIcon nameOrKey="Rumah Makan" size={14} />
                      <span>Sentra Kuliner</span>
                    </div>
                    <div className="profile-chip-val" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: rmLvl.color }}>
                      <span style={{ width: 8, height: 8, borderRadius: 999, background: rmLvl.dot, flexShrink: 0 }} />
                      <span>{rmLvl.text}</span>
                    </div>
                    <div className="profile-chip-sub">{fmtInt(m['Jumlah Rumah Makan dan Restoran'].val)} rumah makan</div>
                  </div>
                  <div className="profile-chip">
                    <div className="profile-chip-lbl" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <InfraIcon nameOrKey="Sampah" size={14} />
                      <span>Pengelolaan Sampah</span>
                    </div>
                    <div className="profile-chip-val" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: sampahLvl.color }}>
                      <span style={{ width: 8, height: 8, borderRadius: 999, background: sampahLvl.dot, flexShrink: 0 }} />
                      <span>{sampahLvl.text}</span>
                    </div>
                    <div className="profile-chip-sub">{fmtDec(sampahPct, 1)}% sampah terolah</div>
                  </div>
                  <div className="profile-chip">
                    <div className="profile-chip-lbl" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <InfraIcon nameOrKey="Crime Rate" size={14} />
                      <span>Keamanan (Crime Rate)</span>
                    </div>
                    <div className="profile-chip-val" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: crimeLvl.color }}>
                      <span style={{ width: 8, height: 8, borderRadius: 999, background: crimeLvl.dot, flexShrink: 0 }} />
                      <span>{crimeLvl.text}</span>
                    </div>
                    <div className="profile-chip-sub">{fmtInt(m['Risiko Kriminalitas (Crime Rate)'].val)} kasus/100 rb</div>
                  </div>
                </div>
              </Disclosure>
            </div>
          </section>

          {/* Block 3: IPA Matrix & Simulator (Controls Left, List/Chart Right) */}
          <section className="card">
            <div className="ipa-controls-split">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div className="card-title">Simulasi Dampak Infrastruktur</div>
                    <span className="info-wrap" onMouseEnter={() => setSimInfoOpen(true)} onMouseLeave={() => setSimInfoOpen(false)}>
                      <button type="button" className="info-btn" onClick={() => setSimInfoOpen(v => !v)} aria-label="Penjelasan Simulasi">i</button>
                      {simInfoOpen && (
                        <div className="info-pop">
                          <strong>Cara Hitung Simulasi:</strong><br />
                          Menghitung perkiraan tambahan wisatawan dan pemasukan daerah jika fasilitas yang masih kurang ditambah hingga menyamai rata-rata <strong>{benchmarkMode === 'cluster' ? 'klaster wilayah yang sama' : 'Jawa Barat'}</strong> (asumsi belanja Rp {fmtInt(data.wasted_summary?.spend_per_visit_rp || 1456330)}/kunjungan).
                          <br />
                          <button type="button" className="info-pop-link" onClick={() => { setSimInfoOpen(false); onOpenMethod(); }}>
                            Lihat metodologi lengkap &rarr;
                          </button>
                        </div>
                      )}
                    </span>
                  </div>
                  <div className="card-sub" style={{ marginTop: 4 }}>
                    {ipaView === 'sim'
                      ? 'Centang fasilitas yang ingin ditambah di sebelah kanan untuk melihat proyeksi tambahan wisatawan & dampak ekonominya.'
                      : 'Peta posisi seluruh fasilitas berdasarkan tingkat ketertinggalan (sumbu mendatar) dan dampaknya ke kunjungan (sumbu tegak).'}
                  </div>
                </div>

                <div className="ipa-ctrl-block">
                  <div className="ipa-ctrl-lbl">Mode Tampilan</div>
                  <div className="p2-subnav" role="tablist" aria-label="Pilih mode tampilan prioritas fasilitas">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={ipaView === 'sim'}
                      className={`p2-subnav-btn ${ipaView === 'sim' ? 'active' : ''}`}
                      onClick={() => setIpaView('sim')}
                      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>
                      <span>Daftar ({q1Items.length})</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={ipaView === 'matrix'}
                      className={`p2-subnav-btn ${ipaView === 'matrix' ? 'active' : ''}`}
                      onClick={() => setIpaView('matrix')}
                      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
                    >
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="12" y1="3" x2="12" y2="21" /><line x1="3" y1="12" x2="21" y2="12" /></svg>
                      <span>Kuadran</span>
                    </button>
                  </div>
                </div>

                <div className="ipa-ctrl-block">
                  <div className="ipa-ctrl-lbl">Standar Target</div>
                  <SlidingToggle
                    options={[
                      { value: 'jabar', label: 'Se-Jabar' },
                      { value: 'cluster', label: 'Klaster Sama' }
                    ]}
                    value={benchmarkMode}
                    onChange={val => {
                      setBenchmarkMode(val);
                      setCheckedKeys(new Set());
                    }}
                  />
                  <div style={{ fontSize: '0.72rem', color: '#181918', background: 'rgba(255,255,255,0.84)', padding: '6px 10px', borderRadius: 10, marginTop: 6, lineHeight: 1.38, textShadow: 'none', fontWeight: 500 }}>
                    {benchmarkMode === 'cluster'
                      ? `Mengejar rata-rata klaster ${activeReg.cluster_short} (target & proyeksi lebih realistis).`
                      : 'Mengejar rata-rata seluruh Jawa Barat (target & proyeksi lebih ambisius).'}
                  </div>
                </div>
              </div>

              <div>
                {ipaView === 'matrix' ? (() => {
                  const activeQuad = lockedQuad || hoverQuad;
                  const isQMatch = q => !activeQuad || (activeQuad === 'Q34' ? (q === 'Q3' || q === 'Q4') : q === activeQuad);
                  const q2List = data.variables.filter(v => getQuad(activeReg, v.key) === 'Q2');
                  const q34Count = data.variables.filter(v => ['Q3', 'Q4'].includes(getQuad(activeReg, v.key))).length;
                  const quadItems = [
                    { id: 'Q1', dot: Q_FILL.Q1, title: `Prioritas Utama (${q1Items.length})`, desc: 'Perlu ditingkatkan segera karena dampaknya ke kenaikan wisatawan besar.' },
                    { id: 'Q2', dot: Q_FILL.Q2, title: `Pertahankan (${q2List.length})`, desc: 'Sudah unggul & berdampak besar ke wisatawan.' },
                    { id: 'Q34', dot: Q_FILL.Q3, title: `Prioritas Rendah & Cukup (${q34Count})`, desc: 'Dampak ke jumlah wisatawan lebih kecil.' }
                  ];
                  return (
                  <div style={{ display: 'grid', gridTemplateColumns: '1.25fr 0.9fr', gap: 12, alignItems: 'stretch' }}>
                    <div className="svg-wrap" style={{ padding: '10px 8px' }} onMouseLeave={() => setIpaTip(null)}>
                      <svg id="ipaChart" viewBox="0 0 520 350" style={{ width: '100%', maxHeight: 240, display: 'block' }}>
                        <rect
                          x={pad.l} y={pad.t} width={x0 - pad.l} height={yCut - pad.t}
                          fill={activeQuad === 'Q1' ? 'rgba(44, 50, 45, 0.22)' : 'rgba(44, 50, 45, 0.08)'}
                          stroke={activeQuad === 'Q1' ? '#181918' : 'none'} strokeWidth="1.8"
                          opacity={isQMatch('Q1') ? 1 : 0.35}
                          style={{ transition: 'all 180ms ease' }}
                        />
                        <rect
                          x={x0} y={pad.t} width={pad.l + plotW - x0} height={yCut - pad.t}
                          fill={activeQuad === 'Q2' ? 'rgba(123, 145, 126, 0.38)' : 'rgba(123, 145, 126, 0.20)'}
                          stroke={activeQuad === 'Q2' ? '#181918' : 'none'} strokeWidth="1.8"
                          opacity={isQMatch('Q2') ? 1 : 0.35}
                          style={{ transition: 'all 180ms ease' }}
                        />
                        <rect
                          x={pad.l} y={yCut} width={x0 - pad.l} height={pad.t + plotH - yCut}
                          fill={activeQuad === 'Q34' ? 'rgba(24, 25, 24, 0.10)' : 'rgba(24, 25, 24, 0.02)'}
                          stroke={activeQuad === 'Q34' ? '#181918' : 'none'} strokeWidth="1.5"
                          opacity={isQMatch('Q3') ? 1 : 0.35}
                          style={{ transition: 'all 180ms ease' }}
                        />
                        <rect
                          x={x0} y={yCut} width={pad.l + plotW - x0} height={pad.t + plotH - yCut}
                          fill={activeQuad === 'Q34' ? 'rgba(175, 193, 170, 0.34)' : 'rgba(175, 193, 170, 0.18)'}
                          stroke={activeQuad === 'Q34' ? '#181918' : 'none'} strokeWidth="1.5"
                          opacity={isQMatch('Q4') ? 1 : 0.35}
                          style={{ transition: 'all 180ms ease' }}
                        />
                        <text x={pad.l + 8} y={pad.t + 18} fontSize="12.5" fontWeight="700" fill="#181918" opacity={isQMatch('Q1') ? 1 : 0.35}>Prioritas Utama</text>
                        <text x={pad.l + plotW - 8} y={pad.t + 18} textAnchor="end" fontSize="12.5" fontWeight="700" fill="#181918" opacity={isQMatch('Q2') ? 1 : 0.35}>Pertahankan</text>
                        <text x={pad.l + 8} y={pad.t + plotH - 8} fontSize="12" fontWeight="600" fill="#4B524C" opacity={isQMatch('Q3') ? 1 : 0.35}>Prioritas Rendah</text>
                        <text x={pad.l + plotW - 8} y={pad.t + plotH - 8} textAnchor="end" fontSize="12" fontWeight="600" fill="#4B524C" opacity={isQMatch('Q4') ? 1 : 0.35}>Sudah Cukup</text>
                        <line x1={x0} y1={pad.t} x2={x0} y2={pad.t + plotH} stroke="rgba(24,25,24,0.22)" strokeDasharray="4 4" strokeWidth="1.3" />
                        <line x1={pad.l} y1={yCut} x2={pad.l + plotW} y2={yCut} stroke="rgba(24,25,24,0.22)" strokeDasharray="4 4" strokeWidth="1.3" />
                        <text x={pad.l} y={342} textAnchor="start" fontSize="11.5" fontWeight="600" fill="#4B524C">
                          &larr; Tertinggal
                        </text>
                        <text x={pad.l + plotW / 2} y={342} textAnchor="middle" fontSize="13" fontWeight="700" fill="#181918">
                          Kesiapan Fasilitas ({benchmarkMode === 'cluster' ? 'vs Klaster' : 'vs Jabar'})
                        </text>
                        <text x={pad.l + plotW} y={342} textAnchor="end" fontSize="11.5" fontWeight="600" fill="#4B524C">
                          Unggul &rarr;
                        </text>
                        <text x={15} y={pad.t + plotH / 2} textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#181918" transform={`rotate(-90 15 ${pad.t + plotH / 2})`}>
                          Dampak ke Jumlah Wisatawan
                        </text>
                        <g key={`${selectedRegion}-${benchmarkMode}`}>
                          {data.variables.map((v, idx) => {
                            const q = getQuad(activeReg, v.key);
                            const isFilt = mapMode === 'focus' && selectedVar === v.key;
                            const match = isQMatch(q);
                            return (
                              <circle
                                key={v.key}
                                className="chart-dot"
                                cx={sx(getPerf(activeReg, v.key))}
                                cy={sy(v.imp_beta)}
                                r={isFilt ? 8.5 : (activeQuad && match ? 7.8 : 6.5)}
                                fill={Q_FILL[q]}
                                stroke={isFilt ? '#1C1C1C' : '#FFFFFF'}
                                strokeWidth={isFilt ? 2.5 : 1.6}
                                opacity={match ? 1 : 0.2}
                                style={{ cursor: 'pointer', animationDelay: `${idx * 18}ms`, transition: 'r 160ms ease, opacity 160ms ease' }}
                                onMouseEnter={() => setIpaTip({ v, m: activeReg.metrics[v.key], q })}
                                onClick={() => { setMapMode('focus'); setSelectedVar(v.key); }}
                              />
                            );
                          })}
                        </g>
                      </svg>
                      {ipaTip && (
                        <div className="tooltip" style={{ left: 10, top: 10 }}>
                          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <InfraIcon nameOrKey={ipaTip.v.key} size={14} color="#FFFFFF" />
                            <span>{ipaTip.v.label} ({({ Q1: 'Prioritas Utama', Q2: 'Pertahankan', Q3: 'Prioritas Rendah', Q4: 'Sudah Cukup' })[ipaTip.q] || ipaTip.q})</span>
                          </strong><br />
                          {benchmarkMode === 'cluster' ? (
                            <>Saat ini: <strong>{fmtInt(ipaTip.m.val)}</strong> | Rata-rata klaster: {fmtDec(ipaTip.m.c_mean, 1)}<br />Selisih vs klaster: <strong>{ipaTip.m.gap_c_pct >= 0 ? '+' : ''}{fmtDec(ipaTip.m.gap_c_pct, 1)}%</strong></>
                          ) : (
                            <>Saat ini: <strong>{fmtInt(ipaTip.m.val)}</strong> | Rata-rata Jabar: {fmtDec(ipaTip.v.jabar_mean, 1)}</>
                          )}
                        </div>
                      )}
                      {lockedQuad && (
                        <button
                          type="button"
                          aria-label="Keluar dari filter kuadran"
                          onClick={() => setLockedQuad(null)}
                          style={{
                            position: 'absolute',
                            top: 10,
                            right: 10,
                            border: '1px solid rgba(24,25,24,0.16)',
                            background: 'rgba(255,255,255,0.94)',
                            color: '#181918',
                            borderRadius: 999,
                            padding: '4px 10px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                            boxShadow: '0 4px 12px rgba(24,25,24,0.08)'
                          }}
                        >
                          <span>{({ Q1: 'Prioritas Utama', Q2: 'Pertahankan', Q34: 'Prioritas Rendah & Cukup' })[lockedQuad]}</span>
                          <span aria-hidden="true" style={{ fontSize: '0.9rem', lineHeight: 1 }}>&times;</span>
                        </button>
                      )}
                    </div>

                    <div style={{ background: 'rgba(255,255,255,0.82)', borderRadius: 16, padding: '10px 12px', color: 'var(--ink-charcoal)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, marginBottom: 6, paddingLeft: 6 }}>
                        Infrastruktur Mana yang Paling Mendorong Wisatawan?
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        {quadItems.map(item => {
                          const isActive = activeQuad === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setHoverQuad(item.id)}
                              onMouseLeave={() => setHoverQuad(null)}
                              onClick={() => setLockedQuad(prev => (prev === item.id ? null : item.id))}
                              style={{
                                border: isActive ? '1px solid rgba(24,25,24,0.22)' : '1px solid transparent',
                                background: isActive ? '#FFFFFF' : 'transparent',
                                borderRadius: 11,
                                padding: '6px 8px',
                                textAlign: 'left',
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                                fontSize: '0.74rem',
                                lineHeight: 1.38,
                                color: 'var(--ink-charcoal)',
                                transform: isActive ? 'translateY(-2px)' : 'none',
                                boxShadow: isActive ? '0 6px 14px rgba(24,25,24,0.08)' : 'none',
                                transition: 'transform 160ms ease, background-color 160ms ease, box-shadow 160ms ease'
                              }}
                            >
                              <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 999, background: item.dot, marginRight: 6 }} />
                              <strong>{item.title}:</strong> {item.desc}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  );
                })() : (
                  <div className="priority-box">
                  {q1Items.length === 0 ? (
                    <div className="empty-q1">
                      Seluruh indikator berdampak tinggi di {activeReg.name} sudah berada di atas rata-rata {benchmarkMode === 'cluster' ? 'klaster wilayah yang sama' : 'Jawa Barat'}. Fokuskan anggaran pada peningkatan kualitas layanan &amp; lama tinggal.
                    </div>
                  ) : (
                    <>
                      {[
                        { lbl: 'Dampak Sangat Kuat terhadap Wisatawan', list: veryStrongQ1, dot: '#22C55E' },
                        { lbl: 'Dampak Kuat terhadap Wisatawan', list: strongQ1, dot: '#F59E0B' },
                        { lbl: 'Pendukung Kunjungan Wisatawan', list: supportQ1, dot: '#60A5FA' }
                      ].filter(g => g.list.length > 0).map(g => (
                        <React.Fragment key={g.lbl}>
                          <div className="prio-group-lbl">
                            <span style={{ width: 8, height: 8, borderRadius: 999, background: g.dot, flexShrink: 0 }} />
                            <span>{g.lbl} ({g.list.length})</span>
                          </div>
                          {g.list.map(item => {
                            const gain = calcPrioGain(item);
                            const gainRp = calcEconomicImpact(gain, data.wasted_summary).totalRp;
                            const isChk = checkedKeys.has(item.key);
                            const targetMean = benchmarkMode === 'cluster' ? item.c_mean : item.jabar_mean;
                            const gapUnits = Math.max(1, Math.ceil(targetMean - item.val));
                            const unit = getUnitLabel(item.key);
                            const strength = driverStrengthBadge(item.imp_beta);
                            return (
                              <label
                                key={item.key}
                                className={`prio-item ${isChk ? 'checked' : ''}`}
                                style={{ borderLeft: `4px solid ${strength.dot}` }}
                              >
                                <span className="custom-chk-wrap">
                                  <input
                                    type="checkbox"
                                    className="custom-chk-input"
                                    checked={isChk}
                                    onChange={() => toggleCheck(item.key)}
                                  />
                                  <span className="custom-chk-box" aria-hidden="true">
                                    {isChk && (
                                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                                        <polyline points="20 6 9 17 4 12" />
                                      </svg>
                                    )}
                                  </span>
                                </span>
                                <div style={{ flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                                  <div style={{ minWidth: 0 }}>
                                    <div className="prio-item-top" style={{ justifyContent: 'flex-start' }}>
                                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                        <InfraIcon nameOrKey={item.key} size={15} color={strength.color} />
                                        <span>{item.label}</span>
                                        <span style={{ fontSize: '10.5px', fontWeight: 700, padding: '2px 7px', borderRadius: 999, background: strength.bg, color: strength.color }}>
                                          {strength.text}
                                        </span>
                                      </span>
                                    </div>
                                    <div className="prio-item-sub">
                                      Naikkan <strong>+{fmtInt(gapUnits)} {unit}</strong> ({fmtInt(item.val)} &rarr; {fmtDec(targetMean, 0)})
                                    </div>
                                  </div>

                                  <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}>
                                    <span className="num" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.82rem', fontWeight: 700, color: 'var(--good)', whiteSpace: 'nowrap' }}>
                                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
                                      <span>+{fmtInt(gain)} wisatawan</span>
                                    </span>
                                    <span className="num" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.75rem', fontWeight: 600, color: 'var(--ink-charcoal)', whiteSpace: 'nowrap' }}>
                                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2" /><path d="M6 12h.01M18 12h.01" /></svg>
                                      <span>+{fmtRpShort(gainRp)}</span>
                                    </span>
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
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
    </section>
  );
}
