# Rencana Dashboard Pariwisata

## Latar Belakang & Tujuan
Dashboard ini dirancang untuk memetakan ketimpangan sebaran dan kualitas wisata alam di setiap kota/kabupaten di Jawa Barat. Fokus utama objek wisata mencakup:
* Curug
* Pantai
* Gunung
* Kebun
* Gua
* Bukit

Melalui dashboard ini, pemerintah dapat mengidentifikasi destinasi wisata alam yang memiliki potensi tinggi (*high potential*), namun masih terkendala oleh keterbatasan fasilitas dan infrastruktur. Dengan demikian, arah investasi dapat lebih tepat sasaran guna memaksimalkan efek pengganda (*multiplier effect*) ekonomi di wilayah tersebut.

## Indikator Penilaian
Untuk mengukur kelayakan suatu destinasi, diperlukan penentuan **ambang batas (*threshold*) keberhasilan tempat wisata**. Threshold ini akan menjadi acuan objektif dalam menilai apakah capaian pariwisata di suatu kota/kabupaten sudah memadai atau memerlukan intervensi dan peningkatan lebih lanjut.

Karena keterbatasan metrik baku yang tersedia, pendekatan yang akan digunakan adalah *unsupervised learning*. Pendekatan ini dilakukan dengan membentuk klaster dan menganalisis faktor-faktor dari variabel teramati (*observed variables*) untuk mengidentifikasi variabel utama yang mendorong suatu wilayah masuk ke dalam klaster tertentu. 

Variabel teramati yang potensial meliputi:
1. **Aksesibilitas dan Transportasi**: Kemudahan akses jalan dan moda transportasi menuju lokasi.
2. **Fasilitas Dasar dan Kenyamanan**: Ketersediaan fasilitas sanitasi, tempat ibadah, area parkir, dan pusat informasi.
3. **Ekonomi Lokal**: Keberadaan sentra kuliner, akomodasi, serta kualitas sinyal telekomunikasi.
4. **CHSE**: Penerapan protokol kebersihan, kesehatan, keselamatan, dan kelestarian lingkungan (*Cleanliness, Health, Safety, and Environment Sustainability*).

## Pemetaan Ketersediaan Data (Berdasarkan PDF BPS Edisi 2026 & Sumber Tambahan)

### 1. Data yang Tersedia & Relevan
| Dimensi di Rencana Dashboard | Tabel / Sumber Relevan | Cakupan Data |
| :--- | :--- | :--- |
| **Konteks / Baseline Pariwisata** | • **Tabel 8.9:** Kunjungan Wisatawan ke Obyek Wisata<br>• **Tabel 8.8:** Kunjungan Wisatawan ke Akomodasi | Per Kab/Kota (2025), terpisah Wisman & Wisnus. Cocok untuk melihat ketimpangan jumlah kunjungan. |
| **1. Aksesibilitas & Transportasi** | • **Tabel 9.1.1:** Panjang Jalan menurut Kewenangan (2023–2025)<br>• **Tabel 9.1.3:** Panjang Jalan menurut Jenis Permukaan (2025)<br>• **Tabel 9.1.4:** Kondisi Jalan (Baik/Sedang/Rusak, 2025)<br>• **Tabel 9.1.5 & 9.1.6:** Terminal Tipe B & C + Penumpang Masuk-Keluar<br>• **Tabel 9.1.7:** Jumlah Moda Angkutan (2024–2025)<br>• **Dataset Tambahan:** `D:\02_Career\Competition\Dashboard Competition\Dashboard Pariwisata Indonesia\Panjang Jalan` | **Sangat lengkap** per Kab/Kota. Kondisi jalan, dataset tambahan panjang jalan, & ketersediaan moda angkutan/terminal langsung menjawab indikator aksesibilitas. *(Catatan: Terminal Tipe B hanya ada di edisi 2026).* |
| **2. Fasilitas Dasar & Kenyamanan** *(proxy wilayah)* | • **Tabel 4.3.8:** Rumah Tangga Akses Sanitasi Layak (2020–2025)<br>• **Tabel 4.3.9:** Rumah Tangga Akses Air Minum Layak (2020–2025) | Tersedia per Kab/Kota, namun hanya sebagai *proxy* infrastruktur dasar wilayah (bukan fasilitas di dalam objek wisata). |
| **3. Ekonomi Lokal** | • **Tabel 8.1 & 8.2:** Akomodasi, Kamar & Tempat Tidur Hotel Bintang & Non-Bintang (2018–2025)<br>• **Tabel 8.5:** Rumah Makan/Restoran (2021–2025)<br>• **Tabel 8.6:** Rumah Makan/Restoran & Kafe (2024–2025)<br>• **Dataset IDM:** `idm_sts_sinyal_telepon_selulerhandphone__des_kel.csv` | **Lengkap** per Kab/Kota untuk sub-indikator akomodasi, sentra kuliner, dan kini diperkuat dengan data **Status Sinyal Telepon Seluler/HP berbasis Desa/Kelurahan** di Jawa Barat untuk analisis telekomunikasi. |
| **4. CHSE** *(proxy wilayah)* | • **Tabel 4.5.11:** Timbulan Sampah per Kab/Kota (2025)<br>• **Bab 4.2:** Sarana Pelayanan Kesehatan per Kab/Kota<br>• **Tabel 4.4.1:** Kriminalitas / Risiko Tindak Kejahatan per Kab/Kota | Bisa dipakai sebagai *proxy* aspek *Cleanliness/Environment* (sampah & sanitasi), *Health* (faskes), dan *Safety* (kriminalitas). |

### 2. Gap Data (Tidak Tersedia di Sumber Primer/PDF BPS)
Beberapa variabel kunci dalam rencana awal dashboard **tidak ditemukan** di dalam dokumen BPS Dalam Angka:
1. **Rincian Jenis Objek Wisata Alam (Curug, Pantai, Gunung, Kebun, Gua, Bukit):** Tabel 8.9 hanya mencatat total kunjungan per Kab/Kota tanpa rincian nama atau jenis objek wisata.
2. **Fasilitas Mikro di Lokasi Wisata:** Tidak ada data area parkir, tempat ibadah/masjid di objek wisata, pusat informasi wisata, maupun sertifikasi CHSE resmi.

---