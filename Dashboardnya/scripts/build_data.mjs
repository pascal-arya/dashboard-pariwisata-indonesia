import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DASH_DIR = path.resolve(__dirname, '..');
const ROOT_DIR = path.resolve(DASH_DIR, '..');

const ORIG_KEYS = [
  'Jumlah Akomodasi yang Tersedia pada Hotel Nonbintang',
  'Jumlah Kamar yang Tersedia pada Hotel Nonbintang',
  'Jumlah Tempat Tidur yang Tersedia pada Hotel Nonbintang',
  'Jumlah Akomodasi yang Tersedia pada Hotel Bintang',
  'Jumlah Kamar yang Tersedia pada Hotel Bintang',
  'Jumlah Tempat Tidur yang Tersedia pada Hotel Bintang',
  'Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)',
  'Jumlah Rumah Sakit Umum',
  'Jumlah Rumah Sakit Khusus',
  'Jumlah Puskesmas Rawat Inap',
  'Jumlah Puskesmas Non Rawat Inap',
  'Jumlah Klinik Pratama',
  'Jumlah Posyandu'
];

const NEW_VARS = [
  { key: 'Jumlah Rumah Makan dan Restoran', label: 'Rumah Makan & Restoran', unit: 'unit' },
  { key: 'Panjang Jalan (km)', label: 'Panjang Jalan (km)', unit: 'km' },
  { key: 'Risiko Kriminalitas (Crime Rate)', label: 'Risiko Kriminalitas (Crime Rate)', unit: 'per 100 rb' }
];

// Minimal pure-Node ZIP reader for .xlsx
function readZipEntries(filePath) {
  const buf = fs.readFileSync(filePath);
  // Locate End of Central Directory (0x06054b50)
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Invalid ZIP: EOCD not found');
  const cdOffset = buf.readUInt32LE(eocd + 16);
  const totalEntries = buf.readUInt16LE(eocd + 10);
  const entries = {};
  let ptr = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) break;
    const method = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localOffset = buf.readUInt32LE(ptr + 42);
    const name = buf.toString('utf8', ptr + 46, ptr + 46 + nameLen);
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const compData = buf.subarray(dataStart, dataStart + compSize);
    const raw = method === 0 ? compData : zlib.inflateRawSync(compData);
    entries[name] = raw.toString('utf8');
    ptr += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

function decodeXmlEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function parseXlsxSheets(xlsxPath) {
  const entries = readZipEntries(xlsxPath);
  const strings = [];
  if (entries['xl/sharedStrings.xml']) {
    const siMatches = entries['xl/sharedStrings.xml'].match(/<si\b[\s\S]*?<\/si>/g) || [];
    for (const si of siMatches) {
      const tMatches = si.match(/<t\b[^>]*>([\s\S]*?)<\/t>/g) || [];
      const text = tMatches.map(t => decodeXmlEntities(t.replace(/<t\b[^>]*>|<\/t>/g, ''))).join('');
      strings.push(text);
    }
  }
  const wbXml = entries['xl/workbook.xml'];
  const relsXml = entries['xl/_rels/workbook.xml.rels'];
  const relMap = {};
  for (const m of relsXml.matchAll(/<Relationship\b([^>]+)\/>/g)) {
    const attrs = m[1];
    const id = attrs.match(/Id="([^"]+)"/)?.[1];
    const target = attrs.match(/Target="([^"]+)"/)?.[1];
    if (id && target) relMap[id] = target.replace(/^\/?xl\//, 'xl/').replace(/^(?!xl\/)/, 'xl/');
  }
  const sheets = {};
  for (const m of wbXml.matchAll(/<sheet\b([^>]+)\/>/g)) {
    const attrs = m[1];
    const name = attrs.match(/name="([^"]+)"/)?.[1];
    const rid = attrs.match(/r:id="([^"]+)"/)?.[1];
    if (!name || !rid || !relMap[rid]) continue;
    const xml = entries[relMap[rid]];
    const rows = [];
    for (const rm of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const rowCells = {};
      let maxCol = 0;
      for (const cm of rm[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
        const cAttrs = cm[1];
        const ref = cAttrs.match(/r="([A-Z]+)\d+"/)?.[1] || 'A';
        let colIdx = 0;
        for (let k = 0; k < ref.length; k++) colIdx = colIdx * 26 + (ref.charCodeAt(k) - 64);
        colIdx -= 1;
        if (colIdx > maxCol) maxCol = colIdx;
        const type = cAttrs.match(/t="([^"]+)"/)?.[1];
        const vMatch = cm[2].match(/<v>([\s\S]*?)<\/v>/);
        if (!vMatch) {
          rowCells[colIdx] = null;
        } else if (type === 's') {
          rowCells[colIdx] = strings[Number(vMatch[1])];
        } else {
          const num = Number(vMatch[1]);
          rowCells[colIdx] = Number.isNaN(num) ? vMatch[1] : num;
        }
      }
      const arr = Array.from({ length: maxCol + 1 }, (_, idx) => (idx in rowCells ? rowCells[idx] : null));
      rows.push(arr);
    }
    sheets[name] = rows;
  }
  return sheets;
}

