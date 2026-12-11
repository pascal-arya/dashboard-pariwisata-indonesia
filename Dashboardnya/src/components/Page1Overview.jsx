import React, { useMemo, useState } from 'react';
import { calcInfraComparison, fmtDec, fmtInt, fmtRpShort } from '../utils/analytics.js';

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

  return (
    <section>
      <div className="action-banner">
        <div className="action-banner-left">
          <span className="action-step">01 &bull; Masalah Utama</span>
          <div className="action-title-txt">
            Jawa Barat kehilangan {fmtRpShort(ws.wasted_potential_rp)} potensi ekonomi wisata di 2025&mdash;menambah objek wisata saja tidak cukup tanpa infrastruktur siap.
          </div>
        </div>
        <button type="button" className="btn-primary" onClick={onGoPolicy}>
          Lihat Peta Aksi Pemerintah &rarr;
        </button>
      </div>

      {/* 4 KPI Bersih dalam 1 Baris */}
      <div className="p1-kpi-row">
        <div className="p1-kpi-card">
          <div className="p1-kpi-lbl">Realisasi Kunjungan 2025</div>
          <div className="p1-kpi-val">{fmtDec(ms.realisasi_total / 1e6, 2)} Juta</div>
          <div className="p1-kpi-sub">Total wisatawan di {ms.n_regions} daerah termodelkan</div>
        </div>

        <div className="p1-kpi-card">
          <div className="p1-kpi-lbl">
            <span>Potensi Belum Tergarap</span>
            <span className="info-wrap" onMouseEnter={() => setInfoOpen(true)} onMouseLeave={() => setInfoOpen(false)}>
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
          <div className="p1-kpi-sub">+{fmtDec(ms.potensi_gap_pct, 1)}% di atas realisasi saat ini</div>
        </div>

        <div className="p1-kpi-card">
          <div className="p1-kpi-lbl">Valuasi Ekonomi Aktual</div>
          <div className="p1-kpi-val">{fmtRpShort(ws.valuasi_aktual_rp)}</div>
          <div className="p1-kpi-sub">Cakupan penuh {ws.coverage_count} Kab/Kota (belanja BPS 2025)</div>
        </div>

        <div className="p1-kpi-card highlight">
          <div className="p1-kpi-lbl">Wasted Value 2025</div>
          <div className="p1-kpi-val">{fmtRpShort(ws.wasted_potential_rp)}</div>
          <div className="p1-kpi-sub">
            {wastedHighPot ? `${wastedHighPot.jumlah_daerah} daerah potensi tinggi menyumbang ${fmtRpShort(wastedHighPot.wasted_potential_rp)}` : 'Nilai ekonomi wisata yang belum terpanen'}
          </div>
        </div>
      </div>

      {/* 2 Kolom Cerita Utama */}
      <div className="p1-story-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Mengapa banyak tempat wisata belum tentu ramai?</div>
              <div className="card-sub">Perbandingan kondisi {ms.n_regions} Kab/Kota di Jawa Barat tahun 2025</div>
            </div>
          </div>

          <div className="p1-paradox-strip">
            <div className="p1-paradox-box">
              <div className="p1-paradox-num num">{ms.paradox_hl_count}</div>
              <div className="p1-paradox-txt">
                <strong>Kaya destinasi, tapi sepi pengunjung.</strong><br />
                Memiliki &ge;{ms.med_odtw} objek wisata, namun kunjungan masih di bawah {fmtDec(ms.med_y / 1e6, 2)} juta.
              </div>
            </div>
            <div className="p1-paradox-box">
              <div className="p1-paradox-num num">{ms.paradox_lh_count}</div>
              <div className="p1-paradox-txt">
                <strong>Sedikit objek, justru ramai wisatawan.</strong><br />
                Ditopang akses cepat, hotel, kuliner, dan wisata harian (<em>day-trip</em>).
              </div>
            </div>
          </div>

          <div className="card-title" style={{ fontSize: '0.86rem', marginBottom: 4 }}>
            5 Faktor Penentu Ramainya Kunjungan (Kurang vs Mapan)
          </div>
          <div className="card-sub" style={{ marginBottom: 8 }}>
            Rata-rata jumlah wisatawan (juta) antara daerah berfasilitas di bawah nilai tengah vs di atas nilai tengah
          </div>

          <div className="p1-infra-list">
            <div className="p1-infra-head">
              <span>Faktor Pendukung</span>
              <span style={{ textAlign: 'right' }}>Kurang</span>
              <span style={{ textAlign: 'right' }}>Mapan</span>
              <span style={{ textAlign: 'right' }}>Selisih</span>
            </div>
            {infraRows.map(r => {
              const lift = r.k > 0 ? Math.round(((r.m - r.k) / r.k) * 100) : 0;
              return (
                <div className="p1-infra-row" key={r.name}>
                  <span className="p1-infra-row-name">{r.name}</span>
                  <span className="p1-infra-val">{fmtDec(r.k, 2)} jt</span>
                  <span className="p1-infra-val mapan">{fmtDec(r.m, 2)} jt</span>
                  <span className="p1-infra-lift">+{lift}%</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">3 Temuan Kunci untuk Pengambil Kebijakan</div>
              <div className="card-sub">Intisari analisis data pariwisata Jawa Barat 2025</div>
            </div>
          </div>

          <div className="p1-finding-list">
            <div className="p1-finding-item">
              <div className="p1-finding-ico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m8 3 4 8 5-5 5 15H2L8 3z" /></svg>
              </div>
              <div>
                <div className="p1-finding-title">Potensi Alam Raksasa Tertahan di {wastedHighPot?.jumlah_daerah ?? 8} Daerah</div>
                <div className="p1-finding-desc">
                  Pangandaran, Garut, Kab. Tasikmalaya, Cianjur, dan Kuningan menyimpan alam melimpah, namun kehilangan {wastedHighPot ? fmtRpShort(wastedHighPot.wasted_potential_rp) : 'triliunan rupiah'} nilai ekonomi karena amenitas tertinggal.
                </div>
              </div>
            </div>

            <div className="p1-finding-item">
              <div className="p1-finding-ico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18" /><path d="M5 21V7l8-4v18" /><path d="M19 21V11l-6-4" /></svg>
              </div>
              <div>
                <div className="p1-finding-title">Akomodasi &amp; Kuliner Menggandakan Kunjungan</div>
                <div className="p1-finding-desc">
                  Daerah dengan Hotel Bintang mapan menarik rata-rata <strong>{fmtDec(hotelRow.m, 2)} juta</strong> wisatawan&mdash;sekitar <strong>{fmtDec(hotelMult, 1)}&times; lipat</strong> daerah yang kurang ({fmtDec(hotelRow.k, 2)} juta).
                </div>
              </div>
            </div>

            <div className="p1-finding-item">
              <div className="p1-finding-ico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" /></svg>
              </div>
              <div>
                <div className="p1-finding-title">Kesehatan, Keamanan &amp; Sampah Jadi Penentu Kepercayaan</div>
                <div className="p1-finding-desc">
                  Klinik Pratama berkorelasi paling kuat dengan kunjungan (r = +0,72), sementara rasio sampah terolah di banyak sentra wisata alam masih di bawah 10%.
                </div>
              </div>
            </div>
          </div>

          <div className="p1-cta-row">
            <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={onGoPolicy}>
              Buka Playbook Aksi Pemerintah &rarr;
            </button>
            <button type="button" className="btn-secondary" onClick={onGoExplore}>
              Eksplorasi Data
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
