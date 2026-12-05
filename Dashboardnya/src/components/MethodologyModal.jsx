import React, { useEffect } from 'react';

const PC_TESTS = [
  { dim: 'Hotel & Urban (PC1)', pVal: '0,005', sig: true, note: 'Driver utama kunjungan wisata (signifikan)' },
  { dim: 'Puskesmas Rawat Inap (PC4)', pVal: '0,169', sig: false, note: 'Indikatif / tidak signifikan secara statistik' },
  { dim: 'Klinik, RSU & Posyandu (PC3)', pVal: '0,701', sig: false, note: 'Pendukung layanan umum / tidak signifikan' },
  { dim: 'ODTW & Hotel Nonbintang (PC2)', pVal: '0,885', sig: false, note: 'Konfirmasi Paradoks ODTW (tidak signifikan)' }
];

export default function MethodologyModal({ open, onClose }) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="methodModalTitle" onClick={onClose}>
      <div className="modal-card" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <h2 id="methodModalTitle">Metodologi &amp; Batasan Data</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup">&times;</button>
        </div>

        <div className="modal-body">
          <div className="modal-grid">
            <div className="modal-box">
              <h3>1. Cakupan &amp; Pembersihan Data (2025)</h3>
              <ul>
                <li><strong>Sampel Lengkap:</strong> <strong>24 dari 27 Kabupaten/Kota</strong> di Jawa Barat tahun 2025.</li>
                <li><strong>3 Wilayah NA:</strong> <em>Tasikmalaya, Kota Cimahi, Kota Banjar</em> dikeluarkan dari pemodelan karena nilai <code>NA</code> pada data Hotel Bintang 2025 (tetap tampil abu-abu di peta).</li>
                <li><strong>Seleksi Variabel:</strong> Variabel <code>IKA</code> tidak disertakan; model memakai <strong>13 indikator infrastruktur</strong> terhadap <strong>Total Pengunjung 2025</strong> (Nusantara + Mancanegara).</li>
              </ul>
            </div>

            <div className="modal-box">
              <h3>2. Uji Validitas &amp; Metode Statistik</h3>
              <ul>
                <li><strong>PCA (4 Dimensi) &rarr; Regresi PCR:</strong> Mereduksi multikolinearitas 13 indikator. Model keseluruhan signifikan (<strong>R&sup2; = 38,72%</strong>, <strong>p = 0,0446</strong>, n = 24).</li>
                <li><strong>K-Means Clustering (k = 4):</strong> Mengelompokkan daerah menjadi 4 tipologi setara (<em>Urban/Industri, Wisata Alam, Berkembang, Metropolitan</em>).</li>
                <li><strong>Matriks IPA:</strong> Memetakan posisi fasilitas daerah (<em>Performance</em>) vs bobot model (<em>Importance &beta;</em>, cut-off 0,05).</li>
              </ul>
            </div>
          </div>

          <div className="modal-box" style={{ marginTop: 10 }}>
            <h3>Hasil Uji Signifikansi 4 Dimensi Utama (PCR)</h3>
            <table className="modal-table">
              <thead>
                <tr>
                  <th>Dimensi Infrastruktur</th>
                  <th>p-value</th>
                  <th>Status (&alpha; = 0,05)</th>
                  <th>Makna untuk Stakeholder</th>
                </tr>
              </thead>
              <tbody>
                {PC_TESTS.map(r => (
                  <tr key={r.dim}>
                    <td><strong>{r.dim}</strong></td>
                    <td><code>p = {r.pVal}</code></td>
                    <td>
                      <span className={`modal-badge ${r.sig ? 'sig' : 'nonsig'}`}>
                        {r.sig ? 'Signifikan' : 'Tdk Signifikan'}
                      </span>
                    </td>
                    <td>{r.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="modal-grid" style={{ marginTop: 10 }}>
            <div className="modal-box">
              <h3>3. Cara Hitung Potensi &amp; Simulasi</h3>
              <p>
                <strong>Potensi Optimal (+14,77 Juta):</strong> Selisih positif antara prediksi kapasitas model dan realisasi 2025 pada daerah yang masih di bawah potensinya (Realisasi <strong>67,80 jt</strong> vs Potensi Optimal <strong>82,57 jt</strong>; rumus: <code>&sum; max(Y, &#374;) &minus; &sum; Y</code>).
              </p>
              <p style={{ marginTop: 5 }}>
                <strong>Simulasi Checklist Q1:</strong> Estimasi indikatif jika indikator Q1 dinaikkan menyamai rata-rata benchmark (<em>Jabar</em> atau <em>Cluster</em>), dihitung dengan <code>&beta; &times; &Delta;Z &times; s_Y</code>.
              </p>
            </div>

            <div className="modal-box modal-warn">
              <h3>4. Batasan Analisis</h3>
              <ul>
                <li><strong>Data 1 Tahun (Cross-Sectional):</strong> Menunjukkan asosiasi kuat, <strong>bukan bukti kausalitas langsung</strong>. Fasilitas kesehatan berperan sebagai <em>proxy</em> kesiapan layanan wilayah, bukan penarik utama wisatawan.</li>
                <li><strong>Faktor Eksternal (61,28%):</strong> Akses jalan/tol, efek <em>day-trip</em> Jabodetabek, harga, dan promosi berada di luar cakupan variabel dataset.</li>
                <li><strong>Kolinearitas Sub-indikator:</strong> Akomodasi, Kamar, &amp; Tempat Tidur pada Hotel Bintang saling terkait; mencentang lebih dari satu menghasilkan batas atas estimasi.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
