import { calcMedian, calcRegionGap, fmtDec, fmtInt, fmtRpShort } from './analytics.js';

const KEY_HB_UNIT = 'Jumlah Akomodasi yang Tersedia pada Hotel Bintang';
const KEY_HB_KAMAR = 'Jumlah Kamar yang Tersedia pada Hotel Bintang';
const KEY_HNB_KAMAR = 'Jumlah Kamar yang Tersedia pada Hotel Nonbintang';
const KEY_ODTW = 'Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)';
const KEY_JALAN = 'Panjang Jalan (km)';
const KEY_RM = 'Jumlah Rumah Makan dan Restoran';
const KEY_KLINIK = 'Jumlah Klinik Pratama';
const KEY_RSU = 'Jumlah Rumah Sakit Umum';
const KEY_CRIME = 'Risiko Kriminalitas (Crime Rate)';

export const QUADRANT_META = {
  quick_win: {
    id: 'quick_win',
    label: 'Quick Wins',
    shortDesc: 'Infrastruktur sudah siap, sementara potensi ekonomi & tambahan wisatawannya tinggi sehingga cepat menghasilkan',
    color: '#181918',
    dot: '#7B917E',
    bg: '#C8D6C3'
  },
  structural: {
    id: 'structural',
    label: 'Prioritas APBD',
    shortDesc: 'Potensi ekonomi & tambahan wisatawannya besar, tapi jalan, hotel, dan fasilitas dasarnya masih tertinggal sehingga perlu pembangunan APBD bersama',
    color: '#FFFFFF',
    dot: '#2C322D',
    bg: '#181918'
  },
  scale: {
    id: 'scale',
    label: 'Skalakan Kualitas',
    shortDesc: 'Infrastruktur sudah mapan dan potensi tambahannya kecil; fokus tingkatkan mutu layanan agar wisatawan betah menginap lebih lama & belanja lebih banyak',
    color: '#181918',
    dot: '#A5B7A1',
    bg: '#DCE4D7'
  },
  develop: {
    id: 'develop',
    label: 'Pengembangan Bertahap',
    shortDesc: 'Infrastruktur masih tertinggal dan potensi tambahannya relatif kecil; perkuat bertahap untuk wisata harian akhir pekan',
    color: '#181918',
    dot: '#C5C9C2',
    bg: '#E4E6E2'
  }
};

function getSampahStats(regions) {
  const vals = regions
    .map(r => r.extra?.sampah_terolah_pct)
    .filter(v => typeof v === 'number' && !Number.isNaN(v));
  const mean = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 18;
  const variance = vals.length > 1
    ? vals.reduce((s, v) => s + (v - mean) ** 2, 0) / (vals.length - 1)
    : 100;
  return { mean, std: Math.sqrt(variance) || 10 };
}

export function computeReadinessIndex(reg, data) {
  const sampahStats = getSampahStats(data.regions);
  const zHb = reg.metrics[KEY_HB_KAMAR]?.z ?? 0;
  const zHnb = reg.metrics[KEY_HNB_KAMAR]?.z ?? 0;
  const pAkomodasi = (zHb + zHnb) / 2;
  const pJalan = reg.metrics[KEY_JALAN]?.z ?? 0;
  const pKuliner = reg.metrics[KEY_RM]?.z ?? 0;
  const zKlinik = reg.metrics[KEY_KLINIK]?.z ?? 0;
  const zCrimeSafe = -(reg.metrics[KEY_CRIME]?.z ?? 0);
  const pHealthSafety = (zKlinik + zCrimeSafe) / 2;
  const sampahPct = reg.extra?.sampah_terolah_pct ?? sampahStats.mean;
  const pSampah = (sampahPct - sampahStats.mean) / sampahStats.std;

  const avgZ = (pAkomodasi + pJalan + pKuliner + pHealthSafety + pSampah) / 5;
  return Math.round(Math.max(5, Math.min(98, 50 + avgZ * 22)));
}

