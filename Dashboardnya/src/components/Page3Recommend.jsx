import React, { useEffect, useMemo, useRef, useState } from 'react';
import SlidingToggle from './SlidingToggle.jsx';
import { calcEconomicImpact, calcRegionGap, fmtDec, fmtInt, fmtRpShort } from '../utils/analytics.js';

const Q_FILL = { Q1: '#2C322D', Q2: '#7B917E', Q3: '#CED2CB', Q4: '#AFC1AA' };
const C_FILL = { 0: '#9BB099', 1: '#6D8370', 2: '#BCC9B6', 3: '#181918' };
const CLUSTER_DESC = {
  0: 'Kawasan urban penyangga metropolitan dengan kepadatan fasilitas kesehatan, rumah makan, dan akses jalan tertinggi.',
  1: 'Destinasi wisata alam & rekreasi utama di Jawa Barat: unggul di jumlah objek wisata alam (ODTW), namun perlu penguatan akomodasi & sanitasi.',
  2: 'Daerah berkembang dengan kapasitas akomodasi hotel relatif moderat–rendah; beberapa daerah tetap ramai lewat wisata harian (day-trip).',
  3: 'Pusat pariwisata metropolitan & MICE (Kota Bandung): kapasitas Hotel Bintang dan amenitas kota paling dominan se-Jawa Barat.'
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
  if (z >= 0.6) return { text: 'Kuat', color: '#1C1C1C' };
  if (z >= -0.25) return { text: 'Sedang', color: 'rgba(28,28,28,0.65)' };
  return { text: 'Perlu Ditingkatkan', color: '#1C1C1C' };
}

