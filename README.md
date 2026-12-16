# Dashboard Pariwisata Jawa Barat 2025

**Pemetaan Ketimpangan, Kesiapan Infrastruktur & Prioritas Investasi Pariwisata di 27 Kabupaten/Kota Jawa Barat**

Dashboard analitik interaktif berbasis web untuk memetakan ketimpangan kunjungan wisatawan, mengevaluasi kesiapan infrastruktur lintas 16 indikator serta pilar CHSE (pengelolaan sampah), menghitung estimasi potensi ekonomi yang hilang (*Wasted Value*), dan menyusun rekomendasi kebijakan serta *Playbook* aksi pemerintah daerah di Provinsi Jawa Barat tahun 2025.

---

## Ringkasan Temuan Utama (Data 2025)

* **Cakupan Data:**
  * **27 Kabupaten/Kota** tercakup penuh dalam pemetaan *Wasted Value* (total **69,11 juta kunjungan** pada **1.326 Obyek Daya Tarik Wisata / ODTW**).
  * **21 Kabupaten/Kota** berdata lengkap digunakan dalam pemodelan statistik (6 wilayah non-sampel: *Tasikmalaya, Kota Cimahi, Kota Banjar* karena data Hotel Bintang 2025 tidak tersedia; serta *Bekasi, Kota Bekasi, Kota Depok* karena data kriminalitas BPS Provinsi Jawa Barat tidak tersedia / berada pada yurisdiksi Polda Metro Jaya).
* **Potensi Ekonomi yang Belum Tergali (*Wasted Value*, 27 Kab/Kota):**
  * **Rp 39,94 Triliun** (valuasi aktual **Rp 100,65 Triliun** dibanding potensi maksimal **Rp 140,59 Triliun**).
  * Dihitung menggunakan benchmark rata-rata **52.121 kunjungan/ODTW** dan asumsi pengeluaran Wisatawan Nusantara BPS 2025 sebesar **Rp 1.456.330/kunjungan** (Akomodasi Rp 569.760, Makanan/Minuman Rp 483.530, Cinderamata Rp 218.620, serta Jasa Hiburan/Rekreasi Rp 184.420).
* **Potensi Tambahan Kunjungan Model PCR (21 Daerah):**
  * **+13,20 juta kunjungan** (**+21,4%** dari realisasi **61,84 juta** menuju kapasitas optimal model sebesar **75,04 juta kunjungan**).
* **Validitas Model Statistik:**
  * Reduksi dimensi menggunakan **PCA (4 Komponen Utama)** mampu menjelaskan **88,1%** total varians dari 16 indikator.
  * **Principal Component Regression (PCR)** signifikan secara statistik dengan **R² = 47,52%**, **F(4, 16) = 3,621**, dan **p = 0,0276**.

---

## Fitur & Halaman Dashboard

Aplikasi terdiri atas 4 halaman utama dan 1 modal transparansi metodologi:

1. **Overview (`Page1Overview.jsx`)**
   * Ringkasan KPI utama provinsi (realisasi kunjungan, potensi optimal PCR, *Wasted Value*, dan jumlah ODTW).
   * Visualisasi paradoks antara banyaknya destinasi (ODTW) dengan rendahnya realisasi kunjungan.
   * **3 Fakta Dasar Evaluasi Kebijakan** sebagai landasan penentuan prioritas daerah.

2. **Eksplorasi (`Page2Explore.jsx`)**
   * **Sebaran Spasial Jawa Barat:** Peta koroplet interaktif berbasis GeoJSON/SVG untuk membandingkan capaian antar Kabupaten/Kota.
   * **Radar Profil 6 Variabel Utama:** Perbandingan profil infrastruktur daerah terhadap rata-rata Jawa Barat/klaster.
   * **Distribusi Antar Daerah:** Grafik peringkat indikator per Kabupaten/Kota.
   * **Uji Korelasi & Dampak Infrastruktur:** Analisis keterkaitan fasilitas terhadap kunjungan serta dampak kesiapan infrastruktur.
   * **Asal Wisatawan & Potensi Ekonomi:** Komposisi wisatawan nusantara vs mancanegara dan sebaran *Wasted Value*.