export function computeAllReadiness(data) {
  const map = {};
  data.regions.forEach(r => {
    map[r.name] = computeReadinessIndex(r, data);
  });
  return map;
}

export function classifyPolicyQuadrant(reg, data, readinessMap, yMode = 'wasted') {
  const scores = Object.values(readinessMap).slice().sort((a, b) => a - b);
  const medReadiness = calcMedian(scores) || 50;
  const rScore = readinessMap[reg.name] ?? 50;

  let yVal = 0;
  let yCut = 0;
  if (yMode === 'model') {
    yVal = calcRegionGap(reg, data.model_summary);
    const posGaps = data.regions
      .map(r => calcRegionGap(r, data.model_summary))
      .filter(v => v > 0)
      .sort((a, b) => a - b);
    yCut = posGaps.length ? calcMedian(posGaps) : 200000;
  } else {
    yVal = reg.wasted?.wasted_value_rp ?? 0;
    const posWasted = data.regions
      .map(r => r.wasted?.wasted_value_rp ?? 0)
      .filter(v => v > 0)
      .sort((a, b) => a - b);
    yCut = posWasted.length ? calcMedian(posWasted) : 1e12;
  }

  const hiReady = rScore >= medReadiness;
  const hiPot = yVal >= yCut && yVal > 0;

  let quadId = 'develop';
  if (hiReady && hiPot) quadId = 'quick_win';
  else if (!hiReady && hiPot) quadId = 'structural';
  else if (hiReady && !hiPot) quadId = 'scale';

  return {
    ...QUADRANT_META[quadId],
    readiness: rScore,
    medReadiness,
    yVal,
    yCut
  };
}

