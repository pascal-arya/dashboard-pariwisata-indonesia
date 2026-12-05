import React, { useMemo, useState } from 'react';
import { calcInfraComparison, fmtDec } from '../utils/analytics.js';

const P1_INFRA_ITEMS = [
  { key: 'Jumlah Akomodasi yang Tersedia pada Hotel Bintang', name: 'Hotel Bintang' },
  { key: 'Jumlah Klinik Pratama', name: 'Klinik Pratama' },
  { key: 'Jumlah Akomodasi yang Tersedia pada Hotel Nonbintang', name: 'Akomodasi Nonbintang' },
  { key: 'Jumlah Rumah Sakit Umum', name: 'Rumah Sakit Umum' },
  { key: 'Jumlah Posyandu', name: 'Posyandu' },
  { key: 'Jumlah Kamar yang Tersedia pada Hotel Nonbintang', name: 'Kamar Hotel Nonbintang' },
  { key: 'Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)', name: 'Potensi ODTW' },
  { key: 'Jumlah Rumah Sakit Khusus', name: 'Rumah Sakit Khusus' }
];

export default function Page1Overview({ data, onGoExplore, onOpenMethod }) {
  const [infoOpen, setInfoOpen] = useState(false);

  const infraRows = useMemo(
    () => calcInfraComparison(data.regions, P1_INFRA_ITEMS),
    [data]
  );

  return (
    <section>
      <div className="action-banner">
        <span className="action-step">01 &bull; Masalah Utama</span>
        <div className="action-title-txt">
          Jawa Barat kehilangan 14,77 juta (+21,8%) potensi wisatawan&mdash;menambah objek wisata saja tidak cukup tanpa infrastruktur.
        </div>
      </div>

      <div className="p1-grid">
        <div className="p1-left">
          <div className="p1-mid-row">
            <div className="p1-potential-card">
              <div style={{ fontSize: '0.95rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span>Potensi Belum Tergarap</span>
                <span className="info-wrap" onMouseEnter={() => setInfoOpen(true)} onMouseLeave={() => setInfoOpen(false)}>
                  <button type="button" className="info-btn" onClick={() => setInfoOpen(true)} onBlur={() => setInfoOpen(false)} aria-label="Penjelasan Potensi Optimal">i</button>
                  {infoOpen && (
                    <div className="info-pop prio-pop">
                      <strong>Apa arti angka ini?</strong><br />
                      Estimasi tambahan kunjungan jika daerah yang realisasinya masih di bawah kapasitas profil infrastrukturnya berhasil mencapai potensi model (<strong>+14,77 jt</strong> dari 24 daerah).<br /><br />
                      <span style={{ color: '#d4d4d8', fontSize: '0.67rem' }}>Metode: Regresi 4 Dimensi (PCR, R&sup2; = 38,7%, p = 0,045).</span><br />
                      <button type="button" className="info-pop-link" onClick={() => { setInfoOpen(false); onOpenMethod(); }}>
                        Lihat rincian metodologi &rarr;
                      </button>
                    </div>
                  )}
                </span>
              </div>
              <div className="p1-stat-stack">
                <div className="p1-stat-box obsidian">
                  <div className="p1-stat-lbl">Realisasi 2025 (24 Daerah)</div>
                  <div className="p1-stat-val">67,80 Juta</div>
                  <div className="p1-stat-sub">Total wisatawan Nusantara &amp; Mancanegara</div>
                </div>
                <div className="p1-stat-box accent">
                  <div className="p1-stat-lbl">Potensi Optimal (Estimasi Model)</div>
                  <div className="p1-stat-val">82,57 Juta</div>
                  <div className="p1-stat-sub">Selisih +14,77 Juta &bull; +21,8% belum tergarap</div>
                </div>
              </div>
              <button type="button" className="p1-meta-link" onClick={onOpenMethod}>
                Cakupan: 24 dari 27 Kab/Kota (3 wilayah NA) &rsaquo;
              </button>
            </div>

            <div className="p1-paradox-card">
              <div className="p1-paradox-title">Meningkatkan tempat wisata tidak cukup!</div>
              <div className="p1-paradox-row">
                <div className="p1-paradox-num">4</div>
                <div className="p1-paradox-txt">Daerah punya <strong>banyak lokasi ODTW</strong> (&ge;27), tapi kunjungan wisatawan masih sedikit (&lt;1,82 jt)</div>
              </div>
              <div className="p1-paradox-row">
                <div className="p1-paradox-num">4</div>
                <div className="p1-paradox-txt">Daerah meraih <strong>wisatawan lebih banyak</strong> (&ge;1,82 jt) meski lokasi ODTW sedikit (&lt;27)</div>
              </div>
              <div className="p1-paradox-foot">Perlu ditopang infrastruktur akomodasi &amp; fasilitas pendukung</div>
            </div>
          </div>

          <div className="p1-infra-card">
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <div className="p1-infra-lead">Daerah dengan infrastruktur mapan mencatat kunjungan jauh lebih tinggi</div>
                <div className="p1-infra-sub">
                  Angka di samping membandingkan <strong>rata-rata wisatawan 2025 (juta)</strong> pada daerah dengan fasilitas di bawah nilai tengah (<strong>Kurang</strong>) vs di atas/sama dengan nilai tengah (<strong>Mapan</strong>).
                </div>
              </div>
              <div style={{ background: 'var(--surface-2)', borderRadius: 12, padding: '11px 13px', fontSize: '0.76rem', lineHeight: 1.44, color: 'var(--text)' }}>
                Selisih kunjungan terbesar muncul pada ketersediaan <strong style={{ color: 'var(--accent)' }}>Hotel Bintang (+172%)</strong>, jauh melampaui selisih pada jumlah <strong>Potensi ODTW (+42%)</strong>.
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
                  <div className="p1-insight-title">Paradoks ODTW vs Kunjungan</div>
                  <div className="p1-insight-desc">Jumlah objek wisata (ODTW) saja tidak berpengaruh nyata secara statistik terhadap ramainya kunjungan. Daerah kaya wisata alam seperti Garut belum maksimal tanpa dukungan hotel bintang.</div>
                </div>
              </div>
              <div className="p1-insight-item">
                <div className="p1-insight-ico">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></svg>
                </div>
                <div>
                  <div className="p1-insight-title">Efek Day-Trip Penyangga Jabodetabek</div>
                  <div className="p1-insight-desc">Karawang (7,11 jt) dan Kota Bogor (7,05 jt) memimpin kunjungan lewat wisatawan harian tanpa menginap lama di hotel.</div>
                </div>
              </div>
              <div className="p1-insight-item">
                <div className="p1-insight-ico">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18" /><path d="M5 21V7l8-4v18" /><path d="M19 21V11l-6-4" /><path d="M9 9v.01" /><path d="M9 12v.01" /><path d="M9 15v.01" /><path d="M9 18v.01" /></svg>
                </div>
                <div>
                  <div className="p1-insight-title">Kesenjangan Akomodasi Bintang</div>
                  <div className="p1-insight-desc">Daerah dengan Hotel Bintang mapan menarik rata-rata <strong>4,13 juta</strong> wisatawan&mdash;hampir <strong>3&times; lipat</strong> daerah yang kurang (1,52 juta).</div>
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