// Statistical helpers: Jacobi eigendecomposition & exact F/t p-values
function jacobiEigen(A) {
  const n = A.length;
  const V = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  const M = A.map(r => r.slice());
  for (let iter = 0; iter < 250 * n * n; iter++) {
    let p = 0, q = 1, max = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(M[i][j]) > max) {
          max = Math.abs(M[i][j]);
          p = i;
          q = j;
        }
      }
    }
    if (max < 1e-12) break;
    const diff = M[q][q] - M[p][p];
    let t;
    if (Math.abs(M[p][q]) < Math.abs(diff) * 1e-36) {
      t = M[p][q] / diff;
    } else {
      const phi = diff / (2 * M[p][q]);
      t = (1 / (Math.abs(phi) + Math.sqrt(phi * phi + 1))) * (phi < 0 ? -1 : 1);
    }
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;
    const tau = s / (1 + c);
    const h = t * M[p][q];
    M[p][p] -= h;
    M[q][q] += h;
    M[p][q] = M[q][p] = 0;
    for (let r = 0; r < n; r++) {
      if (r !== p && r !== q) {
        const g = M[r][p], k = M[r][q];
        M[r][p] = M[p][r] = g - s * (k + g * tau);
        M[r][q] = M[q][r] = k + s * (g - k * tau);
      }
      const vp = V[r][p], vq = V[r][q];
      V[r][p] = vp - s * (vq + vp * tau);
      V[r][q] = vq + s * (vp - vq * tau);
    }
  }
  const eig = M.map((r, i) => ({ val: r[i], vec: V.map(row => row[i]) }));
  eig.sort((a, b) => b.val - a.val);
  return eig;
}

