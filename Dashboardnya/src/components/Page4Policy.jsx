import React, { useMemo, useState } from 'react';
import { calcRegionGap, fmtDec, fmtInt, fmtRpShort } from '../utils/analytics.js';
import {
  QUADRANT_META,
  buildPolicyBriefText,
  classifyPolicyQuadrant,
  computeAllReadiness,
  findRoleModel,
  generatePolicyPlaybook
} from '../utils/policyEngine.js';

export default function Page4Policy({ data, selectedRegion, onSelectRegion }) {
  const [yMode, setYMode] = useState('wasted');
  const [quadFilter, setQuadFilter] = useState('ALL');
  const [copied, setCopied] = useState(false);
  const [matTip, setMatTip] = useState(null);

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

  const handleCopyBrief = async () => {
    const text = buildPolicyBriefText(activeReg, playbook, roleModel, activeClassified.q);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  // Matrix SVG Geometry
  const xMin = 15, xMax = 95;
  const yVals = classifiedList.map(c => c.q.yVal);
  const yMaxRaw = Math.max(...yVals, yMode === 'wasted' ? 1e12 : 1e6);
  const yMax = yMaxRaw * 1.12;
  const medX = activeClassified.q.medReadiness;
  const cutY = activeClassified.q.yCut;

  const pad = { l: 56, r: 22, t: 24, b: 40 };
  const pW = 560 - pad.l - pad.r;
  const pH = 320 - pad.t - pad.b;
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
          <span className="action-step">04 &bull; Keputusan Kebijakan</span>
          <div className="action-title-txt">
            Peta arah anggaran 2025: {quickWinCount} daerah siap dipanen cepat (<em>Quick Wins</em>) dan {structCount} daerah membutuhkan paket pembangunan lintas dinas (<em>Prioritas APBD</em>).
          </div>
        </div>
      </div>

      {/* Bagian 1: Matriks Prioritas Investasi 2x2 */}
      <div className="p4-matrix-grid">
        <div className="card">
          <div className="card-header" style={{ flexWrap: 'wrap' }}>
            <div>
              <div className="card-title">Matriks Prioritas Anggaran Provinsi (2025)</div>
              <div className="card-sub">
                Kesiapan 5 pilar infrastruktur (sumbu X) vs {yMode === 'wasted' ? 'Wasted Value Rp (sumbu Y)' : 'Gap Kunjungan Model (sumbu Y)'} &bull; Klik titik untuk membuka playbook daerah
              </div>
            </div>
            <div style={{ display: 'inline-flex', gap: 4 }}>
              <button type="button" className={`btn-pill ${yMode === 'wasted' ? 'active' : ''}`} onClick={() => setYMode('wasted')}>Wasted (Rp)</button>
              <button type="button" className={`btn-pill ${yMode === 'model' ? 'active' : ''}`} onClick={() => setYMode('model')}>Gap Kunjungan (Jt)</button>
            </div>
          </div>

          <div className="svg-wrap" onMouseLeave={() => setMatTip(null)}>
            <svg viewBox="0 0 560 320" style={{ width: '100%', maxHeight: 270, display: 'block' }}>
              {/* Quadrant backgrounds */}
              <rect x={pad.l} y={pad.t} width={xCut - pad.l} height={yCutPx - pad.t} fill="rgba(201, 139, 128, 0.16)" />
              <rect x={xCut} y={pad.t} width={pad.l + pW - xCut} height={yCutPx - pad.t} fill="rgba(200, 213, 187, 0.35)" />
              <rect x={pad.l} y={yCutPx} width={xCut - pad.l} height={pad.t + pH - yCutPx} fill="rgba(229, 229, 229, 0.45)" />
              <rect x={xCut} y={yCutPx} width={pad.l + pW - xCut} height={pad.t + pH - yCutPx} fill="rgba(143, 163, 179, 0.18)" />

              <text x={pad.l + 8} y={pad.t + 16} fontSize="10.5" fontWeight="500" fill="#1C1C1C">Prioritas APBD (Struktural)</text>
              <text x={pad.l + pW - 8} y={pad.t + 16} textAnchor="end" fontSize="10.5" fontWeight="500" fill="#1C1C1C">Quick Wins (Siap Dipanen)</text>
              <text x={pad.l + 8} y={pad.t + pH - 8} fontSize="10.5" fontWeight="400" fill="rgba(28,28,28,0.6)">Pengembangan Bertahap</text>
              <text x={pad.l + pW - 8} y={pad.t + pH - 8} textAnchor="end" fontSize="10.5" fontWeight="400" fill="rgba(28,28,28,0.6)">Skalakan Kualitas</text>

              <line x1={xCut} y1={pad.t} x2={xCut} y2={pad.t + pH} stroke="#DCDDDB" strokeDasharray="4 4" strokeWidth="1.2" />
              <line x1={pad.l} y1={yCutPx} x2={pad.l + pW} y2={yCutPx} stroke="#DCDDDB" strokeDasharray="4 4" strokeWidth="1.2" />

              <text x={pad.l + pW / 2} y={310} textAnchor="middle" fontSize="11" fontWeight="400" fill="rgba(28,28,28,0.6)">
                Skor Kesiapan Infrastruktur 2025 (0&ndash;100)
              </text>
              <text x={14} y={pad.t + pH / 2} textAnchor="middle" fontSize="11" fontWeight="400" fill="rgba(28,28,28,0.6)" transform={`rotate(-90 14 ${pad.t + pH / 2})`}>
                {yMode === 'wasted' ? 'Wasted Value (Rp)' : 'Gap Kunjungan Model'}
              </text>

              {classifiedList.map(({ reg, q }) => {
                const isSel = reg.name === activeReg.name;
                const isDim = quadFilter !== 'ALL' && q.id !== quadFilter;
                return (
                  <circle
                    key={reg.name}
                    cx={sx(q.readiness)}
                    cy={sy(q.yVal)}
                    r={isSel ? 8.5 : 5.8}
                    fill={q.dot || q.color}
                    stroke={isSel ? '#1C1C1C' : '#FFFFFF'}
                    strokeWidth={isSel ? 2.5 : 1.5}
                    opacity={isDim ? 0.2 : 1}
                    style={{ cursor: 'pointer' }}
                    onClick={() => onSelectRegion(reg.name)}
                    onMouseEnter={() => setMatTip({ reg, q })}
                  />
                );
              })}
            </svg>
            {matTip && (
              <div className="tooltip" style={{ left: 10, top: 10 }}>
                <strong>{matTip.reg.name}</strong> ({matTip.q.label})<br />
                Skor Kesiapan: <strong>{matTip.q.readiness}/100</strong><br />
                {yMode === 'wasted' ? 'Wasted Value' : 'Gap Kunjungan'}:{' '}
                <strong>{yMode === 'wasted' ? fmtRpShort(matTip.q.yVal) : `+${fmtDec(matTip.q.yVal / 1e6, 2)} jt`}</strong>
              </div>
            )}
          </div>
        </div>

        {/* Daftar Kuadran Interaktif */}
        <div className="card">
          <div className="card-header" style={{ marginBottom: 8 }}>
            <div>
              <div className="card-title">Daftar Daerah Target Intervensi</div>
              <div className="card-sub">Pilih kuadran untuk memfokuskan alokasi program</div>
            </div>
          </div>

          <div className="city-chips">
            {[
              { id: 'ALL', label: 'Semua' },
              { id: 'quick_win', label: 'Quick Wins' },
              { id: 'structural', label: 'Prioritas APBD' },
              { id: 'scale', label: 'Skalakan Kualitas' },
              { id: 'develop', label: 'Bertahap' }
            ].map(f => (
              <button
                key={f.id}
                type="button"
                className={`city-chip ${quadFilter === f.id ? 'selected' : ''}`}
                onClick={() => setQuadFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="p4-quad-list">
            {filteredList.map(({ reg, q }) => (
              <button
                key={reg.name}
                type="button"
                className={`p4-quad-row ${reg.name === activeReg.name ? 'active' : ''}`}
                onClick={() => onSelectRegion(reg.name)}
              >
                <div>
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text)' }}>{reg.name}</div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Kesiapan {q.readiness}/100 &bull; {q.label}
                  </div>
                </div>
                <div className="num" style={{ fontSize: '0.8rem', fontWeight: 700, color: q.yVal > 0 ? 'var(--crit)' : 'var(--good)' }}>
                  {yMode === 'wasted'
                    ? (q.yVal > 0 ? fmtRpShort(q.yVal) : 'Optimal')
                    : (q.yVal > 0 ? `+${fmtDec(q.yVal / 1e6, 2)} jt` : 'Optimal')}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Bagian 2: Playbook Aksi Pemerintah 5 Pilar */}
      <div className="card">
        <div className="p4-playbook-hdr">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '1.22rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
                Playbook Aksi Pemerintah: {activeReg.name}
              </h2>
              <span
                className="status-pill"
                style={{ background: activeClassified.q.bg, color: activeClassified.q.color }}
              >
                {activeClassified.q.label} &bull; Skor Kesiapan {activeClassified.q.readiness}/100
              </span>
            </div>
            <div className="card-sub" style={{ marginTop: 4 }}>
              {activeClassified.q.shortDesc} &bull; {fmtInt(activeReg.y_total)} wisatawan &bull;{' '}
              {(activeReg.wasted?.wasted_value_rp || 0) > 0
                ? `Wasted Value ${fmtRpShort(activeReg.wasted.wasted_value_rp)}`
                : `Gap Model +${fmtDec(calcRegionGap(activeReg, data.model_summary) / 1e6, 2)} jt`}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <select
              className="select-clean"
              value={activeReg.name}
              onChange={e => onSelectRegion(e.target.value)}
              aria-label="Pilih daerah untuk playbook"
            >
              {data.regions.map(r => (
                <option key={r.name} value={r.name}>{r.name}</option>
              ))}
            </select>
            <button
              type="button"
              className={`btn-secondary ${copied ? 'copied' : ''}`}
              onClick={handleCopyBrief}
            >
              {copied ? 'Ringkasan Tersalin ✓' : 'Salin Ringkasan Kebijakan'}
            </button>
          </div>
        </div>

        {/* Role Model Benchmark */}
        <div className="p4-rolemodel-box">
          <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text)' }}>
            {roleModel.isTopPerformer ? 'Posisi Acuan Provinsi' : `Benchmark Daerah Acuan: ${roleModel.peer.name}`}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 3 }}>
            {roleModel.summary}
          </div>
          {!roleModel.isTopPerformer && (
            <div className="p4-rolemodel-stats">
              <div className="p4-rm-cell">
                <div className="p4-rm-lbl">Wisatawan 2025</div>
                <div className="p4-rm-val num">
                  {fmtDec(activeReg.y_total / 1e6, 2)} jt vs {fmtDec(roleModel.peer.y_total / 1e6, 2)} jt
                </div>
              </div>
              <div className="p4-rm-cell">
                <div className="p4-rm-lbl">Kamar Hotel Bintang</div>
                <div className="p4-rm-val num">
                  {fmtInt(activeReg.metrics['Jumlah Kamar yang Tersedia pada Hotel Bintang'].val)} vs {fmtInt(roleModel.peer.metrics['Jumlah Kamar yang Tersedia pada Hotel Bintang'].val)}
                </div>
              </div>
              <div className="p4-rm-cell">
                <div className="p4-rm-lbl">Rumah Makan &amp; Restoran</div>
                <div className="p4-rm-val num">
                  {fmtInt(activeReg.metrics['Jumlah Rumah Makan dan Restoran'].val)} vs {fmtInt(roleModel.peer.metrics['Jumlah Rumah Makan dan Restoran'].val)}
                </div>
              </div>
              <div className="p4-rm-cell">
                <div className="p4-rm-lbl">Sampah Terolah (CHSE)</div>
                <div className="p4-rm-val num">
                  {fmtDec(activeReg.extra?.sampah_terolah_pct ?? 0, 1)}% vs {fmtDec(roleModel.peer.extra?.sampah_terolah_pct ?? 0, 1)}%
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 5 Pilar Sequential Rows */}
        <div className="p4-pillar-list">
          {playbook.map(item => (
            <div className="p4-pillar-row" key={item.id}>
              <div>
                <span className={`status-pill ${item.status}`}>{item.statusLabel}</span>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text)', marginTop: 6 }}>
                  {item.pillar}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', marginTop: 2 }}>
                  {item.metricSummary}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text)' }}>{item.headline}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.5 }}>
                  <strong>Aksi Pemerintah:</strong> {item.action}
                </div>
              </div>

              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', background: 'var(--surface-2)', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--border)' }}>
                <div><strong>Kewenangan:</strong> {item.agency}</div>
                <div style={{ marginTop: 4 }}><strong>Target 2025:</strong> {item.target}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bagian 3: Sorotan Khusus Wilayah NA Berpotensi Besar */}
      {tasik && (
        <div className="p4-na-spotlight">
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
            <div>
              <span className="status-pill mid">Sorotan Wilayah Data Parsial (NA Model)</span>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, marginTop: 6 }}>
                Kabupaten Tasikmalaya &mdash; Wasted Value Terbesar ke-3 Se-Jabar ({fmtRpShort(tasik.wasted?.wasted_value_rp || 0)})
              </h3>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4, maxWidth: '80ch' }}>
                Kab. Tasikmalaya tidak masuk dalam model regresi 21 daerah karena data <strong>Hotel Bintang 2025 belum tercatat (NA)</strong>.
                Namun secara aktual memiliki <strong>{fmtInt(tasik.wasted?.jumlah_odtw || 110)} ODTW</strong> dengan kunjungan baru <strong>{fmtDec((tasik.wasted?.total_kunjungan || 0) / 1e6, 2)} juta</strong>,
                jaringan jalan <strong>{fmtInt(tasik.jalan_total_km || 0)} km</strong>, <strong>{fmtInt(tasik.rumah_makan || 0)} rumah makan</strong>, dan sampah terolah <strong>{fmtDec(tasik.sampah_terolah_pct || 0, 1)}%</strong>.
              </p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text)', marginTop: 6 }}>
                <strong>Langkah 0 Pemerintah:</strong> Lakukan pendataan &amp; sertifikasi akomodasi resmi bersama BPS/PHRI sekaligus penataan sentra kuliner di sekitar koridor ODTW agar potensi Rp 6,81 T ini terpetakan penuh dalam perencanaan APBD.
              </p>
            </div>
          </div>
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: '0.75rem', color: 'var(--text-subtle)' }}>
            <strong>5 Wilayah NA lainnya:</strong>{' '}
            {otherNas.map(n => `${n.name} (${n.wasted?.wasted_value_rp > 0 ? `Wasted ${fmtRpShort(n.wasted.wasted_value_rp)}` : 'Optimal'})`).join(' • ')}
          </div>
        </div>
      )}
    </section>
  );
}