3. **Rekomendasi Daerah (`Page3Recommend.jsx`)**
   * Pemilihan Kabupaten/Kota secara interaktif melalui peta Jawa Barat.
   * Profil KPI daerah terpilih, capaian Hotel Bintang, Potensi ODTW, dan *Wasted Value* 2025.
   * **Matriks *Importance-Performance Analysis* (IPA):** Mengidentifikasi indikator prioritas pembenahan berdasarkan bobot pengaruh model dan performa aktual.
   * **Simulasi Dampak Infrastruktur:** Simulator interaktif untuk memproyeksikan tambahan kunjungan wisatawan apabila indikator infrastruktur tertentu ditingkatkan.

4. **Aksi Pemerintah (`Page4Policy.jsx`)**
   * **Matriks Prioritas Anggaran Provinsi (2025):** Pemetaan 2×2 berbasis **Indeks Kesiapan 5 Pilar** (Akomodasi, Jalan, Kuliner, Kesehatan/Keamanan, dan Pengelolaan Sampah CHSE).
   * Daftar daerah prioritas target intervensi beserta benchmark daerah acuan (*role model*).
   * Sorotan profil **6 wilayah non-sampel model** agar tetap terpantau dalam perencanaan kebijakan provinsi.
   * **Ekspor Playbook Aksi Pemprov 2025:** Unduh laporan rencana aksi spesifik per daerah dalam format **PDF** (`jsPDF` + `jspdf-autotable`) maupun **CSV** (`exportPlaybook.js`).

5. **Metodologi & Data (`MethodologyModal.jsx`)**
   * Penjelasan transparan mengenai cakupan 21 vs 27 daerah, pembersihan data, tabel hasil uji signifikansi 4 dimensi PC, rincian asumsi *Wasted Value*, dan catatan pembaca.

---

## Metodologi Statistik & Sumber Data

### Alur Pemodelan (`Dashboardnya/scripts/build_data.mjs`)
1. **16 Indikator Infrastruktur & Pariwisata (2025):** Akomodasi/Kamar/Tempat Tidur Hotel Bintang & Nonbintang (6), Potensi ODTW (1), Rumah Makan & Restoran (1), Panjang Jalan (1), Risiko Kriminalitas / *Crime Rate* (1), serta Fasilitas Kesehatan: RS Umum, RS Khusus, Puskesmas Rawat Inap, Puskesmas Non Rawat Inap, Klinik Pratama, dan Posyandu (6).
2. **Standardisasi & PCA (4 PC):** Menangani multikolinearitas antar indikator dan mereduksi menjadi 4 komponen utama (*Hotel & Urban*; *Akses Jalan, ODTW & Wilayah*; *ODTW vs Faskes Umum*; *Kuliner & Faskes Rawat Inap*).
3. **Principal Component Regression (PCR):** Mengestimasi kapasitas optimal kunjungan tiap daerah.
4. **K-Means Clustering (`k = 4`):** Mengelompokkan daerah menjadi 4 tipologi:
   * *Cluster 0:* Kawasan Urban & Penyangga (*Urban/Industri*)
   * *Cluster 1:* Destinasi Wisata Alam & Rekreasi Utama (*Wisata Alam*)
   * *Cluster 2:* Daerah Berkembang & Day-Trip (*Berkembang*)
   * *Cluster 3:* Pusat Pariwisata Metropolitan & MICE (*Metropolitan*)
5. **Matriks IPA & Indeks Kesiapan 5 Pilar:** Menggabungkan skor standar lintas 5 pilar (termasuk data timbulan sampah terolah CHSE 2025) menjadi panduan alokasi anggaran Pemprov.

