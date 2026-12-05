import React, { useMemo, useState } from 'react';
import { calcInfraComparison, fmtDec, fmtInt, fmtRpShort } from '../utils/analytics.js';

const P1_INFRA_ITEMS = [
  { key: 'Jumlah Akomodasi yang Tersedia pada Hotel Bintang', name: 'Hotel Bintang' },
  { key: 'Jumlah Klinik Pratama', name: 'Klinik Pratama' },
  { key: 'Jumlah Akomodasi yang Tersedia pada Hotel Nonbintang', name: 'Akomodasi Nonbintang' },
  { key: 'Jumlah Rumah Makan dan Restoran', name: 'Rumah Makan & Restoran' },
  { key: 'Panjang Jalan (km)', name: 'Panjang Jalan (km)' },
  { key: 'Jumlah Rumah Sakit Umum', name: 'Rumah Sakit Umum' },
  { key: 'Jumlah Posyandu', name: 'Posyandu' },
  { key: 'Jumlah Kamar yang Tersedia pada Hotel Nonbintang', name: 'Kamar Hotel Nonbintang' },
  { key: 'Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)', name: 'Potensi ODTW' },
  { key: 'Jumlah Rumah Sakit Khusus', name: 'Rumah Sakit Khusus' },
  { key: 'Risiko Kriminalitas (Crime Rate)', name: 'Risiko Kriminalitas' }
];

