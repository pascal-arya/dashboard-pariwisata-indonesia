import React, { useMemo, useState } from 'react';
import { calcInfraComparison, fmtDec, fmtRpShort } from '../utils/analytics.js';
import { getInfraCategory, renderInfraSvgPaths } from './InfraIcon.jsx';

const TOP_5_INFRA = [
  { key: 'Jumlah Akomodasi yang Tersedia pada Hotel Bintang', name: 'Hotel Bintang' },
  { key: 'Jumlah Klinik Pratama', name: 'Klinik Pratama' },
  { key: 'Jumlah Akomodasi yang Tersedia pada Hotel Nonbintang', name: 'Hotel Nonbintang' },
  { key: 'Jumlah Rumah Makan dan Restoran', name: 'Rumah Makan & Restoran' },
  { key: 'Panjang Jalan (km)', name: 'Panjang Jalan (km)' }
];

export default function Page1Overview({ data, onGoExplore, onGoPolicy, onOpenMethod }) {
  const [infoOpen, setInfoOpen] = useState(false);

  const ms = data.model_summary;
  const ws = data.wasted_summary;

  const infraRows = useMemo(
    () => calcInfraComparison(data.regions, TOP_5_INFRA),
    [data]
  );

  const hotelRow = infraRows.find(r => r.name === 'Hotel Bintang') || { k: 1, m: 1 };
  const hotelMult = hotelRow.k > 0 ? hotelRow.m / hotelRow.k : 0;
  const wastedHighPot = ws.clusters_wasted.find(c => c.klaster.includes('Potensi Tinggi'));

  const findings = [
    {
      id: 'wasted',
      title: `${wastedHighPot ? fmtRpShort(wastedHighPot.wasted_potential_rp) : 'Triliunan Rupiah'} Peluang Ekonomi Tertahan di ${wastedHighPot?.jumlah_daerah ?? 9} Daerah Wisata Alam`,
      summary: 'Daerah dengan ratusan ODTW masih tertahan karena fasilitas pendukung belum siap.',
      detail: 'Pangandaran, Garut, Kab. Tasikmalaya, Cianjur, Kuningan, Subang, Bogor, Sukabumi, dan Bandung Barat memiliki ratusan ODTW, tapi nilai ekonominya belum tergarap karena fasilitas pendukungnya belum siap.',
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="m8 3 4 8 5-5 5 15H2L8 3z" /></svg>
    },
    {
      id: 'hotel',
      title: `Hotel Bintang Melipatgandakan Potensi Kunjungan hingga ${fmtDec(hotelMult, 1)}×`,
      summary: `Rata-rata ${fmtDec(hotelRow.m, 2)} jt vs ${fmtDec(hotelRow.k, 2)} jt wisatawan pada daerah minim akomodasi.`,
      detail: (
        <>
          Daerah dengan hotel bintang yang memadai menarik rata-rata <strong>{fmtDec(hotelRow.m, 2)} juta</strong> wisatawan dibanding daerah yang akomodasinya masih minim, hanya menarik rata-rata <strong>{fmtDec(hotelRow.k, 2)} juta</strong> wisatawan.
        </>
      ),
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18" /><path d="M5 21V7l8-4v18" /><path d="M19 21V11l-6-4" /></svg>
    },
    {
      id: 'health',
      title: 'Infrastruktur Kesehatan dan Kebersihan Menentukan Kepercayaan Wisatawan',
      summary: 'Klinik Pratama berkorelasi tertinggi (r = +0,72); pengolahan sampah masih di bawah 10%.',
      detail: (
        <>
          Wisatawan cenderung memilih daerah dengan kesiapan layanan kesehatan yang memadai, terlihat dari Klinik Pratama yang memiliki korelasi tertinggi dengan kunjungan (r = +0,72). Namun dari sisi kebersihan lingkungan, pengolahan sampah di banyak sentra wisata alam masih di bawah 10%, sehingga berisiko menurunkan kenyamanan dan minat kunjungan ulang.
        </>
      ),
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" /></svg>
    }
  ];

  return (
    <section>
      <div className="action-banner p1-banner-deep">
        <div className="action-banner-left">
          <span className="action-step">01 | Urgensi 2025</span>
          <div className="action-title-txt">
            {fmtRpShort(ws.wasted_potential_rp)} potensi ekonomi wisata Jawa Barat terlewat begitu saja di 2025. Hal ini bukan karena Jawa Barat adalah daerah dengan tempat wisata yang sedikit dan tidak menarik, tetapi karena infrastruktur pendukung wisata belum siap menyambut wisatawan nusantara dan mancanegara.
          </div>
        </div>
        <button type="button" className="btn-primary" onClick={onGoPolicy}>
          Tentukan Prioritas Anggaran &rarr;
        </button>
      </div>

      {/* 4 KPI Bersih dalam 1 Baris */}
      <div className="p1-kpi-row">
        <div className="p1-kpi-card kpi-pebble">
          <div className="p1-kpi-lbl">Realisasi Kunjungan 2025</div>
          <div className="p1-kpi-val">{fmtDec(ms.realisasi_total / 1e6, 2)} Juta</div>
          <div className="p1-kpi-sub">Wisatawan tercatat di {ms.n_regions} Kab/Kota di Jawa Barat</div>
        </div>

        <div className="p1-kpi-card highlight">
          <div className="p1-kpi-lbl">
            <span>Kunjungan yang Terlewat</span>
            <span className="info-wrap" onMouseLeave={() => setInfoOpen(false)}>
              <button type="button" className="info-btn" onClick={() => setInfoOpen(v => !v)} aria-label="Penjelasan potensi model">i</button>
              {infoOpen && (
                <div className="info-pop">
                  <strong>Estimasi Model Infrastruktur ({ms.n_regions} Daerah):</strong><br />
                  Tambahan kunjungan jika daerah yang masih di bawah kapasitas {ms.n_variables} indikatornya mampu mengejar prediksi model (<strong>+{fmtDec(ms.potensi_gap_total / 1e6, 2)} jt</strong>, R&sup2; = {fmtDec(ms.r2_pct, 1)}%).
                  <br />
                  <button type="button" className="info-pop-link" onClick={() => { setInfoOpen(false); onOpenMethod(); }}>
                    Buka rincian metodologi &rarr;
                  </button>
                </div>
              )}
            </span>
          </div>
          <div className="p1-kpi-val">+{fmtDec(ms.potensi_gap_total / 1e6, 2)} Juta</div>
          <div className="p1-kpi-sub">+{fmtDec(ms.potensi_gap_pct, 1)}% peningkatan kunjungan wisatawan jika kapasitas infrastruktur terpenuhi</div>
        </div>

        <div className="p1-kpi-card kpi-pebble">
          <div className="p1-kpi-lbl">Nilai Ekonomi Aktual</div>
          <div className="p1-kpi-val">{fmtRpShort(ws.valuasi_aktual_rp)}</div>
          <div className="p1-kpi-sub">Pengeluaran aktual wisatawan di {ws.coverage_count} Kab/Kota di Jawa Barat</div>
        </div>

        <div className="p1-kpi-card highlight">
          <div className="p1-kpi-lbl">Potensi Ekonomi yang Bisa Diraih</div>
          <div className="p1-kpi-val">{fmtRpShort(ws.wasted_potential_rp)}</div>
          <div className="p1-kpi-sub">
            {wastedHighPot ? `${fmtRpShort(wastedHighPot.wasted_potential_rp)} berasal dari ${wastedHighPot.jumlah_daerah} daerah dengan daya tarik wisata tinggi` : 'Nilai ekonomi wisata yang belum tergarap'}
          </div>
        </div>
      </div>

      {/* 2 Kolom Cerita Utama */}
      <div className="p1-story-grid">
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card-header">
            <div>
              <div className="card-title">Banyak Destinasi Belum Tentu Ramai Pengunjung</div>
              <div className="card-sub">Data dari {ms.n_regions} kab/kota di Jawa Barat menunjukkan fasilitas pendukung jauh lebih menentukan daripada jumlah tempat wisata.</div>
            </div>
          </div>

          <div className="p1-paradox-split" style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 0.85fr) minmax(0, 1.25fr)', gap: 14, alignItems: 'stretch', flex: 1 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
              <div className="p1-paradox-box" style={{ flex: 1, alignItems: 'center' }}>
                <div className="p1-paradox-num num" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1, flexShrink: 0 }}>
                  <span>{ms.paradox_hl_count}</span>
                  <span style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--ink-muted)', marginTop: 3 }}>Kab/Kota</span>
                </div>
                <div className="p1-paradox-txt">
                  <strong>Kaya destinasi, tapi sepi pengunjung.</strong><br />
                  Mempunyai &ge;{ms.med_odtw} destinasi wisata, tapi angka kunjungan tertahan di bawah {fmtDec(ms.med_y / 1e6, 2)} juta.
                </div>
              </div>
              <div className="p1-paradox-box" style={{ flex: 1, alignItems: 'center' }}>
                <div className="p1-paradox-num num" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1, flexShrink: 0 }}>
                  <span>{ms.paradox_lh_count}</span>
                  <span style={{ fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--ink-muted)', marginTop: 3 }}>Kab/Kota</span>
                </div>
                <div className="p1-paradox-txt">
                  <strong>Pilihan destinasi terbatas, namun infrastruktur siap.</strong><br />
                  Unggul karena akses cepat, kesiapan hotel, kuliner, dan wisata harian (<em>day-trip</em>).
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
            <div>
              <div className="card-title" style={{ fontSize: '0.86rem' }}>
                5 Infrastruktur yang Membedakan Daerah Sepi vs Ramai
              </div>
              <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.86)' }}>
                Rata-rata kunjungan 2025 (juta wisatawan)
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: '0.72rem', color: '#FFFFFF' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: 'rgba(255,255,255,0.46)', display: 'inline-block' }} />
                Di Bawah Median
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: '#FFFFFF', display: 'inline-block' }} />
                Di Atas Median
              </span>
            </div>
          </div>

          <svg viewBox="0 0 560 245" style={{ width: '100%', flex: 1, maxHeight: 270, display: 'block' }} aria-label="Grafik batang vertikal perbandingan 5 infrastruktur di bawah vs di atas median">
            {(() => {
              const maxV = Math.max(4.5, Math.ceil(Math.max(...infraRows.flatMap(r => [r.k, r.m]), 1) * 10) / 10);
              const baseY = 172;
              const barHMax = 122;
              const barW = 28;
              const barGap = 7;
              const colW = 560 / (infraRows.length || 1);

              const shortLabel = {
                'Hotel Bintang': ['Hotel', 'Bintang'],
                'Klinik Pratama': ['Klinik', 'Pratama'],
                'Hotel Nonbintang': ['Hotel', 'Nonbintang'],
                'Rumah Makan & Restoran': ['Rumah Makan', '& Restoran'],
                'Panjang Jalan (km)': ['Panjang', 'Jalan (km)']
              };

              const renderIcon = (name, cx, y) => (
                <g
                  transform={`translate(${cx - 10}, ${y}) scale(0.85)`}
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
                  {/* Baseline */}
                  <line x1={12} y1={baseY} x2={548} y2={baseY} stroke="rgba(255,255,255,0.34)" strokeWidth="1.4" />

                  {infraRows.map((r, i) => {
                    const cx = colW * i + colW / 2;
                    const xK = cx - barW - barGap / 2;
                    const xM = cx + barGap / 2;
                    const hK = Math.max(8, (r.k / maxV) * barHMax);
                    const hM = Math.max(8, (r.m / maxV) * barHMax);
                    const yK = baseY - hK;
                    const yM = baseY - hM;
                    const lift = r.k > 0 ? Math.round(((r.m - r.k) / r.k) * 100) : 0;
                    const lines = shortLabel[r.name] || [r.name];

                    return (
                      <g key={r.name}>
                        {/* Lift Badge at Top */}
                        <rect x={cx - 28} y={2} width={56} height={21} rx={10.5} fill="rgba(255,255,255,0.95)" />
                        <text x={cx} y={16.5} textAnchor="middle" fontSize="13" fontWeight="800" fill="#181918">
                          {lift > 0 ? `+${lift}%` : `${lift}%`}
                        </text>

                        {/* Bar Kurang (< Median) */}
                        <rect x={xK} y={yK} width={barW} height={hK} rx={5} fill="rgba(255,255,255,0.46)" />
                        <text x={xK + barW / 2} y={yK - 5} textAnchor="middle" fontSize="12" fontWeight="700" fill="rgba(255,255,255,0.94)">
                          {fmtDec(r.k, 2)}
                        </text>

                        {/* Bar Mapan (>= Median) */}
                        <rect x={xM} y={yM} width={barW} height={hM} rx={5} fill="#FFFFFF" />
                        <text x={xM + barW / 2} y={yM - 5} textAnchor="middle" fontSize="12.5" fontWeight="800" fill="#FFFFFF">
                          {fmtDec(r.m, 2)}
                        </text>

                        {/* Icon + Label */}
                        {renderIcon(r.name, cx, baseY + 6)}
                        {lines.map((ln, li) => (
                          <text
                            key={ln}
                            x={cx}
                            y={baseY + 38 + li * 15}
                            textAnchor="middle"
                            fontSize="13.5"
                            fontWeight="700"
                            fill="#FFFFFF"
                            style={{ textShadow: '0 1px 2px rgba(24,25,24,0.35)' }}
                          >
                            {ln}
                          </text>
                        ))}
                      </g>
                    );
                  })}
                </>
              );
            })()}
          </svg>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">3 Fakta Dasar Evaluasi Kebijakan</div>
              <div className="card-sub">Ringkasan bukti data untuk mengarahkan belanja APBD dan investasi daerah</div>
            </div>
          </div>

          <div className="p1-finding-list">
            {findings.map(f => (
              <div className="p1-finding-item" key={f.id} style={{ alignItems: 'center' }}>
                <div className="p1-finding-ico">{f.icon}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="p1-finding-title">{f.title}</div>
                  <div className="p1-finding-desc">
                    {f.summary}
                  </div>
                </div>
                <button
                  type="button"
                  title="Lihat bukti di Eksplorasi"
                  aria-label={`Lihat bukti ${f.title} di Eksplorasi`}
                  onClick={() => onGoExplore(f.id)}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 999,
                    border: 'none',
                    background: '#181918',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    cursor: 'pointer',
                    boxShadow: '0 3px 8px rgba(24,25,24,0.16)',
                    transition: 'transform 140ms ease'
                  }}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M7 17 17 7" />
                    <path d="M7 7h10v10" />
                  </svg>
                </button>
              </div>
            ))}
          </div>

          <div className="p1-cta-row">
            <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={onGoPolicy}>
              Lihat Peta Aksi Pemprov &rarr;
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