export function generatePolicyPlaybook(reg, data) {
  const m = reg.metrics;
  const ex = reg.extra || {};
  const varMap = Object.fromEntries(data.variables.map(v => [v.key, v]));

  const odtw = m[KEY_ODTW]?.val ?? 0;
  const hbUnit = m[KEY_HB_UNIT]?.val ?? 0;
  const hbKamar = m[KEY_HB_KAMAR]?.val ?? 0;
  const hnbKamar = m[KEY_HNB_KAMAR]?.val ?? 0;
  const meanHbUnit = varMap[KEY_HB_UNIT]?.jabar_mean ?? 27.5;
  const meanHbKamar = varMap[KEY_HB_KAMAR]?.jabar_mean ?? 2459;

  const jalanKm = m[KEY_JALAN]?.val ?? 0;
  const meanJalan = varMap[KEY_JALAN]?.jabar_mean ?? 1111;
  const jNegara = ex.jalan_negara_km ?? 0;
  const jProv = ex.jalan_provinsi_km ?? 0;
  const jKab = ex.jalan_kabkota_km ?? 0;
  const isCity = reg.name.startsWith('Kota ');
  const jalanPerOdtw = odtw > 0 ? jalanKm / odtw : jalanKm;

  const rmUnit = m[KEY_RM]?.val ?? 0;
  const meanRm = varMap[KEY_RM]?.jabar_mean ?? 425;

  const klinik = m[KEY_KLINIK]?.val ?? 0;
  const meanKlinik = varMap[KEY_KLINIK]?.jabar_mean ?? 120;
  const rsu = m[KEY_RSU]?.val ?? 0;
  const crimeRate = m[KEY_CRIME]?.val ?? 0;
  const meanCrime = varMap[KEY_CRIME]?.jabar_mean ?? 101;
  const crimeSelesai = ex.crime_selesai_pct_2025 ?? 0;

  const sampahTon = ex.sampah_ton_hari ?? 0;
  const sampahPct = ex.sampah_terolah_pct ?? 0;

  const pillars = [];

  // 1. Akomodasi & Investasi
  const isNatureCluster = reg.cluster === 1 || odtw >= 60;
  const hbGapKamar = Math.max(0, Math.round(meanHbKamar - hbKamar));
  let akomStatus = 'good';
  let akomHeadline = `Kapasitas akomodasi sudah melampaui rata-rata Jawa Barat (${fmtInt(hbKamar)} kamar bintang).`;
  let akomAction = 'Fokus pada peningkatan okupansi hari kerja, paket menginap tematik, dan kemitraan agenda wisata daerah.';
  let akomAgency = 'Disparbud & PHRI Daerah';
  let akomTarget = 'Pertahankan layanan & tingkatkan lama tinggal';

  if (hbUnit < meanHbUnit * 0.65 || hbKamar < meanHbKamar * 0.5) {
    akomStatus = 'high';
    akomHeadline = isNatureCluster
      ? `Destinasi alam kaya (${fmtInt(odtw)} ODTW), namun baru tersedia ${fmtInt(hbUnit)} hotel bintang (${fmtInt(hbKamar)} kamar).`
      : `Kapasitas hotel bintang masih tertinggal (${fmtInt(hbUnit)} unit / ${fmtInt(hbKamar)} kamar).`;
    akomAction = isNatureCluster
      ? 'Buka insentif investasi & percepatan izin OSS untuk hotel berbintang di zona penyangga wisata, sekaligus standarisasi homestay desa wisata.'
      : 'Berikan insentif fiskal daerah & skema KPBU untuk menarik investasi hotel bisnis/keluarga agar wisatawan tidak sekadar singgah.';
    akomAgency = 'DPMPTSP, Disparbud & Pemkab/Pemkot';
    akomTarget = `+${fmtInt(hbGapKamar)} kamar bintang (menuju rata-rata Jabar ${fmtInt(meanHbKamar)} kamar)`;
  } else if (hbKamar < meanHbKamar) {
    akomStatus = 'mid';
    akomHeadline = `Kamar hotel bintang (${fmtInt(hbKamar)}) masih di bawah rata-rata Jabar meski nonbintang ada ${fmtInt(hnbKamar)} kamar.`;
    akomAction = 'Dorong naik kelas akomodasi nonbintang melalui sertifikasi CHSE dan pembiayaan renovasi amenitas.';
    akomAgency = 'Disparbud & Perbankan Daerah';
    akomTarget = `+${fmtInt(hbGapKamar)} kamar bintang setara rata-rata provinsi`;
  }

  pillars.push({
    id: 'akomodasi',
    pillar: 'Akomodasi & Investasi',
    status: akomStatus,
    statusLabel: akomStatus === 'high' ? 'Prioritas Tinggi' : akomStatus === 'mid' ? 'Perlu Ditingkatkan' : 'Sudah Baik',
    metricSummary: `${fmtInt(hbUnit)} hotel bintang | ${fmtInt(hbKamar)} kamar`,
    metricPills: [
      { iconKey: 'Hotel Bintang', text: `${fmtInt(hbUnit)} hotel bintang` },
      { iconKey: 'Hotel Bintang', text: `${fmtInt(hbKamar)} kamar` }
    ],
    headline: akomHeadline,
    action: akomAction,
    agency: akomAgency,
    target: akomTarget
  });

  // 2. Aksesibilitas & Kewenangan Jalan
  const dominantLevel = jKab >= jProv && jKab >= jNegara ? 'Kabupaten/Kota' : jProv >= jNegara ? 'Provinsi' : 'Nasional';
  let jalanStatus = 'good';
  let jalanHeadline = `Jaringan jalan ${fmtInt(jalanKm)} km relatif memadai untuk menopang mobilitas wisata.`;
  let jalanAction = 'Jaga kemantapan permukaan jalan menuju titik wisata utama dan pasang rambu penunjuk destinasi yang seragam.';
  let jalanAgency = `Dinas PUPR ${reg.name}`;
  let jalanTarget = 'Pemeliharaan berkala koridor wisata';

  if (!isCity && (jalanKm < meanJalan * 0.8 || jalanPerOdtw < 12)) {
    jalanStatus = 'high';
    jalanHeadline = odtw >= 60
      ? `Rasio jalan per destinasi ketat (${fmtDec(jalanPerOdtw, 1)} km/ODTW; total ${fmtInt(jalanKm)} km untuk ${fmtInt(odtw)} ODTW).`
      : `Total panjang jalan (${fmtInt(jalanKm)} km) masih di bawah rata-rata Jawa Barat (${fmtInt(meanJalan)} km).`;
    jalanAction = `Prioritaskan pelebaran & pengaspalan jalan akses menuju simpul wisata utama. ${Math.round((jKab / Math.max(1, jalanKm)) * 100)}% ruas berstatus jalan ${dominantLevel}, sehingga eksekusi langsung berada di level ${dominantLevel}.`;
    jalanAgency = dominantLevel === 'Kabupaten/Kota'
      ? `Dinas PUPR ${reg.name} & Bappeda`
      : 'Dinas BMPR Prov. Jabar & Kementerian PUPR';
    jalanTarget = jalanKm < meanJalan
      ? `Tambah/tingkatkan +${fmtInt(Math.round(meanJalan - jalanKm))} km akses terkoneksi`
      : 'Peningkatan kualitas koridor wisata utama';
  } else if (jalanKm < meanJalan && !isCity) {
    jalanStatus = 'mid';
    jalanHeadline = `Panjang jalan ${fmtInt(jalanKm)} km sedikit di bawah rata-rata wilayah kabupaten (${fmtInt(meanJalan)} km).`;
    jalanAction = `Sinkronkan perbaikan ruas jalan kabupaten (${fmtInt(jKab)} km) dengan jalur kolektor provinsi (${fmtInt(jProv)} km) menuju sentra wisata.`;
    jalanAgency = `Dinas PUPR ${reg.name} & BMPR Jabar`;
    jalanTarget = 'Konektivitas mulus antar-kecamatan wisata';
  }

  pillars.push({
    id: 'jalan',
    pillar: 'Akses & Kewenangan Jalan',
    status: jalanStatus,
    statusLabel: jalanStatus === 'high' ? 'Prioritas Tinggi' : jalanStatus === 'mid' ? 'Perlu Ditingkatkan' : 'Sudah Baik',
    metricSummary: `${fmtInt(jalanKm)} km (Negara ${fmtInt(jNegara)} | Prov ${fmtInt(jProv)} | Kab/Kota ${fmtInt(jKab)})`,
    metricPills: [
      { iconKey: 'Jalan', text: `Total ${fmtInt(jalanKm)} km` },
      { iconKey: 'Jalan', text: `Negara ${fmtInt(jNegara)}` },
      { iconKey: 'Jalan', text: `Prov ${fmtInt(jProv)}` },
      { iconKey: 'Jalan', text: `Kab/Kota ${fmtInt(jKab)}` }
    ],
    headline: jalanHeadline,
    action: jalanAction,
    agency: jalanAgency,
    target: jalanTarget
  });

  // 3. Ekonomi Lokal & Kuliner
  const rmGap = Math.max(0, Math.round(meanRm - rmUnit));
  let rmStatus = 'good';
  let rmHeadline = `Ekosistem kuliner kuat (${fmtInt(rmUnit)} rumah makan/restoran), menjadi penarik utama belanja wisatawan.`;
  let rmAction = 'Kembangkan kalender festival gastronomi dan kurasi oleh-oleh lokal agar belanja makan-minum (33% porsi belanja) makin tinggi.';
  let rmAgency = 'Disparbud & Diskop UKM';
  let rmTarget = 'Pertahankan & naikkan kelas UMKM kuliner';

  if (rmUnit < meanRm * 0.55) {
    rmStatus = 'high';
    rmHeadline = `Pilihan kuliner formal masih minim (${fmtInt(rmUnit)} unit vs rata-rata Jabar ${fmtInt(meanRm)} unit), padahal bobotnya tertinggi di model.`;
    rmAction = 'Bangun sentra kuliner terpadu di koridor destinasi, fasilitasi modal kerja UMKM, dan berikan pelatihan higienitas serta pembayaran digital (QRIS).';
    rmAgency = 'Diskop UKM, Disparbud & Pemkab/Pemkot';
    rmTarget = `+${fmtInt(rmGap)} unit rumah makan/sentra kuliner aktif`;
  } else if (rmUnit < meanRm) {
    rmStatus = 'mid';
    rmHeadline = `Jumlah rumah makan (${fmtInt(rmUnit)} unit) masih di bawah rata-rata Jawa Barat (${fmtInt(meanRm)} unit).`;
    rmAction = 'Integrasikan tenant UMKM kuliner lokal ke dalam area parkir/rest area destinasi agar wisatawan berbelanja di lokasi.';
    rmAgency = 'Diskop UKM & Pengelola Destinasi';
    rmTarget = `+${fmtInt(rmGap)} unit menuju rata-rata provinsi`;
  }

  pillars.push({
    id: 'kuliner',
    pillar: 'Ekonomi Lokal & Sentra Kuliner',
    status: rmStatus,
    statusLabel: rmStatus === 'high' ? 'Prioritas Tinggi' : rmStatus === 'mid' ? 'Perlu Ditingkatkan' : 'Sudah Baik',
    metricSummary: `${fmtInt(rmUnit)} rumah makan & restoran`,
    metricPills: [
      { iconKey: 'Rumah Makan', text: `${fmtInt(rmUnit)} rumah makan & restoran` }
    ],
    headline: rmHeadline,
    action: rmAction,
    agency: rmAgency,
    target: rmTarget
  });

  // 4. Kesehatan & Keamanan Wisata (CHSE: Health & Safety)
  const klinikGap = Math.max(0, Math.round(meanKlinik - klinik));
  const lowKlinik = klinik < meanKlinik * 0.65;
  const highCrime = crimeRate > meanCrime * 1.1;
  let hsStatus = 'good';
  let hsHeadline = `Faskes (${fmtInt(klinik)} klinik, ${fmtInt(rsu)} RSU) & keamanan wilayah (${fmtInt(crimeRate)}/100 rb) berada di zona aman.`;
  let hsAction = 'Pertahankan layanan kegawatdaruratan wisata dan publikasikan jaminan rasa aman untuk menarik wisatawan keluarga & mancanegara.';
  let hsAgency = 'Dinkes & Polres Setempat';
  let hsTarget = 'Standar layanan darurat wisata 24 jam';

  if (lowKlinik || highCrime) {
    hsStatus = lowKlinik && highCrime ? 'high' : (klinik < meanKlinik * 0.45 ? 'high' : 'mid');
    const parts = [];
    if (lowKlinik) parts.push(`klinik pratama baru ${fmtInt(klinik)} unit (Jabar: ${fmtInt(meanKlinik)})`);
    if (highCrime) parts.push(`risiko kriminalitas ${fmtInt(crimeRate)}/100 rb (penyelesaian ${fmtDec(crimeSelesai, 0)}%)`);
    hsHeadline = `Aspek rasa aman & tanggap darurat perlu diperkuat: ${parts.join(' dan ')}.`;
    hsAction = `${lowKlinik ? 'Siagakan pos P3K/klinik satelit dan jejaring ambulans di klaster wisata alam. ' : ''}${highCrime ? `Tingkatkan patroli Polisi Pariwisata, penerangan jalan wisata, dan CCTV bersama ${reg.name === 'Bandung Barat' ? 'Polres Cimahi' : (ex.polres || 'Polres')}.` : ''}`.trim();
    hsAgency = `${lowKlinik ? 'Dinas Kesehatan' : ''}${lowKlinik && highCrime ? ' & ' : ''}${highCrime ? `${reg.name === 'Bandung Barat' ? 'Polres Cimahi' : (ex.polres || 'Polres')} / Satpol PP` : ''}`;
    hsTarget = lowKlinik ? `+${fmtInt(klinikGap)} fasilitas klinik/pos kesehatan wisata` : 'Penurunan crime rate & patroli wisata rutin';
  }

  pillars.push({
    id: 'chse_safety',
    pillar: 'Kesehatan & Keamanan Wisata',
    status: hsStatus,
    statusLabel: hsStatus === 'high' ? 'Prioritas Tinggi' : hsStatus === 'mid' ? 'Perlu Ditingkatkan' : 'Sudah Baik',
    metricSummary: `${fmtInt(klinik)} klinik | Crime rate ${fmtInt(crimeRate)}/100 rb`,
    metricPills: [
      { iconKey: 'Klinik Pratama', text: `${fmtInt(klinik)} klinik` },
      { iconKey: 'Kriminalitas', text: `Crime rate ${fmtInt(crimeRate)}/100 rb` }
    ],
    headline: hsHeadline,
    action: hsAction,
    agency: hsAgency,
    target: hsTarget
  });

  // 5. Kebersihan & Pengelolaan Sampah (CHSE: Cleanliness & Environment)
  let wasteStatus = 'good';
  let wasteHeadline = `Pengelolaan sampah terolah sudah cukup baik (${fmtDec(sampahPct, 1)}% dari ${fmtDec(sampahTon, 0)} ton/hari).`;
  let wasteAction = 'Pertahankan pemilahan sampah di objek wisata dan terapkan kampanye wisata bebas plastik sekali pakai.';
  let wasteAgency = 'Dinas Lingkungan Hidup (DLH)';
  let wasteTarget = 'Jaga rasio terolah di atas 35%';

  if (sampahPct < 15) {
    wasteStatus = 'high';
    wasteHeadline = `Pengolahan sampah masih kritis: baru ${fmtDec(sampahPct, 1)}% terolah dari timbulan ${fmtDec(sampahTon, 0)} ton/hari.`;
    wasteAction = 'Bangun unit TPS3R dan bank sampah khusus di kawasan wisata padat pengunjung agar penumpukan sampah tidak merusak citra destinasi alam.';
    wasteAgency = `DLH ${reg.name} & Pokdarwis`;
    wasteTarget = 'Naikkan pengolahan sampah wisata minimal menuju 25–30%';
  } else if (sampahPct < 30) {
    wasteStatus = 'mid';
    wasteHeadline = `Baru ${fmtDec(sampahPct, 1)}% timbulan sampah terolah (${fmtDec(sampahTon, 0)} ton/hari); masih rentan saat musim liburan.`;
    wasteAction = 'Tambah armada angkut akhir pekan dan sediakan titik pemilahan sampah terpilah di area kuliner & parkir wisata.';
    wasteAgency = `DLH ${reg.name} & Pengelola ODTW`;
    wasteTarget = 'Tingkatkan pengolahan terfasilitasi di atas 30%';
  }

  pillars.push({
    id: 'chse_waste',
    pillar: 'Kebersihan & Pengelolaan Sampah',
    status: wasteStatus,
    statusLabel: wasteStatus === 'high' ? 'Prioritas Tinggi' : wasteStatus === 'mid' ? 'Perlu Ditingkatkan' : 'Sudah Baik',
    metricSummary: `${fmtDec(sampahPct, 1)}% terolah (${fmtDec(sampahTon, 0)} ton/hari)`,
    metricPills: [
      { iconKey: 'Sampah', text: `${fmtDec(sampahPct, 1)}% terolah` },
      { iconKey: 'Sampah', text: `${fmtDec(sampahTon, 0)} ton/hari` }
    ],
    headline: wasteHeadline,
    action: wasteAction,
    agency: wasteAgency,
    target: wasteTarget
  });

  const rankWeight = { high: 0, mid: 1, good: 2 };
  pillars.sort((a, b) => rankWeight[a.status] - rankWeight[b.status]);
  return pillars;
}

