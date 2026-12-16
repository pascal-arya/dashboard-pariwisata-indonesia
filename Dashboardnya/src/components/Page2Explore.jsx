import React, { useEffect, useMemo, useState } from 'react';
import CustomSelect from './CustomSelect.jsx';
import { getInfraCategory, renderInfraSvgPaths } from './InfraIcon.jsx';
import { calcInfraComparison, calcMedian, fmtDec, fmtInt, fmtRpShort } from '../utils/analytics.js';

const ODTW_KEY = 'Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)';
const HOTEL_KEY = 'Jumlah Kamar yang Tersedia pada Hotel Bintang';
const NONSTAR_KEY = 'Jumlah Kamar yang Tersedia pada Hotel Nonbintang';
const KLINIK_KEY = 'Jumlah Klinik Pratama';
const JALAN_KEY = 'Panjang Jalan (km)';
const RM_KEY = 'Jumlah Rumah Makan dan Restoran';
const CRIME_KEY = 'Risiko Kriminalitas (Crime Rate)';

const P2_INFRA_ITEMS = [
  { key: 'Jumlah Akomodasi yang Tersedia pada Hotel Bintang', name: 'Hotel Bintang' },
  { key: KLINIK_KEY, name: 'Klinik Pratama' },
  { key: 'Jumlah Akomodasi yang Tersedia pada Hotel Nonbintang', name: 'Akom. Nonbintang' },
  { key: RM_KEY, name: 'Rumah Makan' },
  { key: JALAN_KEY, name: 'Panjang Jalan' },
  { key: CRIME_KEY, name: 'Crime Rate' },
  { key: 'Jumlah Rumah Sakit Umum', name: 'RS Umum' },
  { key: ODTW_KEY, name: 'Potensi ODTW' }
];

const RADAR_AXES = [
  { key: HOTEL_KEY, short: 'Hotel Bintang' },
  { key: KLINIK_KEY, short: 'Klinik Pratama' },
  { key: NONSTAR_KEY, short: 'Hotel Nonbintang' },
  { key: RM_KEY, short: 'Rumah Makan' },
  { key: JALAN_KEY, short: 'Panjang Jalan' },
  { key: ODTW_KEY, short: 'Potensi ODTW' }
];

const BAR_METRICS = [
  { id: 'y_total', label: 'Total Kunjungan 2025', fmt: v => `${fmtDec(v / 1e6, 2)} jt`, axisFmt: v => `${(v / 1e6).toFixed(1)}jt` },
  { id: 'odtw', label: 'Potensi ODTW (objek)', fmt: v => `${fmtInt(v)} objek`, axisFmt: v => fmtInt(v) },
  { id: 'hotel_kamar', label: 'Kamar Hotel Bintang', fmt: v => `${fmtInt(v)} kamar`, axisFmt: v => fmtInt(v) },
  { id: 'rm', label: 'Rumah Makan & Restoran', fmt: v => `${fmtInt(v)} unit`, axisFmt: v => fmtInt(v) },
  { id: 'jalan', label: 'Panjang Jalan (km)', fmt: v => `${fmtInt(v)} km`, axisFmt: v => fmtInt(v) },
  { id: 'klinik', label: 'Klinik Pratama', fmt: v => `${fmtInt(v)} unit`, axisFmt: v => fmtInt(v) },
  { id: 'wasted_rp', label: 'Potensi Ekonomi (Rp)', fmt: v => fmtRpShort(v), axisFmt: v => `${(v / 1e12).toFixed(1)}T` },
  { id: 'sampah_pct', label: 'Sampah Terolah (%)', fmt: v => `${fmtDec(v, 1)}%`, axisFmt: v => `${Math.round(v)}%` }
];

const C_FILL = { 0: '#9BB099', 1: '#6D8370', 2: '#BCC9B6', 3: '#181918' };
const CAT_COLORS = ['#2C322D', '#7B917E', '#AFC1AA', '#CED2CB'];