### Sumber Resmi Data
* **BPS Provinsi Jawa Barat** — *Provinsi Jawa Barat Dalam Angka 2025 & 2026* (dokumen referensi PDF tersedia di folder `PDF/`).
* **BPS Provinsi Jawa Barat** — Tabel Jumlah Kunjungan Wisatawan ke Objek Wisata.
* **BPS** — *Statistik Wisatawan Nusantara 2025* (komponen pengeluaran rata-rata wisatawan di Jawa Barat).

---

## Struktur Direktori Repositori

```text
dashboard-pariwisata-indonesia/
├── Dashboardnya/                              # Aplikasi web dashboard (React + Vite)
│   ├── scripts/
│   │   └── build_data.mjs                     # Pipeline olah data & pemodelan (PCA, PCR, K-Means)
│   ├── src/
│   │   ├── components/
│   │   │   ├── CustomSelect.jsx
│   │   │   ├── Disclosure.jsx
│   │   │   ├── InfraIcon.jsx
│   │   │   ├── MethodologyModal.jsx           # Modal transparansi metodologi & uji statistik
│   │   │   ├── Page1Overview.jsx              # Halaman 1: Overview
│   │   │   ├── Page2Explore.jsx               # Halaman 2: Eksplorasi Spasial & Korelasi
│   │   │   ├── Page3Recommend.jsx             # Halaman 3: Rekomendasi & Simulasi Daerah
│   │   │   ├── Page4Policy.jsx                # Halaman 4: Aksi Pemerintah & Ekspor Playbook
│   │   │   └── SlidingToggle.jsx
│   │   ├── data/
│   │   │   ├── data.json                      # Output data model siap pakai
│   │   │   └── jabar_svg.json                 # Path SVG peta Kabupaten/Kota Jawa Barat
│   │   ├── utils/
│   │   │   ├── analytics.js                   # Helper format & kalkulasi analitik
│   │   │   ├── exportPlaybook.js              # Generator ekspor Playbook ke PDF & CSV
│   │   │   └── policyEngine.js                # Mesin klasifikasi 5 Pilar & rekomendasi aksi
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── DESIGN.md
│   ├── index.html
│   ├── jabar_kab.geojson
│   ├── package.json
│   └── vite.config.js
├── PDF/                                       # Dokumen referensi resmi BPS
│   ├── BPS3200-provinsi_jawa_barat_dalam_angka_2025.pdf
│   └── BPS3200-provinsi_jawa_barat_dalam_angka_2026.pdf
├── Panjang Jalan/                             # Data panjang jalan per Kab/Kota (2021–2025)
├── 4.2 Sarana Pelayanan Kesehatan.csv
├── 4.4.1 Kriminalitas Risiko Tindak Kejahatan.csv
├── 4.5.11 Timbulan Sampah.csv
├── 8.5 Rumah Makan dan Restoran.csv
├── Data_Gabungan_Pariwisata_Kab-Kota_Jabar.xlsx
├── Data_Pariwisata_Jabar_2025_WastedValue.xlsx
├── .gitignore
└── README.md
```

---

## Tech Stack & Cara Menjalankan Secara Lokal

* **Frontend:** React 19, Vite 6, SVG/GeoJSON Choropleth
* **Ekspor Dokumen:** `jsPDF` & `jspdf-autotable`
* **Data Pipeline:** Node.js (`build_data.mjs` tanpa dependensi eksternal tambahan)

### Langkah Menjalankan
```bash
# 1. Masuk ke direktori aplikasi dashboard
cd Dashboardnya

# 2. Instal dependensi
npm install

# 3. Jalankan server pengembangan (development)
npm run dev

# 4. Build untuk produksi
npm run build
```

### Memperbarui Dataset (`data.json`)
Apabila ada pembaruan pada file sumber CSV/XLSX di root repositori atau `Panjang Jalan/`, jalankan ulang pipeline pemodelan dari direktori `Dashboardnya/`:
```bash
node scripts/build_data.mjs
```