export function findRoleModel(reg, data) {
  const candidates = data.regions.filter(r => r.name !== reg.name && r.y_total > reg.y_total * 1.15);
  if (!candidates.length) {
    return {
      isTopPerformer: true,
      peer: null,
      summary: `${reg.name} termasuk jajaran wilayah dengan kunjungan tertinggi di Jawa Barat (${fmtDec(reg.y_total / 1e6, 2)} juta wisatawan). Fokus utama bukan mengejar volume, melainkan menaikkan kualitas belanja dan lama tinggal.`
    };
  }

  const regOdtw = reg.metrics[KEY_ODTW]?.val ?? 1;
  const scored = candidates.map(c => {
    const cOdtw = c.metrics[KEY_ODTW]?.val ?? 1;
    const odtwDiff = Math.abs(cOdtw - regOdtw) / Math.max(regOdtw, 20);
    const sameClusterBonus = c.cluster === reg.cluster ? -0.35 : 0;
    const visitBonus = -(c.y_total / 1e7) * 0.4;
    return { peer: c, score: odtwDiff + sameClusterBonus + visitBonus };
  }).sort((a, b) => a.score - b.score);

  const peer = scored[0].peer;
  const peerHb = peer.metrics[KEY_HB_KAMAR]?.val ?? 0;
  const regHb = reg.metrics[KEY_HB_KAMAR]?.val ?? 0;
  const peerRm = peer.metrics[KEY_RM]?.val ?? 0;
  const regRm = reg.metrics[KEY_RM]?.val ?? 0;
  const peerKlinik = peer.metrics[KEY_KLINIK]?.val ?? 0;
  const regKlinik = reg.metrics[KEY_KLINIK]?.val ?? 0;

  const gaps = [];
  if (peerHb > regHb * 1.2) gaps.push('kapasitas kamar hotel bintang');
  if (peerRm > regRm * 1.2) gaps.push('jumlah rumah makan/kuliner');
  if (peerKlinik > regKlinik * 1.2) gaps.push('sebaran fasilitas klinik');

  const summary = `${peer.name} berhasil menarik ${fmtDec(peer.y_total / 1e6, 2)} juta wisatawan (${fmtDec(peer.y_total / Math.max(1, reg.y_total), 1)}x lebih tinggi dari ${reg.name}) terutama karena unggul pada ${gaps.length ? gaps.join(', ') : 'kesiapan infrastruktur penunjang wisata'}.`;

  return { isTopPerformer: false, peer, summary };
}