function getParadoxInfo(r, medOdtw, medY) {
  const hiO = r.metrics[ODTW_KEY].val >= medOdtw;
  const hiY = r.y_total >= medY;
  if (hiO && !hiY) return { code: 'hl', label: 'Banyak ODTW, Sepi Wisatawan', color: '#2C322D' };
  if (!hiO && hiY) return { code: 'lh', label: 'Sedikit ODTW, Ramai Wisatawan', color: '#AFC1AA' };
  if (hiO && hiY) return { code: 'hh', label: 'Banyak ODTW & Ramai Wisatawan', color: '#7B917E' };
  return { code: 'll', label: 'Keduanya Rendah', color: '#CED2CB' };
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

export default function Page2Explore({ data, mapPaths, exploreFocus, onClearExploreFocus, onGoRecommend, onGoPolicy }) {
  const ms = data.model_summary;
  const paradoxMedOdtw = ms?.med_odtw ?? 31;
  const paradoxMedY = ms?.med_y ?? 1894233;

  const infraComp = useMemo(() => calcInfraComparison(data.regions, P2_INFRA_ITEMS), [data]);
  const [metricKey, setMetricKey] = useState('paradox');
  const [viewMode, setViewMode] = useState('spatial');
  const [radarRegion, setRadarRegion] = useState('Pangandaran');
  const [radarCompare, setRadarCompare] = useState('jabar_avg');
  const [barVar, setBarVar] = useState('y_total');
  const [scatterXKey, setScatterXKey] = useState(ODTW_KEY);
  const [catMode, setCatMode] = useState('klaster_wasted');
  const [highlightReg, setHighlightReg] = useState(null);
  const [paradoxFilt, setParadoxFilt] = useState('ALL');
  const [focusCard, setFocusCard] = useState(null);

  useEffect(() => {
    if (!exploreFocus?.target) return;
    if (exploreFocus.target === 'wasted') {
      setViewMode('spatial');
      setMetricKey('paradox');
      setParadoxFilt('hl');
      setFocusCard('map');
    } else if (exploreFocus.target === 'hotel') {
      setViewMode('correlation');
      setParadoxFilt('ALL');
      setFocusCard('infra');
    } else if (exploreFocus.target === 'health') {
      setViewMode('correlation');
      setScatterXKey(KLINIK_KEY);
      setParadoxFilt('ALL');
      setFocusCard('scatter');
    }
    if (onClearExploreFocus) onClearExploreFocus();
  }, [exploreFocus]);

  const focusBoxStyle = key => (
    focusCard === key
      ? {
          position: 'relative',
          outline: '3px solid #181918',
          outlineOffset: 3,
          boxShadow: '0 0 0 8px rgba(255, 255, 255, 0.72), 0 14px 30px rgba(24, 25, 24, 0.22)',
          transition: 'box-shadow 200ms ease, outline 200ms ease'
        }
      : undefined
  );

  const renderFocusDismiss = key => (
    focusCard === key ? (
      <button
        type="button"
        aria-label="Tutup sorotan bukti"
        onClick={e => {
          e.stopPropagation();
          setFocusCard(null);
        }}
        style={{
          position: 'absolute',
          top: -12,
          right: 14,
          zIndex: 6,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          background: '#181918',
          color: '#FFFFFF',
          border: '2px solid #FFFFFF',
          borderRadius: 999,
          padding: '3px 10px',
          fontSize: '0.7rem',
          fontWeight: 700,
          cursor: 'pointer',
          fontFamily: 'inherit',
          boxShadow: '0 4px 12px rgba(24,25,24,0.22)'
        }}
      >
        <span>Sorotan Bukti</span>
        <span aria-hidden="true" style={{ fontSize: '0.9rem', lineHeight: 1 }}>&times;</span>
      </button>
    ) : null
  );

  const [mapTip, setMapTip] = useState(null);
  const [radarTip, setRadarTip] = useState(null);
  const [barTip, setBarTip] = useState(null);
  const [scatTip, setScatTip] = useState(null);
  const [infraTip, setInfraTip] = useState(null);
  const [catTip, setCatTip] = useState(null);

  const varMap = useMemo(() => Object.fromEntries(data.variables.map(v => [v.key, v])), [data]);
  const regMap = useMemo(() => Object.fromEntries(data.regions.map(r => [r.name, r])), [data]);
  const naMap = useMemo(() => Object.fromEntries((data.na_profiles || []).map(n => [n.name, n])), [data.na_profiles]);

  const all27 = useMemo(() => {
    return (data.wasted_all_regions || []).map(w => {
      const r = regMap[w.name];
      const na = naMap[w.name];
      return {
        name: w.name,
        tipe: w.tipe,
        klaster: w.klaster_ketimpangan,
        modeled: Boolean(r),
        y_total: w.total_kunjungan,
        odtw: w.jumlah_odtw,
        wasted_rp: w.wasted_value_rp,
        rm: r ? r.metrics[RM_KEY]?.val : (na?.rumah_makan ?? null),
        jalan: r ? r.metrics[JALAN_KEY]?.val : (na?.jalan_total_km ?? null),
        sampah_pct: r ? r.extra?.sampah_terolah_pct : (na?.sampah_terolah_pct ?? null),
        hotel_kamar: r ? r.metrics[HOTEL_KEY]?.val : null,
        klinik: r ? r.metrics[KLINIK_KEY]?.val : null
      };
    });
  }, [data.wasted_all_regions, regMap, naMap]);

  const filteredRegs = useMemo(() => data.regions.filter(r =>
    paradoxFilt === 'ALL' || getParadoxInfo(r, paradoxMedOdtw, paradoxMedY).code === paradoxFilt
  ), [data, paradoxFilt, paradoxMedOdtw, paradoxMedY]);

  const filteredSet = useMemo(() => new Set(filteredRegs.map(r => r.name)), [filteredRegs]);
  const activeMetKey = metricKey === 'paradox' ? 'y_total' : metricKey;
  const maxVal = useMemo(() => Math.max(...data.regions.map(r => getVal(r, activeMetKey)), 1), [data, activeMetKey]);

  const toggleHl = (name) => {
    setHighlightReg(prev => {
      const next = prev === name ? null : name;
      if (next && regMap[next]) setRadarRegion(next);
      return next;
    });
  };

  // --- CHART 2: Radar Plot (6 Main Drivers, percentile-normalized 0-100) ---
  const radarData = useMemo(() => {
    const n = data.regions.length || 1;
    const activeRegObj = regMap[radarRegion] || data.regions[0];
    const cmpRegObj = radarCompare !== 'jabar_avg' ? regMap[radarCompare] : null;

    const getPct = (val, key) => {
      const sorted = data.regions.map(r => r.metrics[key]?.val ?? 0).sort((a, b) => a - b);
      const countLe = sorted.filter(v => v <= val).length;
      return Math.round((countLe / n) * 100);
    };

    const axes = RADAR_AXES.map((ax, idx) => {
      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / RADAR_AXES.length;
      const valA = activeRegObj.metrics[ax.key]?.val ?? 0;
      const scoreA = getPct(valA, ax.key);

      const jMean = varMap[ax.key]?.jabar_mean ?? 0;
      const valB = cmpRegObj ? (cmpRegObj.metrics[ax.key]?.val ?? 0) : jMean;
      const scoreB = getPct(valB, ax.key);

      return {
        ...ax,
        angle,
        valA,
        scoreA,
        valB,
        scoreB,
        corrY: varMap[ax.key]?.corr_y ?? 0
      };
    });

    return {
      activeName: activeRegObj.name,
      cmpName: cmpRegObj ? cmpRegObj.name : 'Rata-rata Jabar',
      axes
    };
  }, [data.regions, regMap, varMap, radarRegion, radarCompare]);

  const rCx = 230, rCy = 160, rMax = 104;
  const radarPt = (score, angle) => ({
    x: rCx + (score / 100) * rMax * Math.cos(angle),
    y: rCy + (score / 100) * rMax * Math.sin(angle)
  });
  const polyStr = (pts) => pts.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const ptsA = radarData.axes.map(ax => radarPt(ax.scoreA, ax.angle));
  const ptsB = radarData.axes.map(ax => radarPt(ax.scoreB, ax.angle));

  // --- CHART 3: Vertical Bar Chart (All Regions for Selected Metric) ---
  const barChart = useMemo(() => {
    const meta = BAR_METRICS.find(m => m.id === barVar) || BAR_METRICS[0];
    const valid = all27
      .filter(x => typeof x[meta.id] === 'number' && !Number.isNaN(x[meta.id]))
      .sort((a, b) => b[meta.id] - a[meta.id]);
    const vals = valid.map(x => x[meta.id]);
    const avg = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
    const med = calcMedian([...vals].sort((a, b) => a - b));
    const max = Math.max(...vals, 1) * 1.1;
    return { meta, items: valid, avg, med, max };
  }, [all27, barVar]);

  // --- CHART 4: Scatter calculations ---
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

  // --- CHART 6: Categorical Donut & 100% Stacked Comparison ---
  const catData = useMemo(() => {
    let groups = [];
    if (catMode === 'klaster_wasted') {
      const order = ['Potensi Tinggi - Kunjungan Rendah', 'Lainnya / Berkembang', 'Mapan / Unggulan'];
      const labels = {
        'Potensi Tinggi - Kunjungan Rendah': 'Potensi Tinggi, Kunjungan Rendah',
        'Lainnya / Berkembang': 'Lainnya / Berkembang',
        'Mapan / Unggulan': 'Mapan / Unggulan'
      };
      groups = order.map((k, idx) => {
        const mem = all27.filter(x => x.klaster === k);
        return {
          label: labels[k],
          color: CAT_COLORS[idx],
          count: mem.length,
          visits: mem.reduce((s, x) => s + x.y_total, 0),
          wasted: mem.reduce((s, x) => s + x.wasted_rp, 0)
        };
      });
    } else if (catMode === 'tipe') {
      groups = ['Kabupaten', 'Kota'].map((t, idx) => {
        const mem = all27.filter(x => x.tipe === t);
        return {
          label: `Wilayah ${t}`,
          color: CAT_COLORS[idx],
          count: mem.length,
          visits: mem.reduce((s, x) => s + x.y_total, 0),
          wasted: mem.reduce((s, x) => s + x.wasted_rp, 0)
        };
      });
    } else {
      const order = [
        { code: 'hl', label: 'Banyak ODTW, Sepi' },
        { code: 'hh', label: 'Keduanya Tinggi' },
        { code: 'lh', label: 'Sedikit ODTW, Ramai' },
        { code: 'll', label: 'Keduanya Rendah' }
      ];
      groups = order.map((o, idx) => {
        const mem = data.regions.filter(r => getParadoxInfo(r, paradoxMedOdtw, paradoxMedY).code === o.code);
        return {
          label: o.label,
          color: CAT_COLORS[idx],
          count: mem.length,
          visits: mem.reduce((s, r) => s + r.y_total, 0),
          wasted: mem.reduce((s, r) => s + (r.wasted?.wasted_value_rp ?? 0), 0)
        };
      });
    }
    const totCount = groups.reduce((s, g) => s + g.count, 0) || 1;
    const totVisits = groups.reduce((s, g) => s + g.visits, 0) || 1;
    const totWasted = groups.reduce((s, g) => s + g.wasted, 0) || 1;
    return { groups, totCount, totVisits, totWasted };
  }, [catMode, all27, data.regions, paradoxMedOdtw, paradoxMedY]);

  const odtwCorr = varMap[ODTW_KEY]?.corr_y ?? 0.22;

  return (
    <section>
      <div className="action-banner">
        <div className="action-banner-left">
          <span className="action-step">02 | Bukti Data</span>
          <div className="action-title-txt">
            Potensi wisata saja belum cukup. Jumlah objek wisata berkorelasi lemah dengan kunjungan (r = +{odtwCorr.toFixed(2).replace('.', ',')}), sementara kesiapan hotel, layanan kesehatan, dan kuliner menunjukkan keterkaitan jauh lebih kuat dengan daya tarik destinasi.
          </div>
        </div>
      </div>

      {/* Segmented View Switcher + Saring Pola Daerah */}
      <div className="p2-subnav-wrap" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div className="p2-subnav" role="tablist" aria-label="Pilih fokus analisis eksplorasi">
          {[
            { id: 'spatial', label: '1. Spasial & Profil' },
            { id: 'ranking', label: '2. Peringkat 27 Daerah' },
            { id: 'correlation', label: '3. Uji Korelasi & Dampak' },
            { id: 'composition', label: '4. Komposisi Kategorik' }
          ].map(v => (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={viewMode === v.id}
              className={`p2-subnav-btn ${viewMode === v.id ? 'active' : ''}`}
              onClick={() => {
                setViewMode(v.id);
                setFocusCard(null);
              }}
            >
              {v.label}
            </button>
          ))}
        </div>

        {viewMode !== 'composition' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <label htmlFor="p2-paradox-select" style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Saring Pola Daerah:
            </label>
            <CustomSelect
              id="p2-paradox-select"
              value={paradoxFilt}
              onChange={setParadoxFilt}
              ariaLabel="Saring pola daerah"
              options={[
                { value: 'ALL', label: `Semua (${data.regions.length} Kab/Kota)` },
                { value: 'hl', label: 'Banyak ODTW, Sepi' },
                { value: 'lh', label: 'Sedikit ODTW, Ramai' },
                { value: 'hh', label: 'Keduanya Tinggi' },
                { value: 'll', label: 'Keduanya Rendah' }
              ]}
            />
          </div>
        )}
      </div>

      {/* BARIS 1: Peta Frameless + Radar Plot 6 Variabel Utama */}
      {viewMode === 'spatial' && (
      <div className="p2-grid-2 p2-spatial-grid" style={{ gridTemplateColumns: '1.22fr 0.78fr' }}>
        {/* 1. Peta Paradoks */}
        <div className="card" style={focusBoxStyle('map')}>
          {renderFocusDismiss('map')}
          <div className="card-header" style={{ flexWrap: 'wrap' }}>
            <div>
              <div className="card-title">Sebaran Spasial Jawa Barat</div>
              <div className="card-sub">
                {metricKey === 'paradox' ? 'Gelap (Charcoal) = Banyak objek wisata, namun kunjungan masih rendah' : 'Gradasi nilai indikator tahun 2025'}
              </div>
            </div>
            <CustomSelect
              id="p2-map-metric"
              value={metricKey}
              onChange={setMetricKey}
              ariaLabel="Metrik peta"
              columns={2}
              options={[
                { value: 'paradox', label: 'Paradoks ODTW vs Wisatawan' },
                { value: 'y_total', label: 'Total Pengunjung 2025' },
                { value: 'wasted_value_rp', label: 'Potensi Ekonomi (Rp)' },
                { value: ODTW_KEY, label: 'Jumlah ODTW' },
                { value: HOTEL_KEY, label: 'Kamar Hotel Bintang' },
                { value: KLINIK_KEY, label: 'Klinik Pratama' },
                { value: RM_KEY, label: 'Rumah Makan & Restoran' },
                { value: JALAN_KEY, label: 'Panjang Jalan (km)' },
                { value: CRIME_KEY, label: 'Risiko Kriminalitas' }
              ]}
            />
          </div>

          <div className="svg-wrap" style={{ background: '#FFFFFF', padding: '12px 14px' }}>
          <div className="p2-map-insight-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.3fr) minmax(185px, 0.72fr)', gap: 10, alignItems: 'center' }}>
            <div className="map-wrap" style={{ position: 'relative' }} onMouseLeave={() => setMapTip(null)}>
              <svg viewBox="0 0 800 560" style={{ width: '100%', maxHeight: 268, display: 'block' }}>
                {mapPaths.map(mp => {
                  const r = regMap[mp.name];
                  if (!r) return <path key={mp.name} className="map-region na-region" d={mp.d} onMouseEnter={() => setMapTip({ name: mp.name, info: data.na_reasons?.[mp.name] || 'Data NA' })} />;
                  let fill;
                  if (metricKey === 'paradox') {
                    fill = getParadoxInfo(r, paradoxMedOdtw, paradoxMedY).color;
                  } else {
                    const t = Math.pow(getVal(r, activeMetKey) / maxVal, 0.55);
                    fill = `rgb(${Math.round(216 - t * 122)},${Math.round(224 - t * 109)},${Math.round(212 - t * 113)})`;
                  }
                  const isSel = highlightReg === r.name;
                  const isDim = !filteredSet.has(r.name);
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
              {highlightReg && (
                <button
                  type="button"
                  aria-label={`Reset pilihan ${highlightReg}`}
                  onClick={() => setHighlightReg(null)}
                  style={{
                    position: 'absolute',
                    top: 6,
                    right: 6,
                    border: '1px solid rgba(24,25,24,0.16)',
                    background: 'rgba(255,255,255,0.94)',
                    color: '#181918',
                    borderRadius: 999,
                    padding: '3px 9px',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    boxShadow: '0 3px 10px rgba(24,25,24,0.1)'
                  }}
                >
                  <span>{highlightReg}</span>
                  <span aria-hidden="true" style={{ fontSize: '0.88rem', lineHeight: 1 }}>&times;</span>
                </button>
              )}
            </div>

            {/* Panel Insight di Kanan Peta */}
            {metricKey === 'paradox' ? (() => {
              const cats = [
                { code: 'hl', title: 'Banyak ODTW, Sepi', dot: '#2C322D' },
                { code: 'hh', title: 'Keduanya Tinggi', dot: '#7B917E' },
                { code: 'lh', title: 'Sedikit ODTW, Ramai', dot: '#AFC1AA' },
                { code: 'll', title: 'Keduanya Rendah', dot: '#CED2CB' }
              ].map(c => ({
                ...c,
                count: data.regions.filter(r => getParadoxInfo(r, paradoxMedOdtw, paradoxMedY).code === c.code).length
              }));
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    {cats.map(c => (
                      <div
                        key={c.code}
                        style={{
                          background: 'rgba(255,255,255,0.88)',
                          border: '1px solid rgba(24,25,24,0.08)',
                          borderRadius: 12,
                          padding: '7px 9px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.64rem', fontWeight: 700, color: 'var(--ink-muted)', lineHeight: 1.2 }}>
                          <span style={{ width: 7, height: 7, borderRadius: 999, background: c.dot, flexShrink: 0 }} />
                          <span>{c.title}</span>
                        </div>
                        <div className="num" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#181918', marginTop: 2 }}>
                          {c.count} <span style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--ink-muted)' }}>daerah</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div style={{ background: 'rgba(24,25,24,0.045)', borderRadius: 12, padding: '8px 10px', fontSize: '0.72rem', lineHeight: 1.4, color: 'var(--ink-charcoal)' }}>
                    <strong>Insight:</strong> Banyaknya objek wisata (ODTW) saja tidak memastikan tingginya wisatawan tanpa dukungan hotel, kuliner, akses jalan, dan keamanan.
                  </div>
                </div>
              );
            })() : (() => {
              const sorted = [...data.regions].sort((a, b) => getVal(b, activeMetKey) - getVal(a, activeMetKey));
              const vals = sorted.map(r => getVal(r, activeMetKey));
              const avgV = vals.reduce((s, v) => s + v, 0) / (vals.length || 1);
              const aboveN = vals.filter(v => v >= avgV).length;
              const topR = sorted[0];
              const botR = sorted[sorted.length - 1];
              const fmtMapVal = v => activeMetKey === 'wasted_value_rp'
                ? fmtRpShort(v)
                : activeMetKey === 'y_total'
                ? `${fmtDec(v / 1e6, 2)} jt`
                : fmtInt(Math.round(v));
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <div style={{ background: 'rgba(255,255,255,0.88)', border: '1px solid rgba(24,25,24,0.08)', borderRadius: 12, padding: '7px 9px' }}>
                      <div style={{ fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase', color: '#15803D' }}>Tertinggi</div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#181918', marginTop: 1 }}>{topR?.name}</div>
                      <div className="num" style={{ fontSize: '0.72rem', fontWeight: 700, color: '#15803D' }}>{topR ? fmtMapVal(getVal(topR, activeMetKey)) : '-'}</div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.88)', border: '1px solid rgba(24,25,24,0.08)', borderRadius: 12, padding: '7px 9px' }}>
                      <div style={{ fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase', color: '#B45309' }}>Terendah</div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#181918', marginTop: 1 }}>{botR?.name}</div>
                      <div className="num" style={{ fontSize: '0.72rem', fontWeight: 700, color: '#B45309' }}>{botR ? fmtMapVal(getVal(botR, activeMetKey)) : '-'}</div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.88)', border: '1px solid rgba(24,25,24,0.08)', borderRadius: 12, padding: '7px 9px' }}>
                      <div style={{ fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>Rata-rata Jabar</div>
                      <div className="num" style={{ fontSize: '0.88rem', fontWeight: 800, color: '#181918', marginTop: 2 }}>{fmtMapVal(avgV)}</div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.88)', border: '1px solid rgba(24,25,24,0.08)', borderRadius: 12, padding: '7px 9px' }}>
                      <div style={{ fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>Di Atas Rata-rata</div>
                      <div className="num" style={{ fontSize: '0.88rem', fontWeight: 800, color: '#181918', marginTop: 2 }}>{aboveN} dari {vals.length}</div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
          {metricKey === 'paradox' ? (
            <div className="map-legend">
              <span className="legend-item"><span className="legend-swatch" style={{ background: '#2C322D' }} />Banyak ODTW, Sepi</span>
              <span className="legend-item"><span className="legend-swatch" style={{ background: '#AFC1AA' }} />Sedikit ODTW, Ramai</span>
              <span className="legend-item"><span className="legend-swatch" style={{ background: '#7B917E' }} />Keduanya Tinggi</span>
              <span className="legend-item"><span className="legend-swatch" style={{ background: '#DCDFD9' }} />Data NA</span>
            </div>
          ) : (() => {
            const vals = data.regions.map(r => getVal(r, activeMetKey));
            const minV = Math.min(...vals);
            const midV = (minV + maxVal) / 2;
            const fmtMapVal = v => activeMetKey === 'wasted_value_rp'
              ? fmtRpShort(v)
              : activeMetKey === 'y_total'
              ? `${fmtDec(v / 1e6, 2)} jt`
              : fmtInt(Math.round(v));
            return (
              <div className="map-legend" style={{ alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span className="num" style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--ink-charcoal)' }}>{fmtMapVal(minV)}</span>
                  <div
                    aria-label={`Kisaran warna dari ${fmtMapVal(minV)} sampai ${fmtMapVal(maxVal)}`}
                    style={{
                      width: 140,
                      height: 10,
                      borderRadius: 999,
                      background: 'linear-gradient(90deg, rgb(216,224,212) 0%, rgb(155,170,155) 50%, rgb(94,115,99) 100%)',
                      border: '1px solid rgba(24,25,24,0.12)'
                    }}
                  />
                  <span className="num" style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--ink-charcoal)' }}>{fmtMapVal(maxVal)}</span>
                  <span className="num" style={{ fontSize: '0.67rem', color: 'var(--ink-muted)' }}>(tengah ~{fmtMapVal(midV)})</span>
                </div>
                <span className="legend-item"><span className="legend-swatch" style={{ background: '#DCDFD9' }} />Data NA</span>
              </div>
            );
          })()}
          </div>
        </div>

        {/* 2. Radar Plot 6 Variabel Utama Berpengaruh */}
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="card-title">Radar Profil 6 Variabel Utama</div>
              <div className="card-sub">
                Skor persentil (0&ndash;100) dari 21 Kab/Kota: <strong>{radarData.activeName}</strong> vs <strong>{radarData.cmpName}</strong>
              </div>
            </div>
            <div className="p2-radar-controls" style={{ flexShrink: 0, flexWrap: 'nowrap' }}>
              <CustomSelect
                id="p2-radar-region"
                value={radarRegion}
                onChange={setRadarRegion}
                ariaLabel="Pilih daerah radar"
                columns={3}
                groups={[
                  {
                    label: `Kabupaten (${data.regions.filter(r => !r.name.startsWith('Kota ')).length})`,
                    options: data.regions.filter(r => !r.name.startsWith('Kota ')).map(r => ({ value: r.name, label: r.name }))
                  },
                  {
                    label: `Kota (${data.regions.filter(r => r.name.startsWith('Kota ')).length})`,
                    options: data.regions.filter(r => r.name.startsWith('Kota ')).map(r => ({ value: r.name, label: r.name }))
                  }
                ]}
              />
              <CustomSelect
                id="p2-radar-compare"
                value={radarCompare}
                onChange={setRadarCompare}
                ariaLabel="Pembanding radar"
                columns={3}
                groups={[
                  {
                    label: 'Acuan Provinsi',
                    options: [{ value: 'jabar_avg', label: 'vs Rata-rata Jabar' }]
                  },
                  {
                    label: `Kabupaten (${data.regions.filter(r => !r.name.startsWith('Kota ')).length})`,
                    options: data.regions.filter(r => !r.name.startsWith('Kota ')).map(r => ({ value: r.name, label: `vs ${r.name}` }))
                  },
                  {
                    label: `Kota (${data.regions.filter(r => r.name.startsWith('Kota ')).length})`,
                    options: data.regions.filter(r => r.name.startsWith('Kota ')).map(r => ({ value: r.name, label: `vs ${r.name}` }))
                  }
                ]}
              />
            </div>
          </div>

          <div className="svg-wrap" onMouseLeave={() => setRadarTip(null)}>
            <svg viewBox="0 0 460 320" style={{ width: '100%', maxHeight: 225, display: 'block' }}>
              {/* Concentric hexagonal rings */}
              {[25, 50, 75, 100].map(lvl => {
                const ringPts = radarData.axes.map(ax => radarPt(lvl, ax.angle));
                return (
                  <polygon
                    key={lvl}
                    points={polyStr(ringPts)}
                    fill="none"
                    stroke="rgba(24, 25, 24, 0.12)"
                    strokeWidth={lvl === 50 ? '1.2' : '0.9'}
                    strokeDasharray={lvl === 50 ? '3 3' : undefined}
                  />
                );
              })}

              {/* Axis spokes & labels */}
              {radarData.axes.map(ax => {
                const outer = radarPt(100, ax.angle);
                const lblPt = radarPt(122, ax.angle);
                const anchor = Math.abs(Math.cos(ax.angle)) < 0.2 ? 'middle' : (Math.cos(ax.angle) > 0 ? 'start' : 'end');
                return (
                  <g key={ax.key}>
                    <line x1={rCx} y1={rCy} x2={outer.x} y2={outer.y} stroke="rgba(24, 25, 24, 0.12)" strokeWidth="1" />
                    <text
                      x={lblPt.x}
                      y={lblPt.y + 3}
                      textAnchor={anchor}
                      fontSize="11"
                      fontWeight="600"
                      fill="#181918"
                    >
                      {ax.short}
                    </text>
                  </g>
                );
              })}

              {/* Polygons & Vertices */}
              <g key={`${radarRegion}-${radarCompare}`}>
                {/* Comparison Polygon */}
                <polygon
                  className="p2-radar-poly"
                  points={polyStr(ptsB)}
                  fill="rgba(123, 145, 126, 0.18)"
                  stroke="#7B917E"
                  strokeWidth="1.8"
                  strokeDasharray="5 3"
                />

                {/* Active Region Polygon */}
                <polygon
                  className="p2-radar-poly"
                  points={polyStr(ptsA)}
                  fill="rgba(44, 50, 45, 0.24)"
                  stroke="#181918"
                  strokeWidth="2.2"
                />

                {/* Interactive Vertices */}
                {radarData.axes.map((ax, i) => (
                  <circle
                    key={ax.key}
                    className="chart-dot"
                    cx={ptsA[i].x}
                    cy={ptsA[i].y}
                    r="5"
                    fill="#181918"
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                    style={{ cursor: 'pointer', animationDelay: `${i * 35}ms` }}
                    onMouseEnter={() => setRadarTip(ax)}
                  />
                ))}
              </g>

            </svg>
            {radarTip && (
              <div className="tooltip" style={{ left: 10, top: 10 }}>
                <strong>{radarTip.short}</strong> (r = +{radarTip.corrY.toFixed(2).replace('.', ',')})<br />
                {radarData.activeName}: <strong>{fmtInt(radarTip.valA)}</strong> (Persentil {radarTip.scoreA}/100)<br />
                {radarData.cmpName}: <strong>{fmtInt(Math.round(radarTip.valB))}</strong> (Persentil {radarTip.scoreB}/100)
              </div>
            )}
            <div className="map-legend" style={{ marginTop: 4, paddingBottom: 4, justifyContent: 'center', color: 'var(--ink-charcoal)', fontSize: '12px' }}>
              <span className="legend-item">
                <span style={{ display: 'inline-block', width: 18, height: 3, borderRadius: 2, background: '#181918' }} />
                <strong style={{ color: '#181918' }}>{radarData.activeName}</strong>
              </span>
              <span className="legend-item">
                <span style={{ display: 'inline-block', width: 18, height: 0, borderTop: '2.5px dashed #6D8370' }} />
                <span style={{ color: 'var(--ink-muted)', fontWeight: 600 }}>{radarData.cmpName}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* BARIS 2: Vertical Bar Chart Distribusi Seluruh Kab/Kota */}
      {viewMode === 'ranking' && (
      <div className="card p2-full-card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div className="card-title">Distribusi Antar Daerah: {barChart.meta.label}</div>
            <div className="card-sub">
              Cakupan {barChart.items.length} Kab/Kota | Rata-rata: <strong>{barChart.meta.fmt(barChart.avg)}</strong> | Median: <strong>{barChart.meta.fmt(barChart.med)}</strong>
            </div>
          </div>
          <CustomSelect
            id="p2-bar-metric"
            value={barVar}
            onChange={setBarVar}
            ariaLabel="Pilih variabel grafik batang"
            columns={2}
            options={BAR_METRICS.map(m => ({ value: m.id, label: m.label }))}
          />
        </div>

        <div className="p2-ranking-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(320px, 0.9fr)', gap: 12, alignItems: 'stretch' }}>
          <div className="svg-wrap" style={{ margin: 0, display: 'flex', alignItems: 'center' }} onMouseLeave={() => setBarTip(null)}>
            <svg viewBox="0 0 960 285" style={{ width: '100%', maxHeight: 285, display: 'block' }}>
              {(() => {
                const bPad = { l: 58, r: 20, t: 20, b: 84 };
                const bwTotal = 960 - bPad.l - bPad.r;
                const bhTotal = 285 - bPad.t - bPad.b;
                const n = barChart.items.length || 1;
                const step = bwTotal / n;
                const barW = Math.max(10, step - 7);
                const avgY = bPad.t + bhTotal - (barChart.avg / barChart.max) * bhTotal;

                return (
                  <>
                    {/* Horizontal grid ticks */}
                    {[0.25, 0.5, 0.75, 1].map(frac => {
                      const gy = bPad.t + bhTotal - frac * bhTotal;
                      return (
                        <g key={frac}>
                          <line x1={bPad.l} y1={gy} x2={bPad.l + bwTotal} y2={gy} stroke="rgba(24,25,24,0.08)" strokeWidth="1" />
                          <text x={bPad.l - 8} y={gy + 3} textAnchor="end" fontSize="9.5" fill="#5A5F5B">
                            {barChart.meta.axisFmt(barChart.max * frac)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Bars */}
                    <g key={barVar}>
                      {barChart.items.map((item, idx) => {
                        const val = item[barChart.meta.id];
                        const bh = Math.max(3, (val / barChart.max) * bhTotal);
                        const bx = bPad.l + idx * step + (step - barW) / 2;
                        const by = bPad.t + bhTotal - bh;
                        const isHl = highlightReg === item.name;
                        const isDim = (item.modeled && !filteredSet.has(item.name)) || (highlightReg && !isHl);
                        const fill = isHl ? '#181918' : (val >= barChart.avg ? '#5E7363' : '#AFC1AA');

                        return (
                          <g
                            key={item.name}
                            style={{ cursor: item.modeled ? 'pointer' : 'default' }}
                            opacity={isDim ? 0.28 : 1}
                            onClick={() => item.modeled && toggleHl(item.name)}
                            onMouseEnter={() => setBarTip({ item, val })}
                          >
                            <rect
                              className="p2-bar-rect"
                              x={bx}
                              y={by}
                              width={barW}
                              height={bh}
                              rx="4"
                              fill={fill}
                              style={{ animationDelay: `${idx * 18}ms` }}
                            />
                            <text
                              x={bx + barW / 2}
                              y={bPad.t + bhTotal + 11}
                              textAnchor="end"
                              fontSize="9.5"
                              fontWeight={isHl ? '700' : '500'}
                              fill="#181918"
                              transform={`rotate(-42 ${bx + barW / 2} ${bPad.t + bhTotal + 11})`}
                            >
                              {item.name}
                            </text>
                          </g>
                        );
                      })}
                    </g>

                    {/* Average reference line */}
                    <line x1={bPad.l} y1={avgY} x2={bPad.l + bwTotal} y2={avgY} stroke="#181918" strokeDasharray="5 4" strokeWidth="1.4" />
                    <rect x={bPad.l + bwTotal - 160} y={Math.max(4, avgY - 19)} width={156} height={17} rx="6" fill="rgba(255,255,255,0.9)" />
                    <text x={bPad.l + bwTotal - 8} y={Math.max(15, avgY - 7)} textAnchor="end" fontSize="10" fontWeight="600" fill="#181918">
                      Rata-rata: {barChart.meta.fmt(barChart.avg)}
                    </text>
                  </>
                );
              })()}
            </svg>
            {barTip && (
              <div className="tooltip" style={{ left: 10, top: 10 }}>
                <strong>{barTip.item.name}</strong>{!barTip.item.modeled ? ' (NA Model)' : ''}<br />
                {barChart.meta.label}: <strong>{barChart.meta.fmt(barTip.val)}</strong><br />
                vs Rata-rata: <strong>{barTip.val >= barChart.avg ? '+' : ''}{fmtDec(((barTip.val - barChart.avg) / (barChart.avg || 1)) * 100, 1)}%</strong>
              </div>
            )}
          </div>

          {(() => {
            const items = barChart.items;
            const keyId = barChart.meta.id;
            const aboveAvg = items.filter(it => it[keyId] >= barChart.avg).length;
            const belowAvg = items.length - aboveAvg;
            const top1 = items[0];
            const bot1 = items[items.length - 1];
            const absGap = top1 && bot1 ? Math.max(0, top1[keyId] - bot1[keyId]) : 0;
            const ratio = top1 && bot1 && bot1[keyId] > 0 ? top1[keyId] / bot1[keyId] : null;
            const isSkewed = barChart.avg > barChart.med * 1.12;
            const focusItem = barTip?.item || (highlightReg ? items.find(it => it.name === highlightReg) : null);
            const focusRank = focusItem ? items.findIndex(it => it.name === focusItem.name) + 1 : null;
            const focusPct = focusItem ? ((focusItem[keyId] - barChart.avg) / (barChart.avg || 1)) * 100 : null;

            return (
              <div style={{ background: 'rgba(255,255,255,0.92)', borderRadius: 16, padding: '14px 16px', color: '#181918', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <div style={{ fontSize: '0.66rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--ink-muted)' }}>
                    Ringkasan Distribusi
                  </div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#181918', marginTop: 2, lineHeight: 1.25 }}>
                    {isSkewed
                      ? `Terkonsentrasi di ${aboveAvg} Daerah Unggulan`
                      : `Sebaran Relatif Merata (${aboveAvg} di Atas Rata-rata)`}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                  {/* Card 1 (Kiri): Rata-rata & Median */}
                  <div style={{ background: 'rgba(24, 25, 24, 0.045)', borderRadius: 12, padding: '10px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 6 }}>
                    <div style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>
                      Rata-rata
                    </div>
                    <div className="num" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#181918', lineHeight: 1.15 }}>
                      {barChart.meta.fmt(barChart.avg)}
                    </div>
                    <div className="num" style={{ fontSize: '0.69rem', color: 'var(--ink-muted)', lineHeight: 1.3 }}>
                      Median: <strong style={{ color: '#181918' }}>{barChart.meta.fmt(barChart.med)}</strong>
                    </div>
                  </div>

                  {/* Card 2 (Tengah): Jumlah Di Atas & Di Bawah Rata-rata */}
                  <div style={{ background: 'rgba(24, 25, 24, 0.045)', borderRadius: 12, padding: '10px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 6 }}>
                    <div style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>
                      vs Rata-rata Jabar
                    </div>
                    <div className="num" style={{ fontSize: '0.86rem', fontWeight: 800, color: '#15803D', lineHeight: 1.25 }}>
                      {aboveAvg} di atas rata-rata
                    </div>
                    <div className="num" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#B45309', lineHeight: 1.25 }}>
                      {belowAvg} di bawah rata-rata
                    </div>
                  </div>

                  {/* Card 3 (Kanan): Gap + Tertinggi & Terendah */}
                  <div style={{ background: 'rgba(24, 25, 24, 0.045)', borderRadius: 12, padding: '10px 10px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                      <span style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>Gap</span>
                      {ratio !== null && (
                        <span className="num" style={{ fontSize: '0.66rem', fontWeight: 800, padding: '1px 6px', borderRadius: 999, background: '#181918', color: '#FFFFFF', whiteSpace: 'nowrap' }}>
                          {ratio.toFixed(1).replace('.', ',')}x
                        </span>
                      )}
                    </div>
                    <div className="num" style={{ fontSize: '0.98rem', fontWeight: 800, color: '#181918', lineHeight: 1.15 }}>
                      {barChart.meta.fmt(absGap)}
                    </div>
                    <div style={{ fontSize: '0.67rem', lineHeight: 1.35, color: 'var(--ink-muted)' }}>
                      <div>Tertinggi: <strong style={{ color: '#15803D' }}>{top1?.name || '-'}</strong></div>
                      <div>Terendah: <strong style={{ color: '#B45309' }}>{bot1?.name || '-'}</strong></div>
                    </div>
                  </div>
                </div>

                <div style={{ borderTop: '1px solid rgba(24,25,24,0.08)', paddingTop: 8, fontSize: '0.73rem', color: 'var(--ink-charcoal)', lineHeight: 1.4 }}>
                  {focusItem ? (
                    <>
                      <strong>Sorotan {focusItem.name} (#{focusRank}):</strong> {barChart.meta.fmt(focusItem[keyId])} (
                      <strong style={{ color: focusPct >= 0 ? '#15803D' : '#B45309' }}>
                        {focusPct >= 0 ? '+' : ''}{fmtDec(focusPct, 1)}%
                      </strong>{' '}
                      vs rata-rata Jabar).
                    </>
                  ) : (
                    <span style={{ color: 'var(--ink-muted)' }}>
                      Arahkan kursor atau klik batang daerah untuk melihat posisi peringkatnya terhadap rata-rata Jabar.
                    </span>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
      )}

      {/* BARIS 3: Scatter Plot Korelasi + Grouped Bar Kurang vs Mapan */}
      {viewMode === 'correlation' && (
      <div className="p2-grid-2">
        {/* 4. Scatter Hubungan Fasilitas */}
        <div className="card" style={focusBoxStyle('scatter')}>
          {renderFocusDismiss('scatter')}
          <div className="card-header" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <div className="card-title">Uji Korelasi: Fasilitas yang Paling Berkaitan dengan Kunjungan</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 10,
                  background: 'rgba(255,255,255,0.92)',
                  borderRadius: 12,
                  padding: '6px 12px',
                  color: '#181918'
                }}
              >
                <span className="num" style={{ fontSize: '1.25rem', fontWeight: 800, color: xMeta.corr_y >= 0.5 ? '#15803D' : xMeta.corr_y >= 0 ? '#181918' : '#B42318', lineHeight: 1 }}>
                  r = {xMeta.corr_y >= 0 ? '+' : ''}{xMeta.corr_y.toFixed(2).replace('.', ',')}
                </span>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                  {describeCorr(xMeta.corr_y)}
                </span>
              </div>
              <CustomSelect
                id="p2-scatter-x"
                value={scatterXKey}
                onChange={setScatterXKey}
                ariaLabel="Variabel sumbu X"
                columns={2}
                options={data.variables.map(v => ({ value: v.key, label: `X: ${v.label}` }))}
              />
            </div>
          </div>

          <div className="svg-wrap" onMouseLeave={() => setScatTip(null)}>
            <svg viewBox="0 0 560 340" style={{ width: '100%', maxHeight: 295, display: 'block' }}>
              <rect x={sx(medX)} y={sy(medY)} width={pad.l + pW - sx(medX)} height={pad.t + pH - sy(medY)} fill="rgba(44, 50, 45, 0.06)" />
              <line x1={sx(medX)} y1={pad.t} x2={sx(medX)} y2={pad.t + pH} stroke="rgba(24, 25, 24, 0.22)" strokeDasharray="4 4" strokeWidth="1.2" />
              <text x={sx(medX) + 5} y={pad.t + 12} fontSize="10" fontWeight="700" fill="#5A5F5B">
                Median: {fmtInt(Math.round(medX))}
              </text>
              <line x1={pad.l} y1={sy(medY)} x2={pad.l + pW} y2={sy(medY)} stroke="rgba(24, 25, 24, 0.22)" strokeDasharray="4 4" strokeWidth="1.2" />
              <text x={pad.l + pW - 4} y={sy(medY) - 5} textAnchor="end" fontSize="10" fontWeight="700" fill="#5A5F5B">
                Median: {medY.toFixed(2).replace('.', ',')} jt
              </text>
              <text x={pad.l + pW / 2} y={332} textAnchor="middle" fontSize="13" fontWeight="700" fill="#181918">{xMeta.label}</text>
              <text x={14} y={pad.t + pH / 2} textAnchor="middle" fontSize="13" fontWeight="700" fill="#181918" transform={`rotate(-90 14 ${pad.t + pH / 2})`}>Total Pengunjung 2025 (Juta)</text>
              <g key={scatterXKey}>
                {pts.map((pt, idx) => {
                  const isHl = highlightReg === pt.name;
                  const op = !filteredSet.has(pt.name) ? 0.25 : (highlightReg && !isHl) ? 0.58 : 1;
                  return (
                    <circle
                      key={pt.name}
                      className="chart-dot"
                      cx={sx(pt.x)}
                      cy={sy(pt.y)}
                      r={isHl ? 9 : 6.5}
                      fill={pt.color}
                      stroke={isHl ? '#181918' : 'rgba(24,25,24,0.38)'}
                      strokeWidth={isHl ? 2.6 : 1.2}
                      opacity={op}
                      style={{ cursor: 'pointer', animationDelay: `${idx * 16}ms` }}
                      onClick={() => toggleHl(pt.name)}
                      onMouseEnter={() => setScatTip(pt)}
                    />
                  );
                })}
              </g>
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

        {/* 5. Dampak Infrastruktur Kurang vs Mapan */}
        <div className="card p2-card-deep" style={focusBoxStyle('infra')}>
          {renderFocusDismiss('infra')}
          <div className="card-header">
            <div>
              <div className="card-title">Seberapa Besar Dampak Kesiapan Infrastruktur?</div>
              <div className="card-sub">Rata-rata kunjungan 2025 (juta) pada daerah dengan fasilitas di bawah vs di atas median provinsi</div>
            </div>
          </div>

          <div className="svg-wrap" onMouseLeave={() => setInfraTip(null)}>
            <svg viewBox="0 0 640 340" style={{ width: '100%', maxHeight: 315, display: 'block' }}>
              {(() => {
                const infraMax = Math.max(5, Math.ceil(Math.max(...infraComp.flatMap(c => [c.k, c.m]), 1)));
                const leftX = 168;
                const rightPad = 56;
                const barAreaW = 640 - leftX - rightPad;
                const topY = 34;
                const bottomY = 314;
                const rowH = (bottomY - topY) / (infraComp.length || 1);
                const ticks = Array.from({ length: infraMax + 1 }, (_, t) => t);

                const renderInfraIcon = (name, x, y) => (
                  <g
                    transform={`translate(${x}, ${y}) scale(0.67)`}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={2.3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {renderInfraSvgPaths(getInfraCategory(name))}
                  </g>
                );

                return (
                  <>
                    {/* Legend */}
                    <rect x={leftX} y={8} width={11} height={11} rx={3} fill="rgba(255,255,255,0.48)" />
                    <text x={leftX + 16} y={18} fontSize="12.5" fontWeight="500" fill="rgba(255,255,255,0.92)">Fasilitas Kurang (&lt; Median)</text>
                    <rect x={leftX + 204} y={8} width={11} height={11} rx={3} fill="#FFFFFF" />
                    <text x={leftX + 220} y={18} fontSize="12.5" fontWeight="700" fill="#FFFFFF">Fasilitas Mapan (&ge; Median)</text>

                    {/* Vertical gridlines & axis ticks */}
                    {ticks.map(t => {
                      const gx = leftX + (t / infraMax) * barAreaW;
                      return (
                        <g key={t}>
                          <line x1={gx} y1={topY - 2} x2={gx} y2={bottomY} stroke="rgba(255,255,255,0.18)" strokeWidth="1" strokeDasharray={t === 0 ? undefined : '3 3'} />
                          <text x={gx} y={331} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="rgba(255,255,255,0.88)">
                            {t === 0 ? '0' : `${t} jt`}
                          </text>
                        </g>
                      );
                    })}

                    {/* Grouped Horizontal Bars */}
                    {infraComp.map((c, i) => {
                      const y = topY + i * rowH + 4;
                      const wK = Math.max(4, (c.k / infraMax) * barAreaW);
                      const wM = Math.max(4, (c.m / infraMax) * barAreaW);
                      return (
                        <g key={c.name} onMouseEnter={() => setInfraTip(c)} style={{ cursor: 'pointer' }}>
                          {renderInfraIcon(c.name, 8, y + 4)}
                          <text x={29} y={y + 16} textAnchor="start" fontSize="12.5" fontWeight="600" fill="#FFFFFF">{c.name}</text>
                          <rect className="p2-hbar-rect" x={leftX} y={y} width={wK} height={11} rx="4" fill="rgba(255,255,255,0.48)" style={{ animationDelay: `${i * 45}ms` }} />
                          <text x={leftX + wK + 7} y={y + 9.5} fontSize="11.5" fontWeight="500" fill="rgba(255,255,255,0.92)">{fmtDec(c.k, 2)} jt</text>
                          <rect className="p2-hbar-rect" x={leftX} y={y + 13} width={wM} height={12} rx="4" fill="#FFFFFF" style={{ animationDelay: `${i * 45 + 60}ms` }} />
                          <text x={leftX + wM + 7} y={y + 23.5} fontSize="12" fontWeight="700" fill="#FFFFFF">{fmtDec(c.m, 2)} jt</text>
                        </g>
                      );
                    })}
                  </>
                );
              })()}
            </svg>
            {infraTip && (
              <div className="tooltip" style={{ left: 10, top: 8 }}>
                <strong>{infraTip.name}</strong><br />
                Kurang: {fmtDec(infraTip.k, 2)} jt | Mapan: {fmtDec(infraTip.m, 2)} jt (+{Math.round(((infraTip.m - infraTip.k) / infraTip.k) * 100)}%)
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {/* BARIS 4: Donut & 100% Stacked Bar Komposisi Kategorik */}
      {viewMode === 'composition' && (
      <div className="card p2-full-card">
        <div className="card-header" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div className="card-title">Dari Mana Asal Wisatawan &amp; Potensi Ekonomi Jabar?</div>
            <div className="card-sub">
              Membandingkan porsi jumlah daerah terhadap sumbangan wisatawan dan potensi ekonomi yang belum tergarap
            </div>
          </div>
          <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              { id: 'klaster_wasted', label: 'Klaster Ketimpangan (27)' },
              { id: 'paradox', label: 'Paradoks ODTW (21)' },
              { id: 'tipe', label: 'Kabupaten vs Kota (27)' }
            ].map(m => (
              <button
                key={m.id}
                type="button"
                className={`btn-pill ${catMode === m.id ? 'active' : ''}`}
                onClick={() => setCatMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p2-cat-split" style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 0.85fr) minmax(0, 1.35fr) minmax(240px, 0.9fr)', gap: 14, alignItems: 'stretch' }}>
          {/* Kiri: Donut Chart */}
          <div className="svg-wrap" style={{ padding: '14px 12px', margin: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }} onMouseLeave={() => setCatTip(null)}>
            <svg viewBox="0 0 260 220" style={{ width: '100%', maxHeight: 215, display: 'block' }}>
              {(() => {
                const R = 64, C = 2 * Math.PI * R;
                let offset = 0;
                return (
                  <g key={catMode}>
                    {catData.groups.map((g, idx) => {
                      const frac = g.count / catData.totCount;
                      const len = frac * C;
                      const dashOffset = -offset;
                      offset += len;
                      return (
                        <circle
                          key={g.label}
                          className="p2-donut-seg"
                          cx={130}
                          cy={92}
                          r={R}
                          fill="none"
                          stroke={g.color}
                          strokeWidth="26"
                          strokeDasharray={`${len} ${C}`}
                          strokeDashoffset={dashOffset}
                          transform="rotate(-90 130 92)"
                          style={{ cursor: 'pointer', animationDelay: `${idx * 65}ms` }}
                          onMouseEnter={() => setCatTip(g)}
                        />
                      );
                    })}
                    <text x={130} y={89} textAnchor="middle" fontSize="22" fontWeight="700" fill="#181918">
                      {catData.totCount}
                    </text>
                    <text x={130} y={106} textAnchor="middle" fontSize="10.5" fontWeight="500" fill="#5A5F5B">
                      Kab/Kota
                    </text>
                  </g>
                );
              })()}
            </svg>
            <div className="map-legend" style={{ marginTop: 4, justifyContent: 'center' }}>
              {catData.groups.map(g => (
                <span key={g.label} className="legend-item" style={{ fontSize: '11.5px', color: '#181918' }}>
                  <span className="legend-swatch" style={{ background: g.color }} />
                  {g.label} ({g.count})
                </span>
              ))}
            </div>
            {catTip && (
              <div className="tooltip" style={{ left: 10, top: 10 }}>
                <strong>{catTip.label}</strong><br />
                Jumlah: <strong>{catTip.count} daerah</strong> ({fmtDec((catTip.count / catData.totCount) * 100, 1)}%)<br />
                Kunjungan: <strong>{fmtDec(catTip.visits / 1e6, 2)} jt</strong> ({fmtDec((catTip.visits / catData.totVisits) * 100, 1)}%)<br />
                Potensi Ekonomi: <strong>{fmtRpShort(catTip.wasted)}</strong> ({fmtDec((catTip.wasted / catData.totWasted) * 100, 1)}%)
              </div>
            )}
          </div>

          {/* Tengah: 3 Horizontal 100% Stacked Bars */}
          <div key={catMode} className="p2-stacked-list" style={{ gap: 8, justifyContent: 'center' }}>
            {[
              { title: '1. Porsi Jumlah Daerah (%)', getV: g => g.count, tot: catData.totCount, fmt: g => `${g.count} daerah` },
              { title: '2. Porsi Wisatawan 2025 (%)', getV: g => g.visits, tot: catData.totVisits, fmt: g => `${fmtDec(g.visits / 1e6, 2)} jt` },
              { title: '3. Porsi Potensi Ekonomi yang Bisa Diraih (%)', getV: g => g.wasted, tot: catData.totWasted, fmt: g => fmtRpShort(g.wasted) }
            ].map(row => (
              <div key={row.title} className="p2-stacked-row" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div className="p2-stacked-hdr">
                  <span>{row.title}</span>
                </div>
                <div className="p2-stacked-bar">
                  {catData.groups.filter(g => row.getV(g) > 0).map(g => {
                    const pct = (row.getV(g) / row.tot) * 100;
                    const isDark = g.color === '#2C322D' || g.color === '#7B917E';
                    return (
                      <div
                        key={g.label}
                        className="p2-stacked-seg"
                        style={{
                          width: `${pct}%`,
                          background: g.color,
                          color: isDark ? '#FFFFFF' : '#181918'
                        }}
                        title={`${g.label}: ${row.fmt(g)} (${fmtDec(pct, 1)}%)`}
                      >
                        {pct >= 11 ? `${fmtDec(pct, 1)}%` : ''}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Kanan: Panel Interpretasi */}
          {(() => {
            const topEcon = [...catData.groups].sort((a, b) => b.wasted - a.wasted)[0];
            const topVis = [...catData.groups].sort((a, b) => b.visits - a.visits)[0];
            const econShare = topEcon ? (topEcon.wasted / catData.totWasted) * 100 : 0;
            const econCountShare = topEcon ? (topEcon.count / catData.totCount) * 100 : 0;
            const visShare = topVis ? (topVis.visits / catData.totVisits) * 100 : 0;
            return (
              <div style={{ background: 'rgba(255,255,255,0.92)', borderRadius: 16, padding: '14px 16px', color: '#181918', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <div style={{ fontSize: '0.64rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#15803D' }}>
                    Interpretasi &amp; Inti Temuan
                  </div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#181918', marginTop: 3, lineHeight: 1.25 }}>
                    Fokus Potensi Ekonomi di {topEcon?.label}
                  </div>
                  <p style={{ fontSize: '0.75rem', lineHeight: 1.45, color: 'var(--ink-muted)', marginTop: 6 }}>
                    Kelompok <strong style={{ color: '#181918' }}>{topEcon?.label}</strong> hanya mencakup{' '}
                    <strong style={{ color: '#181918' }}>{topEcon?.count} dari {catData.totCount} daerah ({fmtDec(econCountShare, 0)}%)</strong>, tetapi menyimpan{' '}
                    <strong style={{ color: '#15803D' }}>{fmtDec(econShare, 1)}% potensi ekonomi ({fmtRpShort(topEcon?.wasted || 0)})</strong>.
                  </p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div style={{ background: 'rgba(22, 163, 74, 0.08)', borderRadius: 10, padding: '8px 10px' }}>
                    <div style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', color: '#15803D' }}>Porsi Potensi Terbesar</div>
                    <div className="num" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#15803D', marginTop: 2 }}>{fmtDec(econShare, 1)}%</div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', marginTop: 1 }}>{topEcon?.label}</div>
                  </div>
                  <div style={{ background: 'rgba(24, 25, 24, 0.05)', borderRadius: 10, padding: '8px 10px' }}>
                    <div style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--ink-muted)' }}>Porsi Wisatawan Terbesar</div>
                    <div className="num" style={{ fontSize: '1.05rem', fontWeight: 800, color: '#181918', marginTop: 2 }}>{fmtDec(visShare, 1)}%</div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', marginTop: 1 }}>{topVis?.label}</div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
      )}
    </section>
  );
}