export default function Page1Overview({ data, onGoExplore, onOpenMethod }) {
  const [infoOpen, setInfoOpen] = useState(false);
  const [wastedInfoOpen, setWastedInfoOpen] = useState(false);

  const ms = data.model_summary;
  const ws = data.wasted_summary;

  const infraRows = useMemo(
    () => calcInfraComparison(data.regions, P1_INFRA_ITEMS),
    [data]
  );

  const hotelRow = infraRows.find(r => r.name === 'Hotel Bintang') || { k: 1, m: 1 };
  const odtwRow = infraRows.find(r => r.name === 'Potensi ODTW') || { k: 1, m: 1 };
  const hotelLiftPct = hotelRow.k > 0 ? Math.round(((hotelRow.m - hotelRow.k) / hotelRow.k) * 100) : 0;
  const odtwLiftPct = odtwRow.k > 0 ? Math.round(((odtwRow.m - odtwRow.k) / odtwRow.k) * 100) : 0;
  const hotelMult = hotelRow.k > 0 ? (hotelRow.m / hotelRow.k) : 0;
  const wastedHighPot = ws.clusters_wasted.find(c => c.klaster.includes('Potensi Tinggi'));

  return (
    <section>
      <div className="action-banner">
        <span className="action-step">01 &bull; Masalah Utama</span>
        <div className="action-title-txt">
          Jawa Barat kehilangan +{fmtDec(ms.potensi_gap_total / 1e6, 2)} juta (+{fmtDec(ms.potensi_gap_pct, 1)}%) potensi wisatawan &amp; {fmtRpShort(ws.wasted_potential_rp)} Wasted Value&mdash;menambah objek wisata saja tidak cukup tanpa infrastruktur.
        </div>
      </div>

      <div className="p1-grid">
        <div className="p1-left">
          <div className="p1-mid-row">
            <div className="p1-potential-card">
              <div style={{ fontSize: '0.95rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span>Potensi Belum Tergarap vs Wasted Value (2025)</span>
                <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                  <span className="info-wrap" onMouseEnter={() => setInfoOpen(true)} onMouseLeave={() => setInfoOpen(false)}>
                    <button type="button" className="info-btn" onClick={() => setInfoOpen(true)} onBlur={() => setInfoOpen(false)} aria-label="Penjelasan Potensi Optimal">i</button>
                    {infoOpen && (
                      <div className="info-pop prio-pop">
                        <strong>Potensi Model Infrastruktur ({ms.n_regions} Daerah):</strong><br />
                        Estimasi tambahan kunjungan jika daerah yang realisasinya di bawah kapasitas profil {ms.n_variables} indikatornya mencapai prediksi model (<strong>+{fmtDec(ms.potensi_gap_total / 1e6, 2)} jt</strong>).<br /><br />
                        <span style={{ color: '#d4d4d8', fontSize: '0.67rem' }}>Metode: Regresi 4 Dimensi (PCR, R&sup2; = {fmtDec(ms.r2_pct, 1)}%, p = {fmtDec(ms.p_value, 4)}).</span><br />
                        <button type="button" className="info-pop-link" onClick={() => { setInfoOpen(false); onOpenMethod(); }}>
                          Lihat rincian metodologi &rarr;
                        </button>
                      </div>
                    )}
                  </span>
                </span>
              </div>

              <div className="p1-dual-stack">
                <div className="p1-stat-stack">
                  <div className="p1-stat-box obsidian">
                    <div className="p1-stat-lbl">Realisasi ({ms.n_regions} Daerah Model)</div>
                    <div className="p1-stat-val">{fmtDec(ms.realisasi_total / 1e6, 2)} Juta</div>
                    <div className="p1-stat-sub">Total wisatawan Wisnus &amp; Wisman</div>
                  </div>
                  <div className="p1-stat-box accent">
                    <div className="p1-stat-lbl">Potensi Optimal (Model PCR)</div>
                    <div className="p1-stat-val">{fmtDec(ms.potensi_optimal_total / 1e6, 2)} Juta</div>
                    <div className="p1-stat-sub">Gap +{fmtDec(ms.potensi_gap_total / 1e6, 2)} Jt &bull; +{fmtDec(ms.potensi_gap_pct, 1)}% belum tergarap</div>
                  </div>
                </div>

                <div className="p1-stat-stack">
                  <div className="p1-stat-box slate">
                    <div className="p1-stat-lbl" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>Valuasi Aktual ({ws.coverage_count} Daerah)</span>
                      <span className="info-wrap" onMouseEnter={() => setWastedInfoOpen(true)} onMouseLeave={() => setWastedInfoOpen(false)}>
                        <button type="button" className="info-btn dark-inv" onClick={() => setWastedInfoOpen(true)} onBlur={() => setWastedInfoOpen(false)} aria-label="Asumsi Wasted Value">?</button>
                        {wastedInfoOpen && (
                          <div className="info-pop prio-pop" style={{ width: 270 }}>
                            <strong>Asumsi Wasted Value (27 Kab/Kota):</strong><br />
                            &bull; <strong>Pengeluaran BPS Wisnus Jabar 2025:</strong> Rp {fmtInt(ws.spend_per_visit_rp)}/kunjungan (Akomodasi Rp 569,8 rb + Makan/Minum Rp 483,5 rb + Cinderamata Rp 218,6 rb + Hiburan Rp 184,4 rb).<br />
                            &bull; <strong>Benchmark ODTW:</strong> {fmtInt(ws.benchmark_per_odtw)} kunjungan/ODTW (rata-rata Provinsi Jabar 2025).<br />
                            <button type="button" className="info-pop-link" onClick={() => { setWastedInfoOpen(false); onOpenMethod(); }}>
                              Detail asumsi &amp; sumber &rarr;
                            </button>
                          </div>
                        )}
                      </span>
                    </div>
                    <div className="p1-stat-val">{fmtRpShort(ws.valuasi_aktual_rp)}</div>
                    <div className="p1-stat-sub">Potensi Maksimal: {fmtRpShort(ws.potensi_valuasi_maks_rp)}</div>
                  </div>
                  <div className="p1-stat-box wasted">
                    <div className="p1-stat-lbl">Wasted Value 2025 ({ws.coverage_count} Daerah)</div>
                    <div className="p1-stat-val">{fmtRpShort(ws.wasted_potential_rp)}</div>
                    <div className="p1-stat-sub">
                      {wastedHighPot ? `${wastedHighPot.jumlah_daerah} daerah potensi tinggi: ${fmtRpShort(wastedHighPot.wasted_potential_rp)}` : 'Valuasi ODTW belum tergarap'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p1-assumption-note">
                <strong>Catatan Cakupan &amp; Asumsi:</strong> Model PCR memakai <strong>{ms.n_regions}/27 Kab/Kota</strong> (6 NA: Hotel Bintang &amp; Kriminalitas Polda Metro Jaya), sedangkan <strong>Wasted Value</strong> mencakup penuh <strong>{ws.coverage_count} Kab/Kota</strong> dengan asumsi belanja BPS Wisnus Jabar 2025 (<strong>Rp {fmtInt(ws.spend_per_visit_rp)}</strong>/kunjungan) &amp; benchmark <strong>{fmtInt(ws.benchmark_per_odtw)}</strong> kunjungan/ODTW.
              </div>

              <button type="button" className="p1-meta-link" onClick={onOpenMethod}>
                Rincian 6 wilayah NA &amp; Asumsi Wasted Value &rsaquo;
              </button>
            </div>

            <div className="p1-paradox-card">
              <div className="p1-paradox-title">Meningkatkan tempat wisata tidak cukup!</div>
              <div className="p1-paradox-row">
                <div className="p1-paradox-num">{ms.paradox_hl_count}</div>
                <div className="p1-paradox-txt">Daerah punya <strong>banyak lokasi ODTW</strong> (&ge;{ms.med_odtw}), tapi kunjungan wisatawan masih sedikit (&lt;{fmtDec(ms.med_y / 1e6, 2)} jt)</div>
              </div>
              <div className="p1-paradox-row">
                <div className="p1-paradox-num">{ms.paradox_lh_count}</div>
                <div className="p1-paradox-txt">Daerah meraih <strong>wisatawan lebih banyak</strong> (&ge;{fmtDec(ms.med_y / 1e6, 2)} jt) meski lokasi ODTW sedikit (&lt;{ms.med_odtw})</div>
              </div>
              <div className="p1-paradox-foot">Perlu ditopang infrastruktur akomodasi, kuliner &amp; fasilitas pendukung</div>
            </div>
          </div>

          <div className="p1-infra-card">
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div className="p1-infra-lead">Daerah dengan infrastruktur mapan mencatat kunjungan jauh lebih tinggi</div>
                <div className="p1-infra-sub">
                  Angka di samping membandingkan <strong>rata-rata wisatawan 2025 (juta)</strong> pada {ms.n_regions} daerah dengan fasilitas di bawah nilai tengah (<strong>Kurang</strong>) vs di atas/sama dengan nilai tengah (<strong>Mapan</strong>).
                </div>
              </div>
              <div style={{ background: 'var(--surface-2)', borderRadius: 12, padding: '11px 13px', fontSize: '0.76rem', lineHeight: 1.44, color: 'var(--text)' }}>
                Selisih kunjungan terbesar muncul pada ketersediaan <strong style={{ color: 'var(--accent)' }}>Hotel Bintang (+{hotelLiftPct}%)</strong>, jauh melampaui selisih pada jumlah <strong>Potensi ODTW (+{odtwLiftPct}%)</strong>.
              </div>
            </div>
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1.4fr', padding: '0 10px 3px', fontSize: '0.66rem', fontWeight: 800, color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                <span />
                <span style={{ textAlign: 'right' }}>Rata-rata Wisatawan (2025)</span>
              </div>
              <div className="p1-infra-row p1-infra-hdr">
                <span>Jenis Fasilitas</span>
                <span style={{ textAlign: 'right' }}>Kurang (&lt; Median)</span>
                <span style={{ textAlign: 'right' }}>Mapan (&ge; Median)</span>
              </div>
              <div className="p1-infra-scroll">
                {infraRows.map(r => (
                  <div className="p1-infra-row" key={r.name}>
                    <span style={{ fontWeight: 700 }}>{r.name}</span>
                    <span className="p1-val-kurang">{fmtDec(r.k, 2)} jt</span>
                    <span className="p1-val-mapan">{fmtDec(r.m, 2)} jt</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="p1-right">
          <div className="p1-insights-card">
            <div className="card-title" style={{ fontSize: '1.05rem', color: '#fff' }}>Temuan Kunci</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="p1-insight-item">
                <div className="p1-insight-ico">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m8 3 4 8 5-5 5 15H2L8 3z" /></svg>
                </div>
                <div>
                  <div className="p1-insight-title">Paradoks ODTW &amp; {fmtRpShort(ws.wasted_potential_rp)} Wasted Value</div>
                  <div className="p1-insight-desc">Banyaknya ODTW saja tidak menjamin ramainya kunjungan. {wastedHighPot ? `${wastedHighPot.jumlah_daerah} daerah berpotensi tinggi` : 'Daerah wisata alam'} menyumbang {wastedHighPot ? fmtRpShort(wastedHighPot.wasted_potential_rp) : 'mayoritas'} nilai ekonomi yang belum tergarap.</div>
                </div>
              </div>
              <div className="p1-insight-item">
                <div className="p1-insight-ico">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></svg>
                </div>
                <div>
                  <div className="p1-insight-title">Efek Day-Trip &amp; Penopang Kuliner</div>
                  <div className="p1-insight-desc">Karawang (7,11 jt) dan Kota Bogor (7,05 jt) memimpin kunjungan lewat wisatawan harian, sementara ketersediaan Rumah Makan &amp; Restoran turut memperkuat dimensi pendukung wisata.</div>
                </div>
              </div>
              <div className="p1-insight-item">
                <div className="p1-insight-ico">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18" /><path d="M5 21V7l8-4v18" /><path d="M19 21V11l-6-4" /><path d="M9 9v.01" /><path d="M9 12v.01" /><path d="M9 15v.01" /><path d="M9 18v.01" /></svg>
                </div>
                <div>
                  <div className="p1-insight-title">Kesenjangan Akomodasi Bintang</div>
                  <div className="p1-insight-desc">Daerah dengan Hotel Bintang mapan menarik rata-rata <strong>{fmtDec(hotelRow.m, 2)} juta</strong> wisatawan&mdash;sekitar <strong>{fmtDec(hotelMult, 1)}&times; lipat</strong> daerah yang kurang ({fmtDec(hotelRow.k, 2)} juta).</div>
                </div>
              </div>
            </div>
            <button type="button" className="p1-cta-btn" onClick={onGoExplore}>
              Lihat Pembuktian di Eksplorasi &rarr;
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