export function buildPolicyBriefText(reg, playbook, roleModel, quadrant) {
  const wastedRp = reg.wasted?.wasted_value_rp || 0;
  const top3 = playbook.slice(0, 3);
  const lines = [
    `RINGKASAN KEBIJAKAN PARIWISATA 2025: ${reg.name.toUpperCase()}`,
    `==================================================`,
    `• Realisasi Kunjungan 2025 : ${fmtInt(reg.y_total)} wisatawan (${fmtInt(reg.metrics[KEY_ODTW]?.val ?? 0)} ODTW)`,
    `• Potensi Ekonomi Diraih   : ${wastedRp > 0 ? fmtRpShort(wastedRp) : 'Sudah melampaui benchmark provinsi'}`,
    `• Skor Kesiapan Infrastruktur: ${quadrant.readiness}/100 (${quadrant.label})`,
    ``,
    `3 PRIORITAS AKSI PEMERINTAH:`,
    ...top3.map((p, i) => `${i + 1}. [${p.statusLabel}] ${p.pillar}\n   - Temuan : ${p.headline}\n   - Aksi   : ${p.action}\n   - Instansi: ${p.agency}`),
    ``,
    `BENCHMARK DAERAH ACUAN:`,
    roleModel.isTopPerformer ? roleModel.summary : `${roleModel.peer.name}: ${roleModel.summary}`
  ];
  return lines.join('\n');
}
