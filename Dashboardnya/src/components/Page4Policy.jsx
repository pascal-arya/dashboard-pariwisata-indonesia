import React, { useMemo, useState } from 'react';
import Disclosure from './Disclosure.jsx';
import CustomSelect from './CustomSelect.jsx';
import InfraIcon from './InfraIcon.jsx';
import { calcRegionGap, fmtDec, fmtInt, fmtRpShort } from '../utils/analytics.js';
import { downloadPlaybookCsv, downloadPlaybookPdf } from '../utils/exportPlaybook.js';
import {
  QUADRANT_META,
  classifyPolicyQuadrant,
  computeAllReadiness,
  findRoleModel,
  generatePolicyPlaybook
} from '../utils/policyEngine.js';

export default function Page4Policy({ data, selectedRegion, onSelectRegion, policyView: controlledPolicyView, onChangePolicyView }) {
  const [yMode, setYMode] = useState('wasted');
  const [quadFilter, setQuadFilter] = useState('ALL');
  const [matTip, setMatTip] = useState(null);
  const [hoverMatQuad, setHoverMatQuad] = useState(null);
  const [readinessInfoOpen, setReadinessInfoOpen] = useState(false);
  const [dlStatus, setDlStatus] = useState(null);
  const [internalPolicyView, setInternalPolicyView] = useState('matrix');
  const policyView = controlledPolicyView ?? internalPolicyView;
  const setPolicyView = onChangePolicyView ?? setInternalPolicyView;

  const regMap = useMemo(() => Object.fromEntries(data.regions.map(r => [r.name, r])), [data]);
  const activeReg = regMap[selectedRegion] || data.regions[0];

  const readinessMap = useMemo(() => computeAllReadiness(data), [data]);

  const classifiedList = useMemo(() => {
    return data.regions.map(r => {
      const q = classifyPolicyQuadrant(r, data, readinessMap, yMode);
      return { reg: r, q };
    }).sort((a, b) => b.q.yVal - a.q.yVal);
  }, [data, readinessMap, yMode]);

  const filteredList = useMemo(
    () => classifiedList.filter(item => quadFilter === 'ALL' || item.q.id === quadFilter),
    [classifiedList, quadFilter]
  );

  const quickWinCount = classifiedList.filter(x => x.q.id === 'quick_win').length;
  const structCount = classifiedList.filter(x => x.q.id === 'structural').length;

  const activeClassified = classifiedList.find(x => x.reg.name === activeReg.name) || classifiedList[0];
  const playbook = useMemo(() => generatePolicyPlaybook(activeReg, data), [activeReg, data]);
  const roleModel = useMemo(() => findRoleModel(activeReg, data), [activeReg, data]);

  const handleDownloadCsv = () => {
    try {
      downloadPlaybookCsv({
        activeReg,
        classified: activeClassified,
        playbook,
        roleModel,
        modelSummary: data.model_summary
      });
      setDlStatus('csv');
      setTimeout(() => setDlStatus(null), 2200);
    } catch (err) {
      console.error('CSV export error:', err);
    }
  };

  const handleDownloadPdf = () => {
    try {
      downloadPlaybookPdf({
        activeReg,
        classified: activeClassified,
        playbook,
        roleModel,
        modelSummary: data.model_summary
      });
      setDlStatus('pdf');
      setTimeout(() => setDlStatus(null), 2200);
    } catch (err) {
      console.error('PDF export error:', err);
    }
  };

  // Matrix SVG Geometry
  const xMin = 15, xMax = 95;
  const yVals = classifiedList.map(c => c.q.yVal);
  const yMaxRaw = Math.max(...yVals, yMode === 'wasted' ? 1e12 : 1e6);
  const yMax = yMaxRaw * 1.12;
  const medX = activeClassified.q.medReadiness;
  const cutY = activeClassified.q.yCut;

  const pad = { l: 56, r: 22, t: 20, b: 40 };
  const pW = 540 - pad.l - pad.r;
  const pH = 380 - pad.t - pad.b;
  const sx = x => pad.l + ((Math.max(xMin, Math.min(xMax, x)) - xMin) / (xMax - xMin)) * pW;
  const sy = y => pad.t + pH - (y / yMax) * pH;
  const xCut = sx(medX);
  const yCutPx = sy(cutY);

  // NA Spotlight: Tasikmalaya & others
  const naProfiles = data.na_profiles || [];
  const tasik = naProfiles.find(n => n.name === 'Tasikmalaya');
  const otherNas = naProfiles.filter(n => n.name !== 'Tasikmalaya');

  return (
    <section>
      <div className="action-banner">
        <div className="action-banner-left">
          <span className="action-step">04 | Prioritas Pemprov Jabar</span>
          <div className="action-title-txt">
            Peta prioritas daerah bagi Pemerintah Provinsi Jawa Barat: alokasikan anggaran pada <strong>{quickWinCount} daerah Quick Wins</strong> untuk hasil cepat dan <strong>{structCount} daerah Prioritas APBD</strong> agar total wisatawan Jawa Barat naik maksimal.
          </div>
        </div>
      </div>

      {/* Segmented View Switcher (Single-Screen Fit) */}
      <div className="p2-subnav-wrap">
        <div className="p2-subnav" role="tablist" aria-label="Pilih tampilan kebijakan">
          <button
            type="button"
            role="tab"
            aria-selected={policyView === 'matrix'}
            className={`p2-subnav-btn ${policyView === 'matrix' ? 'active' : ''}`}
            onClick={() => setPolicyView('matrix')}
          >
            1. Peringkat &amp; Matriks Provinsi
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={policyView === 'playbook'}
            className={`p2-subnav-btn ${policyView === 'playbook' ? 'active' : ''}`}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            onClick={() => setPolicyView('playbook')}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
              <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
            </svg>
            <span>2. Playbook Aksi: {activeReg.name}</span>
          </button>
        </div>
      </div>

      {/* Bagian 1: Matriks Prioritas Investasi 2x2 */}
      {policyView === 'matrix' && (
      <>
      <div className="p4-matrix-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: '#FFFFFF', color: '#181918', borderRadius: 999, padding: '4px 5px 4px 14px', boxShadow: '0 3px 10px rgba(24,25,24,0.12)' }}>
                  <span style={{ fontSize: '0.96rem', fontWeight: 800, letterSpacing: '-0.015em' }}>
                    {activeReg.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPolicyView('playbook')}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      background: '#181918',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: 999,
                      padding: '5px 11px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                    </svg>
                    <span>Baca Playbook Aksi</span>
                  </button>
                </div>
                <div className="card-title">Matriks Prioritas Anggaran Provinsi (2025)</div>
                <span className="info-wrap" onMouseEnter={() => setReadinessInfoOpen(true)} onMouseLeave={() => setReadinessInfoOpen(false)}>
                  <button type="button" className="info-btn" onClick={() => setReadinessInfoOpen(v => !v)} aria-label="Penjelasan Skor Kesiapan">i</button>
                  {readinessInfoOpen && (
                    <div className="info-pop">
                      <strong>Skor Kesiapan 5 Pilar (0&ndash;100):</strong><br />
                      Gabungan kesiapan <em>Akomodasi, Jalan, Kuliner, Kesehatan &amp; Keamanan, dan Sampah</em> (<strong>50 = rata-rata Jabar</strong>).
                      <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid var(--border-hairline)' }}>
                        <strong>Potensi Ekonomi (Rp):</strong> Nilai belanja wisatawan yang masih bisa diraih jika kunjungan mengejar target ideal daya tarik wisatanya.<br />
                        <strong>Potensi Wisatawan (Jt):</strong> Tambahan wisatawan yang bisa diraih jika daerah mengejar prediksi kapasitas infrastrukturnya.
                      </div>
                    </div>
                  )}
                </span>
              </div>
              <div className="card-sub">
                Menentukan daerah mana yang paling mendongkrak total wisatawan &amp; ekonomi Jabar dibanding kesiapan 5 pilar infrastrukturnya
              </div>
            </div>
          </div>

          {(() => {
            const activeMatQuad = hoverMatQuad || (quadFilter !== 'ALL' ? quadFilter : null);
            const isQMatch = id => !activeMatQuad || activeMatQuad === id;
            return (
          <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 0.85fr', gap: 12, alignItems: 'stretch' }}>
            <div className="svg-wrap" style={{ padding: '10px 8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onMouseLeave={() => setMatTip(null)}>
              <svg viewBox="0 0 540 380" style={{ width: '100%', maxHeight: 330, display: 'block' }}>
                {/* Quadrant backgrounds */}
                <rect
                  x={pad.l} y={pad.t} width={xCut - pad.l} height={yCutPx - pad.t}
                  fill={activeMatQuad === 'structural' ? 'rgba(44, 50, 45, 0.22)' : 'rgba(44, 50, 45, 0.08)'}
                  stroke={activeMatQuad === 'structural' ? '#181918' : 'none'} strokeWidth="1.8"
                  opacity={isQMatch('structural') ? 1 : 0.35}
                  style={{ transition: 'all 180ms ease' }}
                />
                <rect
                  x={xCut} y={pad.t} width={pad.l + pW - xCut} height={yCutPx - pad.t}
                  fill={activeMatQuad === 'quick_win' ? 'rgba(123, 145, 126, 0.38)' : 'rgba(123, 145, 126, 0.20)'}
                  stroke={activeMatQuad === 'quick_win' ? '#181918' : 'none'} strokeWidth="1.8"
                  opacity={isQMatch('quick_win') ? 1 : 0.35}
                  style={{ transition: 'all 180ms ease' }}
                />
                <rect
                  x={pad.l} y={yCutPx} width={xCut - pad.l} height={pad.t + pH - yCutPx}
                  fill={activeMatQuad === 'develop' ? 'rgba(24, 25, 24, 0.12)' : 'rgba(24, 25, 24, 0.02)'}
                  stroke={activeMatQuad === 'develop' ? '#181918' : 'none'} strokeWidth="1.6"
                  opacity={isQMatch('develop') ? 1 : 0.35}
                  style={{ transition: 'all 180ms ease' }}
                />
                <rect
                  x={xCut} y={yCutPx} width={pad.l + pW - xCut} height={pad.t + pH - yCutPx}
                  fill={activeMatQuad === 'scale' ? 'rgba(175, 193, 170, 0.36)' : 'rgba(175, 193, 170, 0.18)'}
                  stroke={activeMatQuad === 'scale' ? '#181918' : 'none'} strokeWidth="1.6"
                  opacity={isQMatch('scale') ? 1 : 0.35}
                  style={{ transition: 'all 180ms ease' }}
                />

                <text x={pad.l + 8} y={pad.t + 17} fontSize="12" fontWeight="700" fill="#181918" opacity={isQMatch('structural') ? 1 : 0.35}>Prioritas APBD</text>
                <text x={pad.l + pW - 8} y={pad.t + 17} textAnchor="end" fontSize="12" fontWeight="700" fill="#181918" opacity={isQMatch('quick_win') ? 1 : 0.35}>Quick Wins</text>
                <text x={pad.l + 8} y={pad.t + pH - 8} fontSize="11.5" fontWeight="600" fill="#4B524C" opacity={isQMatch('develop') ? 1 : 0.35}>Bertahap</text>
                <text x={pad.l + pW - 8} y={pad.t + pH - 8} textAnchor="end" fontSize="11.5" fontWeight="600" fill="#4B524C" opacity={isQMatch('scale') ? 1 : 0.35}>Skalakan Kualitas</text>

                <line x1={xCut} y1={pad.t} x2={xCut} y2={pad.t + pH} stroke="rgba(24,25,24,0.22)" strokeDasharray="4 4" strokeWidth="1.3" />
                <line x1={pad.l} y1={yCutPx} x2={pad.l + pW} y2={yCutPx} stroke="rgba(24,25,24,0.22)" strokeDasharray="4 4" strokeWidth="1.3" />

                <text x={pad.l + pW / 2} y={370} textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#181918">
                  Skor Kesiapan Infrastruktur 2025 (0&ndash;100)
                </text>
                <text x={14} y={pad.t + pH / 2} textAnchor="middle" fontSize="13.5" fontWeight="700" fill="#181918" transform={`rotate(-90 14 ${pad.t + pH / 2})`}>
                  {yMode === 'wasted' ? 'Potensi Ekonomi (Rp)' : 'Potensi Wisatawan (Jt)'}
                </text>

                <g key={yMode}>
                  {classifiedList.map(({ reg, q }, idx) => {
                    const isSel = reg.name === activeReg.name;
                    const match = isQMatch(q.id);
                    return (
                      <circle
                        key={reg.name}
                        className="chart-dot"
                        cx={sx(q.readiness)}
                        cy={sy(q.yVal)}
                        r={isSel ? 9 : (activeMatQuad && match ? 7.6 : 6.2)}
                        fill={q.dot || q.color}
                        stroke={isSel ? '#1C1C1C' : '#FFFFFF'}
                        strokeWidth={isSel ? 2.5 : 1.5}
                        opacity={match ? 1 : 0.2}
                        style={{ cursor: 'pointer', animationDelay: `${idx * 16}ms`, transition: 'r 160ms ease, opacity 160ms ease' }}
                        onClick={() => onSelectRegion(reg.name)}
                        onMouseEnter={() => setMatTip({ reg, q })}
                      />
                    );
                  })}
                  {(() => {
                    const selX = sx(activeClassified.q.readiness);
                    const selY = sy(activeClassified.q.yVal);
                    const onRight = selX > pad.l + pW * 0.65;
                    const labelY = selY < pad.t + 26 ? selY + 20 : selY - 13;
                    return (
                      <text
                        x={selX}
                        y={labelY}
                        textAnchor={onRight ? 'end' : 'middle'}
                        fontSize="12"
                        fontWeight="800"
                        fill="#181918"
                        stroke="#FFFFFF"
                        strokeWidth="3.5"
                        paintOrder="stroke"
                        style={{ pointerEvents: 'none' }}
                      >
                        {activeReg.name}
                      </text>
                    );
                  })()}
                </g>
              </svg>
              {matTip && (
                <div className="tooltip" style={{ left: 10, top: 10 }}>
                  <strong>{matTip.reg.name}</strong> ({matTip.q.label})<br />
                  Skor Kesiapan: <strong>{matTip.q.readiness}/100</strong><br />
                  {yMode === 'wasted' ? 'Potensi Ekonomi yang Bisa Diraih' : 'Potensi Tambahan Wisatawan'}:{' '}
                  <strong>{yMode === 'wasted' ? fmtRpShort(matTip.q.yVal) : `+${fmtDec(matTip.q.yVal / 1e6, 2)} jt wisatawan`}</strong>
                </div>
              )}
              {quadFilter !== 'ALL' && (
                <button
                  type="button"
                  aria-label="Keluar dari filter kuadran"
                  onClick={() => setQuadFilter('ALL')}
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
                  <span>{QUADRANT_META[quadFilter]?.label}</span>
                  <span aria-hidden="true" style={{ fontSize: '0.9rem', lineHeight: 1 }}>&times;</span>
                </button>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className={`btn-pill ${yMode === 'wasted' ? 'active' : ''}`}
                  style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, fontSize: '0.72rem', whiteSpace: 'nowrap', padding: '7px 8px' }}
                  onClick={() => setYMode('wasted')}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M14.5 9.5a2.5 2.5 0 0 0-5 0c0 2 5 1.5 5 4a2.5 2.5 0 0 1-5 0" />
                    <path d="M12 6.5v11" />
                  </svg>
                  <span>Potensi Ekonomi (Rp)</span>
                </button>
                <button
                  type="button"
                  className={`btn-pill ${yMode === 'model' ? 'active' : ''}`}
                  style={{ flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, fontSize: '0.72rem', whiteSpace: 'nowrap', padding: '7px 8px' }}
                  onClick={() => setYMode('model')}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                  <span>Potensi Wisatawan (Jt)</span>
                </button>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.9)', borderRadius: 16, padding: '12px 14px', color: 'var(--ink-charcoal)', display: 'flex', flexDirection: 'column', justifyContent: 'center', flex: 1 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.64rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.09em', color: 'var(--ink-muted)' }}>
                      Daerah Terpilih
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, letterSpacing: '-0.02em', color: '#181918', lineHeight: 1.15 }}>
                      {activeReg.name}
                    </div>
                  </div>
                  <span
                    className="status-pill"
                    style={{ background: activeClassified.q.bg, color: activeClassified.q.color, fontSize: '0.68rem', padding: '4px 9px', whiteSpace: 'nowrap', flexShrink: 0 }}
                  >
                    {activeClassified.q.label}
                  </span>
                </div>
                {(() => {
                  const rScore = activeClassified.q.readiness;
                  const yVal = activeClassified.q.yVal;
                  const rCtx = rScore >= 60
                    ? { text: 'Sudah mantap', color: '#15803D' }
                    : rScore >= activeClassified.q.medReadiness
                    ? { text: 'Relatif siap', color: '#1F6E43' }
                    : { text: 'Perlu dibangun', color: '#B45309' };
                  const yCtx = yVal >= activeClassified.q.yCut && yVal > 0
                    ? { text: 'Potensi besar', color: '#B42318' }
                    : yVal > 0
                    ? { text: 'Potensi sedang', color: '#475569' }
                    : { text: 'Melampaui target', color: '#15803D' };
                  return (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                      <div style={{ background: 'rgba(24,25,24,0.05)', borderRadius: 12, padding: '8px 10px' }}>
                        <div style={{ fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)' }}>
                          Kesiapan 5 Pilar
                        </div>
                        <div className="num" style={{ fontSize: '1.15rem', fontWeight: 800, color: '#181918', lineHeight: 1.15, marginTop: 2 }}>
                          {rScore}/100
                        </div>
                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: rCtx.color, marginTop: 2 }}>
                          {rCtx.text}
                        </div>
                      </div>
                      <div style={{ background: 'rgba(24,25,24,0.05)', borderRadius: 12, padding: '8px 10px' }}>
                        <div style={{ fontSize: '0.62rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)' }}>
                          {yMode === 'wasted' ? 'Potensi Ekonomi' : 'Potensi Wisatawan'}
                        </div>
                        <div className="num" style={{ fontSize: '1.15rem', fontWeight: 800, color: '#181918', lineHeight: 1.15, marginTop: 2 }}>
                          {yMode === 'wasted'
                            ? (yVal > 0 ? fmtRpShort(yVal) : 'Optimal')
                            : (yVal > 0 ? `+${fmtDec(yVal / 1e6, 2)} jt` : 'Optimal')}
                        </div>
                        <div style={{ fontSize: '0.7rem', fontWeight: 700, color: yCtx.color, marginTop: 2 }}>
                          {yCtx.text}
                        </div>
                      </div>
                    </div>
                  );
                })()}
                {(() => {
                  const quadInfos = [
                    { id: 'quick_win', label: 'Quick Wins', desc: 'Infrastruktur sudah siap & potensi tambahan/ekonominya tinggi sehingga cepat menghasilkan.' },
                    { id: 'structural', label: 'Prioritas APBD', desc: 'Potensi tambahan/ekonominya tinggi, tapi jalan, hotel & fasilitas dasarnya tertinggal sehingga perlu dibangun lewat APBD.' },
                    { id: 'scale', label: 'Skalakan Kualitas', desc: 'Infrastruktur sudah mapan; fokus buat wisatawan betah menginap lebih lama & belanja lebih banyak.' },
                    { id: 'develop', label: 'Bertahap', desc: 'Infrastruktur tertinggal & potensi tambahan lebih kecil; perkuat bertahap untuk wisata harian.' }
                  ];
                  const shownQuad = quadInfos.find(q => q.id === activeMatQuad) || null;
                  return (
                    <div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        {quadInfos.map(qItem => {
                          const cnt = classifiedList.filter(x => x.q.id === qItem.id).length;
                          const meta = QUADRANT_META[qItem.id];
                          const isAct = activeMatQuad === qItem.id;
                          return (
                            <button
                              key={qItem.id}
                              type="button"
                              onMouseEnter={() => setHoverMatQuad(qItem.id)}
                              onMouseLeave={() => setHoverMatQuad(null)}
                              onClick={() => setQuadFilter(prev => (prev === qItem.id ? 'ALL' : qItem.id))}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 6,
                                border: isAct ? '1.5px solid #181918' : '1px solid rgba(24,25,24,0.12)',
                                background: isAct ? '#181918' : 'rgba(24,25,24,0.04)',
                                color: isAct ? '#FFFFFF' : 'var(--ink-charcoal)',
                                borderRadius: 999,
                                padding: '6px 10px',
                                cursor: 'pointer',
                                fontFamily: 'inherit',
                                fontSize: '0.71rem',
                                fontWeight: 700,
                                whiteSpace: 'nowrap',
                                transition: 'background-color 150ms ease, color 150ms ease, border-color 150ms ease'
                              }}
                            >
                              <span style={{ display: 'inline-block', width: 7, height: 7, borderRadius: 999, background: isAct ? '#FFFFFF' : meta.dot, flexShrink: 0 }} />
                              <span>{qItem.label} ({cnt})</span>
                            </button>
                          );
                        })}
                      </div>
                      {shownQuad && (
                        <div
                          style={{
                            marginTop: 8,
                            padding: '8px 10px',
                            borderRadius: 10,
                            background: 'rgba(24,25,24,0.05)',
                            fontSize: '0.72rem',
                            lineHeight: 1.4,
                            color: 'var(--ink-charcoal)'
                          }}
                        >
                          <strong style={{ color: '#181918' }}>{shownQuad.label}:</strong> {shownQuad.desc}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
          </div>
            );
          })()}
        </div>

        {/* Daftar Kuadran Interaktif */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <div className="card-header" style={{ marginBottom: 8 }}>
            <div>
              <div className="card-title">Daerah Paling Penting untuk Jabar</div>
              <div className="card-sub">Urutan kabupaten/kota yang paling mendongkrak total wisatawan &amp; ekonomi Jawa Barat</div>
            </div>
          </div>

          <CustomSelect
            id="p4-quad-select"
            fullWidth
            value={quadFilter}
            onChange={setQuadFilter}
            ariaLabel="Filter kuadran daerah target intervensi"
            options={[
              { value: 'ALL', label: `Semua Kuadran (${classifiedList.length} Daerah)` },
              { value: 'quick_win', label: `Quick Wins (${classifiedList.filter(x => x.q.id === 'quick_win').length} Daerah)`, dot: QUADRANT_META.quick_win.dot, sub: 'Infrastruktur siap · Potensi besar cepat digarap' },
              { value: 'structural', label: `Prioritas APBD (${classifiedList.filter(x => x.q.id === 'structural').length} Daerah)`, dot: QUADRANT_META.structural.dot, sub: 'Potensi besar · Infrastruktur dasar perlu dibangun' },
              { value: 'scale', label: `Skalakan Kualitas (${classifiedList.filter(x => x.q.id === 'scale').length} Daerah)`, dot: QUADRANT_META.scale.dot, sub: 'Sudah mapan · Buat wisatawan menginap lebih lama' },
              { value: 'develop', label: `Bertahap (${classifiedList.filter(x => x.q.id === 'develop').length} Daerah)`, dot: QUADRANT_META.develop.dot, sub: 'Infrastruktur tertinggal · Fokus wisata harian' }
            ]}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'rgba(255,255,255,0.88)', padding: '8px 6px 2px' }}>
            <span>Daerah &amp; Kesiapan 5 Pilar</span>
            <span>{yMode === 'wasted' ? 'Potensi Ekonomi (Rp)' : 'Potensi Wisatawan (Jt)'}</span>
          </div>

          <div className="p4-quad-list" style={{ marginTop: 4 }}>
            {filteredList.map(({ reg, q }, idx) => (
              <button
                key={reg.name}
                type="button"
                className={`p4-quad-row ${reg.name === activeReg.name ? 'active' : ''}`}
                onClick={() => onSelectRegion(reg.name)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    className="num"
                    style={{
                      minWidth: 26,
                      height: 24,
                      borderRadius: 999,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      background: idx < 3 && q.yVal > 0 ? '#181918' : 'rgba(24,25,24,0.08)',
                      color: idx < 3 && q.yVal > 0 ? '#FFFFFF' : 'var(--ink-charcoal)'
                    }}
                  >
                    #{idx + 1}
                  </span>
                  <div>
                    <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text)' }}>{reg.name}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      Kesiapan 5 pilar {q.readiness}/100 | {q.label}
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="num" style={{ fontSize: '0.82rem', fontWeight: 700, color: q.yVal > 0 ? 'var(--crit)' : 'var(--good)' }}>
                    {yMode === 'wasted'
                      ? (q.yVal > 0 ? fmtRpShort(q.yVal) : 'Optimal')
                      : (q.yVal > 0 ? `+${fmtDec(q.yVal / 1e6, 2)} jt wisatawan` : 'Optimal')}
                  </div>
                  <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                    {q.yVal > 0
                      ? (yMode === 'wasted' ? 'Potensi ekonomi bisa diraih' : 'Potensi tambahan wisatawan')
                      : 'Melampaui target'}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bagian 3: Sorotan Khusus Wilayah NA Berpotensi Besar (Progressive Disclosure) */}
      {tasik && (
        <div style={{ marginTop: 10 }}>
          <Disclosure
            title={`Sorotan Wilayah Data Parsial (NA): Kab. Tasikmalaya & ${otherNas.length} Lainnya`}
            subtitle="Wilayah dengan data belum lengkap di model 21 daerah, namun menyimpan potensi ekonomi besar"
            badge={`Potensi ${fmtRpShort(tasik.wasted?.wasted_value_rp || 0)}`}
          >
            <div className="p4-na-spotlight" style={{ marginTop: 4, padding: '14px 16px', background: 'rgba(255,255,255,0.78)' }}>
              <span className="status-pill mid">Sorotan Wilayah Data Parsial (NA Model)</span>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, marginTop: 6 }}>
                Kabupaten Tasikmalaya: Potensi Ekonomi Terbesar ke-3 Se-Jabar ({fmtRpShort(tasik.wasted?.wasted_value_rp || 0)})
              </h3>
              <p className="p4-na-desc">
                Kab. Tasikmalaya tidak masuk dalam model regresi 21 daerah karena data <strong>Hotel Bintang 2025 belum tercatat (NA)</strong>.
                Namun secara aktual memiliki <strong>{fmtInt(tasik.wasted?.jumlah_odtw || 110)} ODTW</strong> dengan kunjungan baru <strong>{fmtDec((tasik.wasted?.total_kunjungan || 0) / 1e6, 2)} juta</strong>,
                jaringan jalan <strong>{fmtInt(tasik.jalan_total_km || 0)} km</strong>, <strong>{fmtInt(tasik.rumah_makan || 0)} rumah makan</strong>, dan sampah terolah <strong>{fmtDec(tasik.sampah_terolah_pct || 0, 1)}%</strong>.
              </p>
              <p className="p4-na-desc" style={{ marginTop: 6 }}>
                <strong>Langkah 0 Pemerintah:</strong> Lakukan pendataan &amp; sertifikasi akomodasi resmi bersama BPS/PHRI sekaligus penataan sentra kuliner di sekitar koridor ODTW agar potensi Rp 6,81 T ini terpetakan penuh dalam perencanaan APBD.
              </p>
              <div className="p4-na-others">
                <strong>5 Wilayah NA lainnya:</strong>{' '}
                {otherNas.map(n => `${n.name} (${n.wasted?.wasted_value_rp > 0 ? `Potensi ${fmtRpShort(n.wasted.wasted_value_rp)}` : 'Optimal'})`).join(' | ')}
              </div>
            </div>
          </Disclosure>
        </div>
      )}
      </>
      )}

      {/* Bagian 2: Playbook Aksi Pemerintah 5 Pilar */}
      {policyView === 'playbook' && (
      <div className="card">
        {(() => {
          const rScore = activeClassified.q.readiness;
          const econVal = activeReg.wasted?.wasted_value_rp || 0;
          const gapVal = calcRegionGap(activeReg, data.model_summary);
          const rCtx = rScore >= 60
            ? { text: 'Sudah mantap', color: '#15803D' }
            : rScore >= activeClassified.q.medReadiness
            ? { text: 'Relatif siap', color: '#1F6E43' }
            : { text: 'Perlu dibangun', color: '#B45309' };
          return (
            <>
              <div className="p4-playbook-hdr" style={{ borderBottom: 'none', paddingBottom: 0, marginBottom: 8, alignItems: 'center', gap: 12 }}>
                <div style={{ flex: '0 0 auto' }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.09em', color: 'rgba(255,255,255,0.85)', marginBottom: 2 }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
                    </svg>
                    <span>Playbook Aksi Pemprov</span>
                  </div>
                  <h2 style={{ fontSize: '1.65rem', fontWeight: 800, letterSpacing: '-0.025em', lineHeight: 1.12, margin: 0 }}>
                    {activeReg.name}
                  </h2>
                </div>

                {/* 3 KPI Highlight tepat di samping nama daerah */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', gap: 7, flex: 1, minWidth: 0 }}>
                  <div style={{ background: 'rgba(255,255,255,0.92)', borderRadius: 11, padding: '6px 11px', color: '#181918', flex: '0 0 auto' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)' }}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        <path d="m9 12 2 2 4-4" />
                      </svg>
                      <span>Skor Kesiapan</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 1 }}>
                      <span className="num" style={{ fontSize: '1.08rem', fontWeight: 800, color: '#181918' }}>{rScore}/100</span>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, color: rCtx.color }}>{rCtx.text}</span>
                    </div>
                  </div>

                  <div style={{ background: 'rgba(255,255,255,0.92)', borderRadius: 11, padding: '6px 11px', color: '#181918', flex: '0 0 auto' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)' }}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                        <circle cx="12" cy="12" r="9" />
                        <path d="M14.5 9.5a2.5 2.5 0 0 0-5 0c0 2 5 1.5 5 4a2.5 2.5 0 0 1-5 0" />
                        <path d="M12 6.5v11" />
                      </svg>
                      <span>Potensi Ekonomi</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 1 }}>
                      <span className="num" style={{ fontSize: '1.08rem', fontWeight: 800, color: econVal > 0 ? '#B42318' : '#15803D' }}>
                        {econVal > 0 ? fmtRpShort(econVal) : 'Optimal'}
                      </span>
                      <span style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                        {econVal > 0 ? 'Bisa diraih' : 'Melampaui target'}
                      </span>
                    </div>
                  </div>

                  <div style={{ background: 'rgba(255,255,255,0.92)', borderRadius: 11, padding: '6px 11px', color: '#181918', flex: '0 0 auto' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)' }}>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                      <span>Potensi Wisatawan</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 1 }}>
                      <span className="num" style={{ fontSize: '1.08rem', fontWeight: 800, color: gapVal > 0 ? '#181918' : '#15803D' }}>
                        {gapVal > 0 ? `+${fmtDec(gapVal / 1e6, 2)} jt` : 'Optimal'}
                      </span>
                      <span className="num" style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
                        Saat ini {fmtInt(activeReg.y_total)}
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, whiteSpace: 'nowrap' }}>
                  <CustomSelect
                    id="p4-playbook-region-select"
                    value={activeReg.name}
                    onChange={onSelectRegion}
                    ariaLabel="Pilih daerah untuk playbook"
                    columns={3}
                    groups={[
                      {
                        label: `Kabupaten (${data.regions.filter(r => !r.name.startsWith('Kota ')).length})`,
                        options: data.regions
                          .filter(r => !r.name.startsWith('Kota '))
                          .map(r => ({ value: r.name, label: r.name }))
                      },
                      {
                        label: `Kota (${data.regions.filter(r => r.name.startsWith('Kota ')).length})`,
                        options: data.regions
                          .filter(r => r.name.startsWith('Kota '))
                          .map(r => ({ value: r.name, label: r.name }))
                      }
                    ]}
                  />
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    onClick={handleDownloadPdf}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="12" y1="18" x2="12" y2="12" />
                      <polyline points="9 15 12 18 15 15" />
                    </svg>
                    <span>{dlStatus === 'pdf' ? 'PDF Terunduh ✓' : 'Unduh PDF'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                    onClick={handleDownloadCsv}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>{dlStatus === 'csv' ? 'CSV Terunduh ✓' : 'Unduh CSV'}</span>
                  </button>
                </div>
              </div>

              {/* Hierarki Kuadran & Makna */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(255,255,255,0.16)', border: '1px solid rgba(255,255,255,0.28)', borderRadius: 12, padding: '7px 12px', marginBottom: 10 }}>
                <span
                  className="status-pill"
                  style={{ background: activeClassified.q.bg, color: activeClassified.q.color, fontSize: '0.71rem', padding: '3px 10px', whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  {activeClassified.q.label}
                </span>
                <span style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.95)', lineHeight: 1.32 }}>
                  {activeClassified.q.shortDesc}
                </span>
              </div>
            </>
          );
        })()}

        {/* Role Model Benchmark */}
        <div className="p4-rolemodel-box" style={{ padding: '10px 14px', marginBottom: 8 }}>
          <div className="p4-rm-title">
            {roleModel.isTopPerformer ? 'Posisi Acuan Provinsi' : `Benchmark Daerah Acuan: ${roleModel.peer.name}`}
          </div>
          <div className="p4-rm-sub">
            {roleModel.summary}
          </div>
          {!roleModel.isTopPerformer && (
            <div style={{ marginTop: 12 }}>
              <Disclosure
                className="disclosure-white"
                title={`Bandingkan Angka vs ${roleModel.peer.name}`}
                badge="4 Metrik"
              >
                <div className="p4-rolemodel-stats" style={{ marginTop: 4 }}>
                  <div className="p4-rm-cell">
                    <div className="p4-rm-lbl" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
                      <span>Wisatawan 2025</span>
                    </div>
                    <div className="p4-rm-val num">
                      {fmtDec(activeReg.y_total / 1e6, 2)} jt vs {fmtDec(roleModel.peer.y_total / 1e6, 2)} jt
                    </div>
                  </div>
                  <div className="p4-rm-cell">
                    <div className="p4-rm-lbl" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <InfraIcon nameOrKey="Hotel Bintang" size={14} />
                      <span>Kamar Hotel Bintang</span>
                    </div>
                    <div className="p4-rm-val num">
                      {fmtInt(activeReg.metrics['Jumlah Kamar yang Tersedia pada Hotel Bintang'].val)} vs {fmtInt(roleModel.peer.metrics['Jumlah Kamar yang Tersedia pada Hotel Bintang'].val)}
                    </div>
                  </div>
                  <div className="p4-rm-cell">
                    <div className="p4-rm-lbl" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <InfraIcon nameOrKey="Rumah Makan" size={14} />
                      <span>Rumah Makan &amp; Restoran</span>
                    </div>
                    <div className="p4-rm-val num">
                      {fmtInt(activeReg.metrics['Jumlah Rumah Makan dan Restoran'].val)} vs {fmtInt(roleModel.peer.metrics['Jumlah Rumah Makan dan Restoran'].val)}
                    </div>
                  </div>
                  <div className="p4-rm-cell">
                    <div className="p4-rm-lbl" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <InfraIcon nameOrKey="Sampah" size={14} />
                      <span>Sampah Terolah (CHSE)</span>
                    </div>
                    <div className="p4-rm-val num">
                      {fmtDec(activeReg.extra?.sampah_terolah_pct ?? 0, 1)}% vs {fmtDec(roleModel.peer.extra?.sampah_terolah_pct ?? 0, 1)}%
                    </div>
                  </div>
                </div>
              </Disclosure>
            </div>
          )}
        </div>

        {/* 5 Pilar Table (Icon + Priority Color Coding) */}
        <div style={{ background: 'rgba(255,255,255,0.92)', borderRadius: 16, overflow: 'hidden', border: '1px solid rgba(24,25,24,0.08)' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.77rem', color: 'var(--ink-charcoal)', textAlign: 'left' }}>
              <thead>
                <tr style={{ background: 'rgba(24,25,24,0.04)', borderBottom: '1px solid var(--border-hairline)', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ink-muted)' }}>
                  <th style={{ padding: '9px 12px', width: '18%' }}>Pilar</th>
                  <th style={{ padding: '9px 10px', width: '18%' }}>Kondisi Saat Ini</th>
                  <th style={{ padding: '9px 10px', width: '12%' }}>Prioritas</th>
                  <th style={{ padding: '9px 12px', width: '30%' }}>Aksi Pemerintah</th>
                  <th style={{ padding: '9px 12px', width: '22%' }}>Kewenangan &amp; Target 2025</th>
                </tr>
              </thead>
              <tbody>
                {playbook.map(item => {
                  const pColor = item.status === 'high'
                    ? { fg: '#B42318', bg: '#FEE4E2', bar: '#EF4444' }
                    : item.status === 'mid'
                    ? { fg: '#B45309', bg: '#FEF3C7', bar: '#F59E0B' }
                    : { fg: '#15803D', bg: '#DCFCE7', bar: '#22C55E' };
                  const iconKey = item.pillar.includes('Akomodasi')
                    ? 'Hotel Bintang'
                    : item.pillar.includes('Kesehatan')
                    ? 'Klinik Pratama'
                    : item.pillar;
                  return (
                    <tr key={item.id} style={{ borderBottom: '1px solid rgba(24,25,24,0.07)', borderLeft: `4px solid ${pColor.bar}`, verticalAlign: 'top' }}>
                      <td style={{ padding: '9px 12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, color: '#181918' }}>
                          <InfraIcon nameOrKey={iconKey} size={15} color={pColor.fg} />
                          <span>{item.pillar}</span>
                        </div>
                      </td>
                      <td style={{ padding: '9px 10px' }}>
                        <div className="num" style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {(item.metricPills || [{ iconKey, text: item.metricSummary }]).map((pill, idx) => (
                            <span
                              key={idx}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                fontSize: '0.73rem',
                                fontWeight: 700,
                                color: '#181918',
                                background: 'rgba(24,25,24,0.06)',
                                padding: '4px 9px',
                                borderRadius: 999,
                                lineHeight: 1.25
                              }}
                            >
                              <InfraIcon nameOrKey={pill.iconKey} size={12} color={pColor.fg} />
                              <span>{pill.text}</span>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td style={{ padding: '9px 10px' }}>
                        <span style={{ display: 'inline-block', fontSize: '0.69rem', fontWeight: 700, padding: '3px 9px', borderRadius: 999, background: pColor.bg, color: pColor.fg, whiteSpace: 'nowrap' }}>
                          {item.statusLabel}
                        </span>
                      </td>
                      <td style={{ padding: '9px 12px', lineHeight: 1.42 }}>
                        <div style={{ fontWeight: 600, color: '#181918', marginBottom: 2 }}>{item.headline}</div>
                        <div style={{ color: 'var(--ink-muted)' }}>{item.action}</div>
                      </td>
                      <td style={{ padding: '9px 12px', fontSize: '0.72rem', lineHeight: 1.4, color: 'var(--ink-muted)' }}>
                        <div><strong style={{ color: '#181918' }}>Kewenangan:</strong> {item.agency}</div>
                        <div style={{ marginTop: 2 }}><strong style={{ color: '#181918' }}>Target:</strong> {item.target}</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      )}
    </section>
  );
}
