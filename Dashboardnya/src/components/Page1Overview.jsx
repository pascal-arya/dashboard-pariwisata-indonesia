import React, { useMemo, useState } from 'react';
import { calcInfraComparison, fmtDec, fmtRpShort } from '../utils/analytics.js';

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
          <div className="p1-kpi-sub">+{fmtDec(ms.potensi_gap_pct, 1)}% peningkatan kunjungan wisatawan jika kapasitas infrastruktur terpenuhi</div>
        </div>

        <div className="p1-kpi-card kpi-pebble">
          <div className="p1-kpi-lbl">Nilai Ekonomi Aktual</div>
          <div className="p1-kpi-val">{fmtRpShort(ws.valuasi_aktual_rp)}</div>
          <div className="p1-kpi-sub">Pengeluaran aktual wisatawan di {ws.coverage_count} Kab/Kota di Jawa Barat</div>
        </div>

        <div className="p1-kpi-card highlight">
          <div className="p1-kpi-lbl">Wasted Value 2025</div>
          <div className="p1-kpi-val">{fmtRpShort(ws.wasted_potential_rp)}</div>
          <div className="p1-kpi-sub">
            {wastedHighPot ? `${fmtRpShort(wastedHighPot.wasted_potential_rp)} berasal dari ${wastedHighPot.jumlah_daerah} daerah dengan daya tarik wisata tinggi` : 'Nilai ekonomi wisata yang belum tergarap'}
          </div>
        </div>
      </div>

      {/* 2 Kolom Cerita Utama */}
      <div className="p1-story-grid">
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Banyak Destinasi Belum Tentu Ramai Pengunjung</div>
              <div className="card-sub">Data dari {ms.n_regions} kab/kota di Jawa Barat menunjukkan fasilitas pendukung jauh lebih menentukan daripada jumlah tempat wisata.</div>
            </div>
          </div>

          <div className="p1-paradox-strip">
            <div className="p1-paradox-box">
              <div className="p1-paradox-num num">{ms.paradox_hl_count}</div>
              <div className="p1-paradox-txt">
                <strong>Kaya destinasi, tapi sepi pengunjung.</strong><br />
                Mempunyai &ge;{ms.med_odtw} destinasi wisata, tapi angka kunjungan tertahan di bawah {fmtDec(ms.med_y / 1e6, 2)} juta.
              </div>
            </div>
            <div className="p1-paradox-box">
              <div className="p1-paradox-num num">{ms.paradox_lh_count}</div>
              <div className="p1-paradox-txt">
                <strong>Pilihan destinasi terbatas, namun infrastruktur siap.</strong><br />
                Unggul karena akses cepat, kesiapan hotel, kuliner, dan wisata harian (<em>day-trip</em>).
              </div>
            </div>
          </div>

          <div className="card-title" style={{ fontSize: '0.86rem', marginBottom: 4 }}>
            5 Infrastruktur yang Membedakan Daerah Sepi vs Ramai
          </div>
          <div className="card-sub" style={{ marginBottom: 8 }}>
            Perbandingan rata-rata kunjungan 2025 (juta) pada daerah berfasilitas di bawah vs di atas median provinsi
          </div>

          <div className="p1-infra-list">
            <div className="p1-infra-head">
              <span>Infrastruktur</span>
              <span style={{ textAlign: 'right' }}>Di Bawah Median</span>
              <span style={{ textAlign: 'right' }}>Di Atas Median</span>
              <span style={{ textAlign: 'right' }} title="Persentase selisih rata-rata kunjungan daerah di atas median dibanding di bawah median">Beda Kunjungan</span>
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
              <div className="card-title">3 Fakta yang Perlu Menjadi Dasar Evaluasi Kebijakan di Tahun Selanjutnya</div>
              <div className="card-sub">Ringkasan bukti data untuk mengarahkan belanja APBD dan investasi daerah</div>
            </div>
          </div>

          <div className="p1-finding-list">
            <div className="p1-finding-item">
              <div className="p1-finding-ico">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="m8 3 4 8 5-5 5 15H2L8 3z" /></svg>
              </div>
              <div>
                <div className="p1-finding-title">{wastedHighPot ? fmtRpShort(wastedHighPot.wasted_potential_rp) : 'Triliunan Rupiah'} Peluang Ekonomi Tertahan di {wastedHighPot?.jumlah_daerah ?? 9} Daerah dengan Wisata Alam Tinggi</div>
                <div className="p1-finding-desc">
                  Pangandaran, Garut, Kab. Tasikmalaya, Cianjur, Kuningan, Subang, Bogor, Sukabumi, dan Bandung Barat memiliki ratusan ODTW, tapi nilai ekonominya belum tergarap karena fasilitas pendukungnya belum siap.
                </div>
              </div>
            </div>

            <div className="p1-finding-item">
              <div className="p1-finding-ico">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21h18" /><path d="M5 21V7l8-4v18" /><path d="M19 21V11l-6-4" /></svg>
              </div>
              <div>
                <div className="p1-finding-title">Hotel Bintang Melipatgandakan Potensi Kunjungan hingga {fmtDec(hotelMult, 1)}&times;</div>
                <div className="p1-finding-desc">
                  Daerah dengan hotel bintang yang memadai menarik rata-rata <strong>{fmtDec(hotelRow.m, 2)} juta</strong> wisatawan dibanding daerah yang akomodasinya masih minim, hanya menarik rata-rata <strong>{fmtDec(hotelRow.k, 2)} juta</strong> wisatawan.
                </div>
              </div>
            </div>

            <div className="p1-finding-item">
              <div className="p1-finding-ico">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" /></svg>
              </div>
              <div>
                <div className="p1-finding-title">Infrastruktur Kesehatan dan Kebersihan Menentukan Kepercayaan dan Kenyamanan Wisatawan</div>
                <div className="p1-finding-desc">
                  Wisatawan cenderung memilih daerah dengan kesiapan layanan kesehatan yang memadai&mdash;terlihat dari Klinik Pratama yang memiliki korelasi tertinggi dengan kunjungan (r = +0,72). Namun dari sisi kebersihan lingkungan, pengolahan sampah di banyak sentra wisata alam masih di bawah 10%, sehingga berisiko menurunkan kenyamanan dan minat kunjungan ulang.
                </div>
              </div>
            </div>
          </div>

          <div className="p1-cta-row">
            <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={onGoPolicy}>
              Lihat Peta Aksi Pemerintah &rarr;
            </button>
            <button type="button" className="btn-secondary" onClick={onGoExplore}>
              Uji Buktinya di Eksplorasi
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
