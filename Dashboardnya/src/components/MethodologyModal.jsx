import React, { useEffect } from 'react';
import { fmtDec, fmtInt, fmtRpShort } from '../utils/analytics.js';

export default function MethodologyModal({ open, onClose, data }) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const ms = data?.model_summary;
  const ws = data?.wasted_summary;
  const pcTests = ms?.pc_stats || [];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="methodModalTitle" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <h2 id="methodModalTitle">Metodologi, Asumsi Wasted Value &amp; Batasan Data</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup">&times;</button>
        </div>

        <div className="modal-body">
          <div className="modal-grid">
            <div className="modal-box">
              <h3>1. Cakupan &amp; Pembersihan Data (2025)</h3>
              <ul>
                <li><strong>Sampel Model Lengkap:</strong> <strong>{ms?.n_regions ?? 21} dari 27 Kabupaten/Kota</strong> di Jawa Barat tahun 2025 dengan <strong>{ms?.n_variables ?? 16} indikator</strong> (13 indikator awal + <em>Panjang Jalan 2025</em>, <em>Rumah Makan &amp; Restoran 2025</em>, dan <em>Crime Rate 2025</em>).</li>
                <li><strong>6 Wilayah NA pada Model:</strong> <em>Tasikmalaya, Kota Cimahi, Kota Banjar</em> (NA pada Hotel Bintang 2025) serta <em>Bekasi, Kota Bekasi, Kota Depok</em> (NA pada Kriminalitas Polda Jabar karena masuk wilayah hukum Polda Metro Jaya).</li>
                <li><strong>Catatan Data Kriminalitas:</strong> Menggunakan <code>crime_rate_2025</code> (per 100 rb penduduk) karena <code>crime_total_2025</code> Polres Sukabumi Kota mengandung anomali penulisan; <em>Bandung Barat</em> mengikuti yurisdiksi <em>Polres Cimahi</em>.</li>
              </ul>
            </div>

            <div className="modal-box">
              <h3>2. Uji Validitas &amp; Metode Statistik (Retrained)</h3>
              <ul>
                <li><strong>PCA (4 Dimensi) &rarr; Regresi PCR:</strong> Mereduksi multikolinearitas {ms?.n_variables ?? 16} indikator ({fmtDec(ms?.explained_var_pct ?? 88.1, 1)}% varians). Model signifikan (<strong>R&sup2; = {fmtDec(ms?.r2_pct ?? 47.52, 2)}%</strong>, <strong>F = {fmtDec(ms?.f_stat ?? 3.621, 3)}</strong>, <strong>p = {fmtDec(ms?.p_value ?? 0.0276, 4)}</strong>, n = {ms?.n_regions ?? 21}).</li>
                <li><strong>K-Means Clustering (k = 4):</strong> Mengelompokkan daerah menjadi 4 tipologi (<em>Urban/Penyangga, Wisata Alam, Berkembang, Metropolitan</em>).</li>
                <li><strong>Matriks IPA &amp; Indeks Kesiapan 5 Pilar (0&ndash;100):</strong> Memetakan posisi fasilitas daerah vs bobot model (cut-off 0,05), serta menggabungkan skor standar 2025 lintas 5 pilar (Akomodasi, Jalan, Kuliner, Kesehatan/Keamanan, dan <em>Timbulan Sampah Terolah CHSE 2025</em>) ke dalam Matriks Prioritas Investasi 2&times;2.</li>
              </ul>
            </div>
          </div>

          <div className="modal-box" style={{ marginTop: 10 }}>
            <h3>Hasil Uji Signifikansi 4 Dimensi Utama (PCR, n = {ms?.n_regions ?? 21})</h3>
            <table className="modal-table">
              <thead>
                <tr>
                  <th>Dimensi Infrastruktur</th>
                  <th>p-value</th>
                  <th>Status (&alpha; = 0,05)</th>
                  <th>Variabel Dominan</th>
                </tr>
              </thead>
              <tbody>
                {pcTests.map(r => (
                  <tr key={r.idx}>
                    <td><strong>{r.label} (PC{r.idx})</strong></td>
                    <td><code>p = {fmtDec(r.p_val, 4)}</code></td>
                    <td>
                      <span className={`modal-badge ${r.sig ? 'sig' : 'nonsig'}`}>
                        {r.sig ? 'Signifikan' : 'Tdk Signifikan'}
                      </span>
                    </td>
                    <td>{r.top_vars.map(v => `${v.dir === 'up' ? '↑' : '↓'} ${v.label}`).join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="modal-grid" style={{ marginTop: 10 }}>
            <div className="modal-box">
              <h3>3. Potensi Model vs Wasted Value (Asumsi Lengkap)</h3>
              <p>
                <strong>Potensi Optimal Model (+{fmtDec((ms?.potensi_gap_total ?? 13200000) / 1e6, 2)} Juta, {ms?.n_regions ?? 21} Daerah):</strong> Selisih positif antara prediksi kapasitas model PCR dan realisasi 2025 (<code>&sum; max(Y, &#374;) &minus; &sum; Y</code>).
              </p>
              <p style={{ marginTop: 6 }}>
                <strong>Wasted Value ({fmtRpShort(ws?.wasted_potential_rp ?? 39.94e12)}, {ws?.coverage_count ?? 27} Daerah):</strong> Selisih terhadap target ideal benchmark rata-rata Jabar (<strong>{fmtInt(ws?.benchmark_per_odtw ?? 52121)} kunjungan/ODTW</strong>) dikalikan asumsi pengeluaran wisatawan alam BPS Wisnus Jabar 2025 sebesar <strong>Rp {fmtInt(ws?.spend_per_visit_rp ?? 1456330)}/kunjungan</strong>:
              </p>
              <ul style={{ marginTop: 4 }}>
                {(ws?.assumptions || []).map(a => (
                  <li key={a.komponen}><strong>{a.komponen}:</strong> Rp {fmtInt(a.nilai_rp)} / kunjungan</li>
                ))}
              </ul>
            </div>

            <div className="modal-box modal-warn">
              <h3>4. Batasan Analisis</h3>
              <ul>
                <li><strong>Perbedaan Cakupan (21 vs 27 Daerah):</strong> Pemodelan PCR membutuhkan kelengkapan seluruh 16 variabel (n = 21), sedangkan <em>Wasted Value</em> dihitung penuh untuk 27 Kab/Kota (termasuk Kab. Tasikmalaya Rp 6,81 T) karena hanya memerlukan data Kunjungan &amp; ODTW.</li>
                <li><strong>Data 1 Tahun (Cross-Sectional):</strong> Menunjukkan asosiasi statistik, <strong>bukan bukti kausalitas langsung</strong>.</li>
                <li><strong>Data Sinyal Tidak Disertakan:</strong> Dataset status sinyal IDM hanya tersedia s.d. 2023 dan tidak mencakup 7 wilayah Kota sehingga dikeluarkan dari pemodelan 2025.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