function logGamma(z) {
  const g = 7;
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) x += p[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

function betacf(a, b, x) {
  const MAXIT = 200;
  const EPS = 3e-12;
  const FPMIN = 1e-30;
  const qab = a + b, qap = a + 1, qam = a - 1;
  let c = 1, d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

function betainc(a, b, x) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a;
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

function pValueF(f, df1, df2) {
  const x = df2 / (df2 + df1 * f);
  return betainc(df2 / 2, df1 / 2, x);
}

function pValueT(t, df) {
  const x = df / (df + t * t);
  return betainc(df / 2, 0.5, x);
}

function pearsonR(xs, ys) {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  return num / Math.sqrt(dx * dy);
}

function calcMedian(sortedArr) {
  const n = sortedArr.length;
  if (!n) return 0;
  const mid = Math.floor(n / 2);
  return n % 2 === 0 ? (sortedArr[mid - 1] + sortedArr[mid]) / 2 : sortedArr[mid];
}

// Deterministic K-Means (k=4) with multiple seeded initializations
function runKMeans(points, k = 4) {
  const n = points.length;
  const dim = points[0].length;
  let bestLabels = null;
  let bestSse = Infinity;

  // Try deterministic seeds: spread indices + farthest-first
  const seedsList = [];
  for (let s = 0; s < n; s++) {
    // Farthest-first traversal starting from s
    const chosen = [s];
    while (chosen.length < k) {
      let farIdx = 0, farDist = -1;
      for (let i = 0; i < n; i++) {
        if (chosen.includes(i)) continue;
        let minD = Infinity;
        for (const c of chosen) {
          let d = 0;
          for (let j = 0; j < dim; j++) d += (points[i][j] - points[c][j]) ** 2;
          if (d < minD) minD = d;
        }
        if (minD > farDist) {
          farDist = minD;
          farIdx = i;
        }
      }
      chosen.push(farIdx);
    }
    seedsList.push(chosen);
  }

  for (const seeds of seedsList) {
    let centroids = seeds.map(idx => points[idx].slice());
    let labels = new Array(n).fill(0);
    for (let iter = 0; iter < 100; iter++) {
      let changed = false;
      for (let i = 0; i < n; i++) {
        let bestC = 0, bestD = Infinity;
        for (let c = 0; c < k; c++) {
          let d = 0;
          for (let j = 0; j < dim; j++) d += (points[i][j] - centroids[c][j]) ** 2;
          if (d < bestD) {
            bestD = d;
            bestC = c;
          }
        }
        if (labels[i] !== bestC) {
          labels[i] = bestC;
          changed = true;
        }
      }
      const nextCentroids = Array.from({ length: k }, () => new Array(dim).fill(0));
      const counts = new Array(k).fill(0);
      for (let i = 0; i < n; i++) {
        const c = labels[i];
        counts[c]++;
        for (let j = 0; j < dim; j++) nextCentroids[c][j] += points[i][j];
      }
      for (let c = 0; c < k; c++) {
        if (counts[c] > 0) {
          for (let j = 0; j < dim; j++) nextCentroids[c][j] /= counts[c];
        } else {
          nextCentroids[c] = centroids[c].slice();
        }
      }
      centroids = nextCentroids;
      if (!changed) break;
    }
    if (new Set(labels).size < k) continue;
    let sse = 0;
    for (let i = 0; i < n; i++) {
      const c = labels[i];
      for (let j = 0; j < dim; j++) sse += (points[i][j] - centroids[c][j]) ** 2;
    }
    if (sse < bestSse - 1e-9) {
      bestSse = sse;
      bestLabels = labels.slice();
    }
  }
  return bestLabels;
}

// --- MAIN ---
const baseData = JSON.parse(fs.readFileSync(path.join(DASH_DIR, 'src/data/data.json'), 'utf8'));
const baseVarMap = Object.fromEntries(baseData.variables.map(v => [v.key, v]));

// 1. Parse Panjang Jalan 2025
const jalanPath = path.join(ROOT_DIR, 'Panjang Jalan', 'Panjang Jalan Menurut Kabupaten_Kota dan Tingkat Kewenangan Pemerintahan di Provinsi Jawa Barat (km), 2025.csv');
const jalanLines = fs.readFileSync(jalanPath, 'utf8').trim().split(/\r?\n/);
const jalanData = {};
for (let i = 1; i < jalanLines.length; i++) {
  const c = jalanLines[i].split(',');
  const name = (c[0] || '').trim();
  if (!name || ['Jawa Barat', 'Keterangan', 'Angka Sementara'].includes(name)) continue;
  jalanData[name] = {
    negara: Number(c[1]),
    provinsi: Number(c[2]),
    kabkota: Number(c[3]),
    total: Number(c[4])
  };
}

// 2. Parse Rumah Makan & Restoran 2025
const rmPath = path.join(ROOT_DIR, '8.5 Rumah Makan dan Restoran.csv');
const rmLines = fs.readFileSync(rmPath, 'utf8').trim().split(/\r?\n/);
const rmData = {};
for (let i = 1; i < rmLines.length; i++) {
  const c = rmLines[i].split(',');
  if (c[1] === 'Provinsi') continue;
  const name = c[1] === 'Kota' ? `Kota ${c[0].trim()}` : c[0].trim();
  rmData[name] = Number(c[6]); // 2025
}

// 3. Parse Kriminalitas 2025
const crimPath = path.join(ROOT_DIR, '4.4.1 Kriminalitas Risiko Tindak Kejahatan.csv');
const crimLines = fs.readFileSync(crimPath, 'utf8').trim().split(/\r?\n/);
const POLRES_MAP = {
  'POLRESTABES BANDUNG': ['Kota Bandung'],
  'POLRESTA BOGOR KOTA': ['Kota Bogor'],
  'POLRES BOGOR': ['Bogor'],
  'POLRES SUKABUMI KOTA': ['Kota Sukabumi'],
  'POLRES SUKABUMI': ['Sukabumi'],
  'POLRES CIANJUR': ['Cianjur'],
  'POLRES PURWAKARTA': ['Purwakarta'],
  'POLRES KARAWANG': ['Karawang'],
  'POLRES SUBANG': ['Subang'],
  'POLRES CIMAHI': ['Kota Cimahi', 'Bandung Barat'],
  'POLRESTA BANDUNG': ['Bandung'],
  'POLRES SUMEDANG': ['Sumedang'],
  'POLRES GARUT': ['Garut'],
  'POLRES TASIKMALAYA KOTA': ['Kota Tasikmalaya'],
  'POLRES TASIKMALAYA': ['Tasikmalaya'],
  'POLRES CIAMIS': ['Ciamis'],
  'POLRES KOTA BANJAR': ['Kota Banjar'],
  'POLRES PANGANDARAN': ['Pangandaran'],
  'POLRESTA CIREBON': ['Cirebon'],
  'POLRES CIREBON KOTA': ['Kota Cirebon'],
  'POLRES MAJALENGKA': ['Majalengka'],
  'POLRES INDRAMAYU': ['Indramayu'],
  'POLRES KUNINGAN': ['Kuningan']
};
const crimData = {};
for (let i = 1; i < crimLines.length; i++) {
  const c = crimLines[i].split(',');
  const polres = (c[0] || '').trim();
  const targets = POLRES_MAP[polres];
  if (!targets) continue;
  for (const t of targets) {
    crimData[t] = {
      polres,
      crime_rate_2025: Number(c[8]),
      crime_selesai_pct_2025: Number(c[12])
    };
  }
}

// 3b. Parse Timbulan Sampah 2025 (27 Kab/Kota, CHSE Cleanliness)
const sampahPath = path.join(ROOT_DIR, '4.5.11 Timbulan Sampah.csv');
const sampahLines = fs.readFileSync(sampahPath, 'utf8').trim().split(/\r?\n/);
const sampahData = {};
for (let i = 1; i < sampahLines.length; i++) {
  const c = sampahLines[i].split(',');
  const raw = (c[0] || '').trim();
  if (!raw || raw === 'Jawa Barat') continue;
  const name = raw.startsWith('Kabupaten ') ? raw.slice(10) : raw;
  sampahData[name] = {
    total_ton_hari: Number(c[1]),
    terolah_ton_hari: Number(c[2]),
    terolah_pct: Number(c[3])
  };
}

// 4. Parse Wasted Value 2025 Excel
const xlsxPath = path.join(ROOT_DIR, 'Data_Pariwisata_Jabar_2025_WastedValue.xlsx');
const sheets = parseXlsxSheets(xlsxPath);
const lookerRows = sheets['Looker_Data_2025'];
const wastedByReg = {};
const wastedAllRegions = [];
for (let i = 1; i < lookerRows.length; i++) {
  const r = lookerRows[i];
  if (!r || !r[2]) continue;
  const rawName = String(r[2]).trim();
  const name = rawName.startsWith('Kab. ') ? rawName.slice(5) : rawName;
  const item = {
    name,
    raw_name: rawName,
    tipe: r[3],
    klaster_ketimpangan: r[4],
    jumlah_odtw: Number(r[5]),
    kunjungan_wisnus: Number(r[6]),
    kunjungan_wisman: Number(r[7]),
    total_kunjungan: Number(r[8]),
    kunjungan_per_odtw: Number(r[9]),
    target_ideal_kunjungan: Number(r[10]),
    wasted_kunjungan: Number(r[11]),
    valuasi_aktual_rp: Number(r[12]),
    potensi_valuasi_rp: Number(r[13]),
    wasted_value_rp: Number(r[14])
  };
  wastedByReg[name] = item;
  wastedAllRegions.push(item);
}

const totalKunjungan27 = wastedAllRegions.reduce((s, r) => s + r.total_kunjungan, 0);
const totalOdtw27 = wastedAllRegions.reduce((s, r) => s + r.jumlah_odtw, 0);
const valuasiAktual27 = wastedAllRegions.reduce((s, r) => s + r.valuasi_aktual_rp, 0);
const potensiValuasi27 = wastedAllRegions.reduce((s, r) => s + r.potensi_valuasi_rp, 0);
const wastedPotential27 = wastedAllRegions.reduce((s, r) => s + r.wasted_value_rp, 0);

const asumsiRows = sheets['Asumsi_Sumber'] || [];
const findAsumsi = (prefix) => asumsiRows.find(r => r && r[0] && String(r[0]).startsWith(prefix)) || [];
const klasterOrder = ['Mapan / Unggulan', 'Potensi Tinggi - Kunjungan Rendah', 'Lainnya / Berkembang'];
const clustersWasted = klasterOrder.map(kl => {
  const mem = wastedAllRegions.filter(r => r.klaster_ketimpangan === kl);
  return {
    klaster: kl,
    jumlah_daerah: mem.length,
    total_odtw: mem.reduce((s, r) => s + r.jumlah_odtw, 0),
    kunjungan_aktual: mem.reduce((s, r) => s + r.total_kunjungan, 0),
    wasted_potential_rp: mem.reduce((s, r) => s + r.wasted_value_rp, 0)
  };
});

const wastedSummary = {
  coverage_count: wastedAllRegions.length,
  total_kunjungan: totalKunjungan27,
  total_odtw: totalOdtw27,
  valuasi_aktual_rp: valuasiAktual27,
  potensi_valuasi_maks_rp: potensiValuasi27,
  wasted_potential_rp: wastedPotential27,
  spend_per_visit_rp: Number(findAsumsi('Total Pengeluaran')[1] || 1456330),
  benchmark_per_odtw: Number(findAsumsi('Benchmark Kunjungan')[1] || 52120.77),
  source_url: String(findAsumsi('Sumber Data')[3] || ''),
  clusters_wasted: clustersWasted,
  assumptions: ['Akomodasi', 'Makanan / Minuman', 'Cinderamata', 'Jasa Hiburan'].map(prefix => {
    const row = findAsumsi(prefix);
    return {
      komponen: String(row[0] || prefix),
      nilai_rp: Number(row[1] || 0),
      keterangan: String(row[3] || '')
    };
  })
};

// 5. Filter modeled regions to complete cases (n=21)
const naReasons = {
  'Tasikmalaya': 'Data Hotel Bintang 2025: NA',
  'Kota Cimahi': 'Data Hotel Bintang 2025: NA',
  'Kota Banjar': 'Data Hotel Bintang 2025: NA',
  'Bekasi': 'Data Kriminalitas Polda Jabar 2025: NA (Wilayah Polda Metro Jaya)',
  'Kota Bekasi': 'Data Kriminalitas Polda Jabar 2025: NA (Wilayah Polda Metro Jaya)',
  'Kota Depok': 'Data Kriminalitas Polda Jabar 2025: NA (Wilayah Polda Metro Jaya)'
};

const modeledRegions = baseData.regions.filter(r => crimData[r.name] !== undefined);
const allVarDefs = [
  ...ORIG_KEYS.map(k => ({ key: k, label: baseVarMap[k].label, unit: null })),
  ...NEW_VARS
];
const n = modeledRegions.length;
const p = allVarDefs.length;

const getRawVal = (reg, key) => {
  if (key === 'Panjang Jalan (km)') return jalanData[reg.name].total;
  if (key === 'Jumlah Rumah Makan dan Restoran') return rmData[reg.name];
  if (key === 'Risiko Kriminalitas (Crime Rate)') return crimData[reg.name].crime_rate_2025;
  return reg.metrics[key].val;
};

// 6. Standardize X & run PCA (4 PCs)
const X = modeledRegions.map(r => allVarDefs.map(v => getRawVal(r, v.key)));
const y = modeledRegions.map(r => r.y_total);

const means = allVarDefs.map((_, j) => X.reduce((s, row) => s + row[j], 0) / n);
const stds = allVarDefs.map((_, j) => Math.sqrt(X.reduce((s, row) => s + (row[j] - means[j]) ** 2, 0) / (n - 1)));
const Z = X.map(row => row.map((val, j) => (val - means[j]) / stds[j]));

const corrMat = Array.from({ length: p }, (_, i) =>
  Array.from({ length: p }, (_, j) => Z.reduce((s, row) => s + row[i] * row[j], 0) / (n - 1))
);

const eig = jacobiEigen(corrMat);
const kPC = 4;

// Deterministic sign alignment for the 4 PCs
const anchorKeys = [
  'Jumlah Tempat Tidur yang Tersedia pada Hotel Bintang',
  'Panjang Jalan (km)',
  'Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)',
  'Jumlah Rumah Makan dan Restoran'
];
for (let c = 0; c < kPC; c++) {
  const jIdx = allVarDefs.findIndex(v => v.key === anchorKeys[c]);
  if (jIdx >= 0 && eig[c].vec[jIdx] < 0) {
    eig[c].vec = eig[c].vec.map(v => -v);
  }
}

const totalEig = eig.reduce((s, e) => s + e.val, 0);
const explainedVarPct = (eig.slice(0, kPC).reduce((s, e) => s + e.val, 0) / totalEig) * 100;

// PC scores (n x 4)
const T = Z.map(row => eig.slice(0, kPC).map(e => row.reduce((s, v, j) => s + v * e.vec[j], 0)));

// 7. OLS PCR: y ~ intercept + b0*PC1 + b1*PC2 + b2*PC3 + b3*PC4
const yMean = y.reduce((a, b) => a + b, 0) / n;
const yStd = Math.sqrt(y.reduce((s, v) => s + (v - yMean) ** 2, 0) / (n - 1));
const intercept = yMean;
const betas = [];
for (let c = 0; c < kPC; c++) {
  const num = T.reduce((s, row, i) => s + row[c] * (y[i] - yMean), 0);
  const den = T.reduce((s, row) => s + row[c] * row[c], 0);
  betas.push(num / den);
}

const yHat = T.map(row => intercept + row.reduce((s, v, c) => s + v * betas[c], 0));
const ssTot = y.reduce((s, v) => s + (v - yMean) ** 2, 0);
const ssRes = y.reduce((s, v, i) => s + (v - yHat[i]) ** 2, 0);
const r2 = 1 - ssRes / ssTot;
const df1 = kPC, df2 = n - kPC - 1;
const fStat = (r2 / df1) / ((1 - r2) / df2);
const overallP = pValueF(fStat, df1, df2);
const s2 = ssRes / df2;

const pcLabels = [
  'Hotel & Urban',
  'Akses Jalan, ODTW & Wilayah',
  'ODTW vs Faskes Umum',
  'Kuliner & Faskes Rawat Inap'
];
const pcStats = betas.map((bc, c) => {
  const den = T.reduce((s, row) => s + row[c] * row[c], 0);
  const se = Math.sqrt(s2 / den);
  const tStat = bc / se;
  const pVal = pValueT(tStat, df2);
  const loadings = allVarDefs
    .map((v, j) => ({ label: v.label, key: v.key, loading: eig[c].vec[j] }))
    .sort((a, b) => Math.abs(b.loading) - Math.abs(a.loading));
  return {
    idx: c + 1,
    label: pcLabels[c],
    eig: Number(eig[c].val.toFixed(4)),
    var_pct: Number(((eig[c].val / totalEig) * 100).toFixed(2)),
    t_stat: Number(tStat.toFixed(4)),
    p_val: Number(pVal.toFixed(4)),
    sig: pVal < 0.05,
    top_vars: loadings.slice(0, 4).map(x => ({
      label: x.label,
      dir: x.loading >= 0 ? 'up' : 'down',
      loading: Number(x.loading.toFixed(3))
    }))
  };
});

// 8. Variable importance beta & correlations
const variables = allVarDefs.map((v, j) => {
  let impBeta = 0;
  for (let c = 0; c < kPC; c++) impBeta += eig[c].vec[j] * (betas[c] / yStd);
  const colVals = X.map(row => row[j]);
  const corrY = pearsonR(colVals, y);
  return {
    key: v.key,
    label: v.label,
    jabar_mean: Number(means[j].toFixed(2)),
    jabar_std: Number(stds[j].toFixed(2)),
    corr_y: Number(corrY.toFixed(4)),
    imp_beta: Number(impBeta.toFixed(4)),
    high_imp: impBeta >= 0.05
  };
});
const varMetaMap = Object.fromEntries(variables.map(v => [v.key, v]));

// 9. K-Means (k=4) on 4 PC scores
const rawLabels = runKMeans(T, 4);
const rawGroups = [0, 1, 2, 3].map(cid => {
  const idxs = rawLabels.map((l, i) => (l === cid ? i : -1)).filter(i => i >= 0);
  const names = idxs.map(i => modeledRegions[i].name);
  const avgOdtw = idxs.reduce((s, i) => s + getRawVal(modeledRegions[i], 'Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)'), 0) / idxs.length;
  const avgHotel = idxs.reduce((s, i) => s + getRawVal(modeledRegions[i], 'Jumlah Kamar yang Tersedia pada Hotel Bintang'), 0) / idxs.length;
  return { cid, idxs, names, avgOdtw, avgHotel };
});

// Semantic cluster assignment
const semanticMap = {};
const metroGrp = rawGroups.find(g => g.names.includes('Kota Bandung'));
semanticMap[metroGrp.cid] = 3;
const rem1 = rawGroups.filter(g => g.cid !== metroGrp.cid);
const wisataGrp = rem1.find(g => g.names.includes('Pangandaran')) || rem1.slice().sort((a, b) => b.avgOdtw - a.avgOdtw)[0];
semanticMap[wisataGrp.cid] = 1; // Wisata Alam
const rem2 = rem1.filter(g => g.cid !== wisataGrp.cid).sort((a, b) => b.avgHotel - a.avgHotel);
semanticMap[rem2[0].cid] = 0; // Urban/Industri
semanticMap[rem2[1].cid] = 2; // Berkembang

const CLUSTER_META = {
  0: { short: 'Urban/Industri', name: 'Cluster 0: Kawasan Urban & Penyangga', color: '#f59e0b' },
  1: { short: 'Wisata Alam', name: 'Cluster 1: Destinasi Wisata Alam & Rekreasi Utama', color: '#10b981' },
  2: { short: 'Berkembang', name: 'Cluster 2: Daerah Berkembang & Day-Trip', color: '#60a5fa' },
  3: { short: 'Metropolitan', name: 'Cluster 3: Pusat Pariwisata Metropolitan & MICE', color: '#8b5cf6' }
};

const clusterLabels = rawLabels.map(l => semanticMap[l]);

// Compute cluster means for every variable
const clusterMeans = {};
for (let c = 0; c < 4; c++) {
  const idxs = clusterLabels.map((l, i) => (l === c ? i : -1)).filter(i => i >= 0);
  clusterMeans[c] = {};
  allVarDefs.forEach((v, j) => {
    clusterMeans[c][v.key] = idxs.reduce((s, i) => s + X[i][j], 0) / idxs.length;
  });
}

// 10. Build final region objects
const regions = modeledRegions.map((reg, i) => {
  const cId = clusterLabels[i];
  const cMeta = CLUSTER_META[cId];
  const metrics = {};
  allVarDefs.forEach((v, j) => {
    const val = X[i][j];
    const z = Z[i][j];
    const cMean = clusterMeans[cId][v.key];
    const gapCPct = cMean > 0 ? ((val - cMean) / cMean) * 100 : 0;
    const hiImp = varMetaMap[v.key].high_imp;
    const hiPerf = z >= 0;
    const q = hiImp ? (hiPerf ? 'Q2' : 'Q1') : (hiPerf ? 'Q4' : 'Q3');
    metrics[v.key] = {
      val: Number(val.toFixed(2)),
      z: Number(z.toFixed(3)),
      c_mean: Number(cMean.toFixed(2)),
      gap_c_pct: Number(gapCPct.toFixed(1)),
      q
    };
  });

  return {
    name: reg.name,
    y_nusan: reg.y_nusan,
    y_manca: reg.y_manca,
    y_total: reg.y_total,
    cluster: cId,
    cluster_short: cMeta.short,
    cluster_name: cMeta.name,
    cluster_color: cMeta.color,
    pcs: T[i].map(v => Number(v.toFixed(4))),
    metrics,
    extra: {
      jalan_negara_km: jalanData[reg.name].negara,
      jalan_provinsi_km: jalanData[reg.name].provinsi,
      jalan_kabkota_km: jalanData[reg.name].kabkota,
      polres: crimData[reg.name].polres,
      crime_selesai_pct_2025: crimData[reg.name].crime_selesai_pct_2025,
      sampah_ton_hari: sampahData[reg.name]?.total_ton_hari ?? null,
      sampah_terolah_ton: sampahData[reg.name]?.terolah_ton_hari ?? null,
      sampah_terolah_pct: sampahData[reg.name]?.terolah_pct ?? null
    },
    wasted: wastedByReg[reg.name] || null
  };
});

// Summary & paradox metrics for n=21
const realisasiTotal = y.reduce((a, b) => a + b, 0);
const potensiOptimalTotal = y.reduce((s, yi, i) => s + Math.max(yi, yHat[i]), 0);
const potensiGapTotal = potensiOptimalTotal - realisasiTotal;
const potensiGapPct = (potensiGapTotal / realisasiTotal) * 100;

const odtwSorted = regions.map(r => r.metrics['Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)'].val).sort((a, b) => a - b);
const ySorted = regions.map(r => r.y_total).sort((a, b) => a - b);
const medOdtw = calcMedian(odtwSorted);
const medY = calcMedian(ySorted);
const paradoxHL = regions.filter(r => r.metrics['Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)'].val >= medOdtw && r.y_total < medY).length;
const paradoxLH = regions.filter(r => r.metrics['Jumlah Potensi Obyek Daya Tarik Wisata (ODTW)'].val < medOdtw && r.y_total >= medY).length;

const modelSummary = {
  n_regions: n,
  n_variables: p,
  r2: Number(r2.toFixed(4)),
  r2_pct: Number((r2 * 100).toFixed(2)),
  f_stat: Number(fStat.toFixed(3)),
  p_value: Number(overallP.toFixed(4)),
  explained_var_pct: Number(explainedVarPct.toFixed(1)),
  intercept: Number(intercept.toFixed(2)),
  betas: betas.map(b => Number(b.toFixed(2))),
  pc_stats: pcStats,
  realisasi_total: realisasiTotal,
  potensi_optimal_total: Math.round(potensiOptimalTotal),
  potensi_gap_total: Math.round(potensiGapTotal),
  potensi_gap_pct: Number(potensiGapPct.toFixed(1)),
  med_odtw: medOdtw,
  med_y: medY,
  paradox_hl_count: paradoxHL,
  paradox_lh_count: paradoxLH
};

const naProfiles = Object.keys(naReasons).map(name => ({
  name,
  reason: naReasons[name],
  wasted: wastedByReg[name] || null,
  jalan_total_km: jalanData[name]?.total ?? null,
  jalan_negara_km: jalanData[name]?.negara ?? null,
  jalan_provinsi_km: jalanData[name]?.provinsi ?? null,
  jalan_kabkota_km: jalanData[name]?.kabkota ?? null,
  rumah_makan: rmData[name] ?? null,
  sampah_ton_hari: sampahData[name]?.total_ton_hari ?? null,
  sampah_terolah_pct: sampahData[name]?.terolah_pct ?? null
}));

const output = {
  regions,
  variables,
  na_regions: Object.keys(naReasons),
  na_reasons: naReasons,
  na_profiles: naProfiles,
  model_summary: modelSummary,
  wasted_summary: wastedSummary,
  wasted_all_regions: wastedAllRegions
};

const outStr = JSON.stringify(output, null, 2);
fs.writeFileSync(path.join(DASH_DIR, 'src/data/data.json'), outStr, 'utf8');
fs.writeFileSync(path.join(DASH_DIR, 'data.json'), outStr, 'utf8');

console.log(`Built data.json: n=${n}, p=${p}, R2=${modelSummary.r2_pct}%, F(4,${df2})=${modelSummary.f_stat}, p=${modelSummary.p_value}`);
console.log(`Realisasi=${(realisasiTotal/1e6).toFixed(2)} jt, Potensi Optimal=${(potensiOptimalTotal/1e6).toFixed(2)} jt, Gap=+${(potensiGapTotal/1e6).toFixed(2)} jt (+${modelSummary.potensi_gap_pct}%)`);
console.log(`Paradox (ODTW>=${medOdtw}, Y>=${(medY/1e6).toFixed(2)}jt): HL=${paradoxHL}, LH=${paradoxLH}`);
console.log('Cluster distribution:');
for (let c = 0; c < 4; c++) {
  const mem = regions.filter(r => r.cluster === c).map(r => r.name);
  console.log(`  C${c} (${CLUSTER_META[c].short}): [${mem.length}] ${mem.join(', ')}`);
}
console.log('New variable stats:');
for (const nv of NEW_VARS) {
  console.log(' ', varMetaMap[nv.key]);
}
console.log(`Wasted Value (27 Kab/Kota): Rp ${(wastedSummary.wasted_potential_rp / 1e12).toFixed(2)} T`);