export default function Page3Recommend({ data, mapPaths, selectedRegion, onSelectRegion, onGoPolicy, onOpenMethod }) {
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
  scopeRegions.forEach(r => qCounts[getQuad(r, selectedVar)]++);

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

  return (
    <section>
      <div className="action-banner">
        <div className="action-banner-left">
          <span className="action-step">03 | Simulasi Daerah</span>
          <div className="action-title-txt">
            Peta Kesiapan &amp; Simulasi Dampak Infrastruktur Daerah: setiap wilayah memiliki tipologi dan celah fasilitas berbeda&mdash;pembenahan tepat sasaran pada fasilitas prioritas (Q1) berpotensi mendorong lonjakan kunjungan serta dampak ekonomi daerah secara signifikan.
          </div>
        </div>
        <button type="button" className="btn-primary" onClick={() => onGoPolicy(activeReg.name)}>
          Playbook Aksi {activeReg.name} &rarr;
        </button>
      </div>

      <div className="main-grid">
        {/* Left: Map */}
        <aside className="card card-frameless-map">
          <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div>
              <div className="card-title">Peta Jawa Barat</div>
              <div className="card-sub">
                {mapMode === 'overview'
                  ? 'Warna menunjukkan kelompok tipologi wilayah'
                  : `Gelap (Q1) = perlu memprioritaskan ${varMap[selectedVar].label}`}
              </div>
            </div>
            <SlidingToggle
              options={[
                { value: 'overview', label: 'Tipologi' },
                { value: 'focus', label: 'Fokus Fasilitas' }
              ]}
              value={mapMode}
              onChange={val => {
                setMapMode(val);
                if (val === 'overview') setOnlyQ1(false);
              }}
            />
          </div>

          <div className="map-hint" style={{ fontSize: '12px' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span>Klik salah satu Kabupaten/Kota pada peta untuk melihat celah infrastruktur dan menjalankan simulasi dampak.</span>
          </div>

          {mapMode === 'focus' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10, padding: '10px 12px', background: 'var(--surface-2)', borderRadius: 10, border: '1px solid var(--border)' }}>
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
                <span className="q-pill q1">Prioritas: {qCounts.Q1}</span>
                <span className="q-pill q2">Pertahankan: {qCounts.Q2}</span>
                <span className="q-pill q3">Rendah: {qCounts.Q3}</span>
                <span className="q-pill q4">Cukup: {qCounts.Q4}</span>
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
                    fill = '#DCDFD9'; dimmed = true;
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
                  <><strong>{mapTip.name}</strong><br />{mapTip.r.cluster_short}<br />Pengunjung: <strong>{fmtInt(mapTip.r.y_total)}</strong></>
                ) : (
                  <><strong>{mapTip.name} ({mapTip.q})</strong><br />{varMap[selectedVar].label}: <strong>{fmtInt(mapTip.r.metrics[selectedVar].val)}</strong></>
                )}
              </div>
            )}
          </div>

          <div className="map-legend">
            {mapMode === 'overview' ? (
              <>
                <span className="legend-item"><span className="legend-swatch" style={{ background: C_FILL[1] }} />Wisata Alam</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: C_FILL[2] }} />Berkembang</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: C_FILL[0] }} />Urban/Penyangga</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: C_FILL[3] }} />Metropolitan</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: '#DCDFD9' }} />NA</span>
              </>
            ) : (
              <>
                <span className="legend-item"><span className="legend-swatch" style={{ background: Q_FILL.Q1 }} />Prioritas (Q1)</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: Q_FILL.Q2 }} />Pertahankan (Q2)</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: Q_FILL.Q3 }} />Rendah (Q3)</span>
                <span className="legend-item"><span className="legend-swatch" style={{ background: Q_FILL.Q4 }} />Cukup (Q4)</span>
              </>
            )}
          </div>

          <div className="na-note">
            <strong>6 Wilayah Abu-abu (Data NA 2025):</strong> Kab. Tasikmalaya, Kota Cimahi, Kota Banjar (Hotel Bintang NA) | Bekasi, Kota Bekasi, Kota Depok (Kriminalitas Polda Metro Jaya). Profil parsial Kab. Tasikmalaya (Wasted Rp 6,81 T) tersedia di Tab <strong>Aksi Pemerintah</strong>.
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
                style={{ background: C_FILL[activeReg.cluster], color: activeReg.cluster === 3 || activeReg.cluster === 1 ? '#FFFFFF' : '#181918' }}
                onClick={() => setClusterOpen(v => !v)}
              >
                <span>{activeReg.cluster_short}</span>
                <span>{clusterOpen ? '−' : '+'}</span>
              </button>
            </div>

            {clusterOpen && (
              <div className="cluster-drawer">
                <strong>{activeReg.cluster_name}</strong> ({clusterMembers.length} daerah): {CLUSTER_DESC[activeReg.cluster]}
              </div>
            )}

            <div className="kpi-grid" style={{ marginTop: clusterOpen ? 12 : 0 }}>
              <div className={`kpi-box ${totalGain > 0 ? 'hero-simulated' : 'hero-default'}`}>
                <div className="kpi-label">{totalGain > 0 ? 'Simulasi Pengunjung 2025' : 'Total Pengunjung 2025'}</div>
                <div className="kpi-val">{fmtInt(animatedTotal)}</div>
                <div className="kpi-sub">
                  {totalGain > 0
                    ? <>Awal: {fmtInt(activeReg.y_total)} | <strong>+{fmtInt(animatedGain)} (+{((totalGain / activeReg.y_total) * 100).toFixed(1).replace('.', ',')}%)</strong></>
                    : <>Wisnus: {fmtInt(activeReg.y_nusan)} | Wisman: {fmtInt(activeReg.y_manca)}</>}
                </div>
              </div>

              <div className="kpi-box">
                <div className="kpi-label">Hotel Bintang</div>
                <div className="kpi-val">{fmtInt(m['Jumlah Akomodasi yang Tersedia pada Hotel Bintang'].val)} unit</div>
                <div className="kpi-sub">{fmtInt(m['Jumlah Kamar yang Tersedia pada Hotel Bintang'].val)} kamar tersedia</div>
              </div>

              <div className="kpi-box">
                <div className="kpi-label">Potensi Objek Wisata</div>
                <div className="kpi-val">{fmtInt(m['Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)'].val)} ODTW</div>
                <div className="kpi-sub">Nonbintang: {fmtInt(m['Jumlah Akomodasi yang Tersedia pada Hotel Nonbintang'].val)} unit</div>
              </div>

              <div className="kpi-box">
                <div className="kpi-label">Wasted Value 2025</div>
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

            {totalGain > 0 && (
              <div className="econ-sim-bar">
                <div>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--good)' }}>
                    Estimasi Dampak Ekonomi Tambahan (Asumsi BPS Rp {fmtInt(econImpact.spendPerVisit)}/kunjungan)
                  </div>
                  <div className="num" style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text)', marginTop: 2 }}>
                    +{fmtRpShort(econImpact.totalRp)}
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                  {econImpact.breakdown.map(b => (
                    <span key={b.komponen}>
                      <strong>{b.komponen.split('/')[0].trim()}:</strong> +{fmtRpShort(b.rp)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Plain-language 2025 Profile Strip */}
            <div className="profile-strip">
              <div className="profile-chip">
                <div className="profile-chip-lbl">Daya Tampung Hotel</div>
                <div className="profile-chip-val" style={{ color: hotelLvl.color }}>{hotelLvl.text}</div>
                <div className="profile-chip-sub">{fmtInt(m['Jumlah Kamar yang Tersedia pada Hotel Bintang'].val)} kamar bintang</div>
              </div>
              <div className="profile-chip">
                <div className="profile-chip-lbl">Akses Jalan (2025)</div>
                <div className="profile-chip-val" style={{ color: jalanLvl.color }}>{jalanLvl.text}</div>
                <div className="profile-chip-sub">{fmtInt(m['Panjang Jalan (km)'].val)} km total ruas</div>
              </div>
              <div className="profile-chip">
                <div className="profile-chip-lbl">Sentra Kuliner</div>
                <div className="profile-chip-val" style={{ color: rmLvl.color }}>{rmLvl.text}</div>
                <div className="profile-chip-sub">{fmtInt(m['Jumlah Rumah Makan dan Restoran'].val)} rumah makan</div>
              </div>
              <div className="profile-chip">
                <div className="profile-chip-lbl">Keamanan &amp; Sampah</div>
                <div className="profile-chip-val" style={{ color: '#1C1C1C' }}>
                  {fmtDec(sampahPct, 1)}% terolah
                </div>
                <div className="profile-chip-sub">Crime rate {fmtInt(m['Risiko Kriminalitas (Crime Rate)'].val)}/100 rb</div>
              </div>
            </div>
          </section>

          {/* Block 3: IPA Matrix & Simulator */}
          <section className="card">
            <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div className="card-title">Prioritas Pembenahan (IPA) &amp; Simulasi Dampak</div>
                <div className="card-sub">Centang fasilitas prioritas di sebelah kanan untuk menghitung proyeksi tambahan wisatawan &amp; rupiah</div>
              </div>
              <SlidingToggle
                options={[
                  { value: 'jabar', label: 'vs Rata-rata Jabar' },
                  { value: 'cluster', label: 'vs Sesama Tipologi' }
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
                <svg id="ipaChart" viewBox="0 0 520 360" style={{ width: '100%', maxHeight: 245, display: 'block' }}>
                  <rect x={pad.l} y={pad.t} width={x0 - pad.l} height={yCut - pad.t} fill="rgba(44, 50, 45, 0.08)" />
                  <rect x={x0} y={pad.t} width={pad.l + plotW - x0} height={yCut - pad.t} fill="rgba(123, 145, 126, 0.20)" />
                  <rect x={pad.l} y={yCut} width={x0 - pad.l} height={pad.t + plotH - yCut} fill="rgba(24, 25, 24, 0.02)" />
                  <rect x={x0} y={yCut} width={pad.l + plotW - x0} height={pad.t + plotH - yCut} fill="rgba(175, 193, 170, 0.18)" />
                  <text x={pad.l + 8} y={pad.t + 16} fontSize="10.5" fontWeight="600" fill="#181918">Prioritas Utama (Q1)</text>
                  <text x={pad.l + plotW - 8} y={pad.t + 16} textAnchor="end" fontSize="10.5" fontWeight="600" fill="#181918">Pertahankan (Q2)</text>
                  <text x={pad.l + 8} y={pad.t + plotH - 8} fontSize="10.5" fontWeight="400" fill="#5A5F5B">Prioritas Rendah (Q3)</text>
                  <text x={pad.l + plotW - 8} y={pad.t + plotH - 8} textAnchor="end" fontSize="10.5" fontWeight="400" fill="#5A5F5B">Sudah Cukup (Q4)</text>
                  <line x1={x0} y1={pad.t} x2={x0} y2={pad.t + plotH} stroke="rgba(24,25,24,0.16)" strokeDasharray="4 4" strokeWidth="1.2" />
                  <line x1={pad.l} y1={yCut} x2={pad.l + plotW} y2={yCut} stroke="rgba(24,25,24,0.16)" strokeDasharray="4 4" strokeWidth="1.2" />
                  <text x={pad.l + plotW / 2} y={352} textAnchor="middle" fontSize="11" fontWeight="400" fill="rgba(28,28,28,0.6)">
                    {benchmarkMode === 'cluster' ? 'Selisih Fasilitas vs Sesama Tipologi (0% = Setara)' : 'Posisi Fasilitas vs Rata-rata Jabar (0 = Setara)'}
                  </text>
                  <text x={14} y={pad.t + plotH / 2} textAnchor="middle" fontSize="11" fontWeight="400" fill="rgba(28,28,28,0.6)" transform={`rotate(-90 14 ${pad.t + plotH / 2})`}>
                    Dampak terhadap Kunjungan
                  </text>
                  <g key={`${selectedRegion}-${benchmarkMode}`}>
                    {data.variables.map((v, idx) => {
                      const q = getQuad(activeReg, v.key);
                      const isFilt = mapMode === 'focus' && selectedVar === v.key;
                      return (
                        <circle
                          key={v.key}
                          className="chart-dot"
                          cx={sx(getPerf(activeReg, v.key))}
                          cy={sy(v.imp_beta)}
                          r={isFilt ? 8 : 5.8}
                          fill={Q_FILL[q]}
                          stroke={isFilt ? '#1C1C1C' : '#FFFFFF'}
                          strokeWidth={isFilt ? 2.5 : 1.5}
                          style={{ cursor: 'pointer', animationDelay: `${idx * 18}ms` }}
                          onMouseEnter={() => setIpaTip({ v, m: activeReg.metrics[v.key], q })}
                          onClick={() => { setMapMode('focus'); setSelectedVar(v.key); }}
                        />
                      );
                    })}
                  </g>
                </svg>
                {ipaTip && (
                  <div className="tooltip" style={{ left: 10, top: 10 }}>
                    <strong>{ipaTip.v.label} ({ipaTip.q})</strong><br />
                    {benchmarkMode === 'cluster' ? (
                      <>Nilai: <strong>{fmtInt(ipaTip.m.val)}</strong> (Cluster: {fmtDec(ipaTip.m.c_mean, 1)})<br />Selisih: <strong>{ipaTip.m.gap_c_pct >= 0 ? '+' : ''}{fmtDec(ipaTip.m.gap_c_pct, 1)}%</strong></>
                    ) : (
                      <>Nilai: <strong>{fmtInt(ipaTip.m.val)}</strong> (Rata-rata Jabar: {fmtDec(ipaTip.v.jabar_mean, 1)})</>
                    )}
                  </div>
                )}
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div className="card-title" style={{ fontSize: '0.88rem' }}>Centang Fasilitas Prioritas (Q1) untuk Simulasi</div>
                  <span className="info-wrap" onMouseEnter={() => setSimInfoOpen(true)} onMouseLeave={() => setSimInfoOpen(false)}>
                    <button type="button" className="info-btn" onClick={() => setSimInfoOpen(v => !v)} aria-label="Penjelasan Simulasi">i</button>
                    {simInfoOpen && (
                      <div className="info-pop">
                        <strong>Cara Hitung Simulasi:</strong><br />
                        Estimasi indikatif jika indikator Q1 dinaikkan menyamai rata-rata <strong>{benchmarkMode === 'cluster' ? 'tipologi' : 'Jabar'}</strong> berdasarkan model 2025, lalu dikonversi ke nilai rupiah (Rp {fmtInt(data.wasted_summary?.spend_per_visit_rp || 1456330)}/kunjungan).
                        <br />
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
                      Seluruh indikator berdampak tinggi di {activeReg.name} sudah berada di atas rata-rata {benchmarkMode === 'cluster' ? 'daerah setipologi' : 'Jawa Barat'}. Fokuskan anggaran pada peningkatan kualitas layanan &amp; lama tinggal.
                    </div>
                  ) : (
                    <>
                      {[
                        { lbl: 'Penggerak Utama', list: primaryQ1 },
                        { lbl: 'Pendukung Layanan', list: supportQ1 }
                      ].filter(g => g.list.length > 0).map(g => (
                        <React.Fragment key={g.lbl}>
                          <div className="prio-group-lbl">{g.lbl}</div>
                          {g.list.map(item => {
                            const gain = calcPrioGain(item);
                            const gainRp = calcEconomicImpact(gain, data.wasted_summary).totalRp;
                            const isChk = checkedKeys.has(item.key);
                            const targetMean = benchmarkMode === 'cluster' ? item.c_mean : item.jabar_mean;
                            const gapUnits = Math.max(1, Math.ceil(targetMean - item.val));
                            const unit = getUnitLabel(item.key);
                            return (
                              <label key={item.key} className={`prio-item ${isChk ? 'checked' : ''}`}>
                                <input
                                  type="checkbox"
                                  checked={isChk}
                                  onChange={() => toggleCheck(item.key)}
                                  style={{ marginTop: 3, accentColor: '#1C1C1C', width: 15, height: 15, cursor: 'pointer', flexShrink: 0 }}
                                />
                                <div style={{ flex: 1 }}>
                                  <div className="prio-item-top">
                                    <span>{item.label}</span>
                                    <span className="num" style={{ color: 'var(--good)', whiteSpace: 'nowrap' }}>+{fmtInt(gain)} org</span>
                                  </div>
                                  <div className="prio-item-sub">
                                    {fmtInt(item.val)} &rarr; {fmtDec(targetMean, 0)} {unit} (+{fmtInt(gapUnits)}) | Est. <strong>+{fmtRpShort(gainRp)}</strong>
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
    </section>
  );
}
