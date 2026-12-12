# DESIGN.md — "Soft colours for clarity & calm"

Design system untuk dashboard. Sumber: palet warna + tipografi Satoshi dari referensi.
Semua nilai di bawah adalah **source of truth**; jangan pakai warna/font di luar token ini.

---

## 1. Prinsip Desain

1. **Calm & clear** — latar netral lembut, aksen sage hijau-abu, tanpa warna jenuh.
2. **Hierarki lewat tipografi, bukan warna** — ukuran & weight Satoshi yang membedakan level informasi.
3. **Rounded & soft** — sudut membulat besar, tanpa border tebal, shadow sangat halus.
4. **Whitespace lega** — data padat tetap harus terasa tenang.
5. **Kontras teks tinggi** — teks utama selalu Charcoal, bukan abu-abu muda.

---

## 2. Color Tokens

### Neutral
| Token | Nama | Hex | Pemakaian |
|---|---|---|---|
| `--color-bg` | Soft Mist | `#F0F0F0` | Background halaman |
| `--color-surface` | Pure White | `#FFFFFF` | Card, modal, input |
| `--color-surface-alt` | Cloud Grey | `#E5E5E5` | Hover, row zebra, chip netral |
| `--color-border` | Stone Grey | `#DCDDDB` | Border, divider, track chart |
| `--color-text` | Charcoal | `#1C1C1C` | Teks utama, tombol primer |

### Sage (aksen)
| Token | Nama | Hex | Pemakaian |
|---|---|---|---|
| `--color-sage-700` | Sage Slate | `#8E9B92` | Aksen utama, judul besar dekoratif, ikon aktif |
| `--color-sage-500` | Muted Sage | `#9EAC9B` | Seri chart 1, hover aksen |
| `--color-sage-300` | Soft Sage | `#B2C0AA` | Seri chart 2, badge |
| `--color-sage-100` | Pale Sage | `#C8D5BB` | Seri chart 3, highlight lembut, bg badge |

### Gradient
```css
--gradient-hero: radial-gradient(circle at 50% 55%, #8E9B92 0%, #9EAC9B 25%, #B2C0AA 55%, #C8D5BB 100%);
```
Dipakai untuk: hero card, KPI utama, header panel. Teks di atasnya: Charcoal.

### Turunan teks
| Token | Nilai | Pemakaian |
|---|---|---|
| `--color-text-muted` | `#1C1C1C` @ 60% (`rgba(28,28,28,.6)`) | Label sekunder, caption |
| `--color-text-subtle` | `#8E9B92` | Judul dekoratif (seperti "Soft colours for" di referensi) |

### Semantik (opsional, tetap nuansa soft)
Palet referensi tidak punya warna status. Jika dashboard butuh, gunakan turunan lembut ini:
`--color-success: #8E9B92` · `--color-warning: #D9C48A` · `--color-danger: #C98B80` · `--color-info: #8FA3B3`
(Selalu sertakan ikon/label, jangan hanya mengandalkan warna.)

---

## 3. Typography — Satoshi

**Font family:** `Satoshi` (sudah terpasang di laptop). Weight: Light 300 · Regular 400 · Medium 500 · Bold 700.

```css
:root {
  --font-sans: "Satoshi", system-ui, -apple-system, "Segoe UI", sans-serif;
}

/* Font terpasang lokal. Untuk browser/deploy, taruh file di /assets/fonts/ lalu: */
@font-face { font-family: "Satoshi"; font-weight: 300; font-display: swap;
  src: local("Satoshi Light"), local("Satoshi-Light"), url("/assets/fonts/Satoshi-Light.woff2") format("woff2"); }
@font-face { font-family: "Satoshi"; font-weight: 400; font-display: swap;
  src: local("Satoshi Regular"), local("Satoshi-Regular"), url("/assets/fonts/Satoshi-Regular.woff2") format("woff2"); }
@font-face { font-family: "Satoshi"; font-weight: 500; font-display: swap;
  src: local("Satoshi Medium"), local("Satoshi-Medium"), url("/assets/fonts/Satoshi-Medium.woff2") format("woff2"); }
@font-face { font-family: "Satoshi"; font-weight: 700; font-display: swap;
  src: local("Satoshi Bold"), local("Satoshi-Bold"), url("/assets/fonts/Satoshi-Bold.woff2") format("woff2"); }
```

> Catatan: `local()` hanya bekerja di mesin yang punya font-nya. Kalau dashboard di-deploy / dibuka di perangkat lain, **wajib** sertakan file font (lisensi Satoshi dari Fontshare: gratis untuk personal & komersial).

### Type scale
| Role | Size | Weight | Line-height | Letter-spacing | Warna |
|---|---|---|---|---|---|
| Heading (H1) | **48px** | Medium 500 | 1.1 | -0.02em | Charcoal |
| Sub-heading (H2) | **24px** | Light 300 | 1.3 | -0.01em | Charcoal |
| Section title (H3) | 18px | Medium 500 | 1.3 | 0 | Charcoal |
| Body | **14px** | Regular 400 | 1.5 | 0 | Charcoal |
| Caption / label | 12px | Regular 400 | 1.4 | 0.01em | Text muted |
| Overline (UPPERCASE) | 11px | Medium 500 | 1.2 | 0.12em | Text muted |
| KPI number | 48px | Bold 700 | 1 | -0.02em | Charcoal |
| Table numerics | 14px | Medium 500 | 1.4 | 0 | Charcoal (`font-variant-numeric: tabular-nums`) |

Pola judul gaya referensi: dua tone dalam satu kalimat — bagian pembuka **Light + Sage Slate**, bagian inti **Medium + Charcoal**.
Contoh: `<h1><span class="muted">Soft colours for</span> clarity & calm</h1>`

---

## 4. Spacing, Radius, Elevation

**Spacing (basis 4px):** `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64`
Gap antar card: 16px. Padding card: 24px. Padding halaman: 32px.

**Radius**
| Token | Nilai | Pemakaian |
|---|---|---|
| `--radius-sm` | 12px | Input, chip kecil |
| `--radius-md` | 20px | Card kecil, swatch/tile |
| `--radius-lg` | 28px | Card utama, panel |
| `--radius-pill` | 999px | Tombol, tab, badge, bar Charcoal |

**Elevation:** hampir flat. Pakai border 1px `--color-border` untuk card di atas Soft Mist.
`--shadow-sm: 0 1px 2px rgba(28,28,28,.04)` · `--shadow-md: 0 8px 24px rgba(28,28,28,.06)` (hanya modal/dropdown).

---

## 5. Layout

- Grid 12 kolom, max-width konten 1440px, gutter 16px.
- Sidebar 240px (collapsed 72px), background Soft Mist, item aktif = pill Pale Sage.
- Pola **bento/tile** seperti referensi: card besar + kolom card kecil + 1 card gradient tinggi.
- Breakpoint: `sm 640` · `md 768` · `lg 1024` · `xl 1280`. Di bawah `md`, semua card jadi 1 kolom.

---

## 6. Komponen

### Card
```css
.card { background: var(--color-surface); border: 1px solid var(--color-border);
  border-radius: var(--radius-lg); padding: 24px; }
.card--tint { background: var(--color-sage-100); border-color: transparent; }
.card--hero { background: var(--gradient-hero); border-color: transparent; }
.card--outline { background: transparent; }   /* seperti tile Soft Mist di referensi */
```

### Button
| Varian | Background | Teks | Radius |
|---|---|---|---|
| Primary | Charcoal | White | pill |
| Secondary | Pale Sage | Charcoal | pill |
| Ghost | transparent, border Stone Grey | Charcoal | pill |

Tinggi 40px, padding 0 20px, Medium 500 14px. Hover primary: `#2A2A2A`; secondary: Soft Sage. Focus: ring 2px `#8E9B92` offset 2px.

### Input / Select
Background White, border 1px Stone Grey, radius 12px, tinggi 40px, teks 14px. Focus: border Sage Slate + ring `rgba(142,155,146,.3)`. Placeholder: text muted.

### Tabs / Filter chip
Pill; non-aktif: transparent + teks muted; aktif: Charcoal bg + White text (atau Pale Sage + Charcoal untuk yang lebih ringan).

### Badge / Status
Pill 12px Medium, padding 4×10. Netral = Cloud Grey; positif = Pale Sage; selain itu pakai warna semantik di §2.

### KPI Card
Overline label → angka 48px Bold → delta (caption, Sage Slate untuk naik; danger lembut untuk turun) → sparkline Sage Slate.
KPI paling penting memakai `.card--hero`.

### Table
Header: overline style, bg transparan, border-bottom Stone Grey. Row: tinggi 52px, hover Cloud Grey @ 50%, tanpa border vertikal. Angka rata kanan + tabular-nums.

### Navigation (sidebar)
Item 44px, radius pill, ikon 20px stroke 1.5. Aktif: bg Pale Sage, teks Charcoal Medium. Hover: Cloud Grey.

---

## 7. Data Visualization

Urutan warna seri (dari paling gelap ke paling terang):
`#8E9B92` → `#9EAC9B` → `#B2C0AA` → `#C8D5BB`; seri penekanan/sorotan: `#1C1C1C`.
- Gridline & track: Stone Grey `#DCDDDB`, 1px, tanpa garis vertikal.
- Axis label: 12px Regular, text muted.
- Bar: radius atas 6px. Line: 2px, titik hanya saat hover. Area: gradient Pale Sage → transparan.
- Tooltip: bg Charcoal, teks White, radius 12px, 12px Medium.
- Lebih dari 4 seri → gunakan varian garis/pola atau Charcoal sebagai seri ke-5; jangan menambah warna di luar palet.

---

## 8. Ikon & Motion

- Ikon: stroke 1.5px, rounded cap/join, ukuran 20px (Lucide / Phosphor Light cocok).
- Transisi: `150–200ms ease-out` untuk hover/focus; 250ms untuk panel. Hormati `prefers-reduced-motion`.

---

## 9. Aksesibilitas

- Teks Charcoal di atas White/Soft Mist/semua tone Sage: kontras ≥ 4.5:1 ✅
- **Jangan** pakai teks Sage Slate untuk body/label kecil (kontras ≈ 2.9:1 di atas Soft Mist). Hanya untuk judul dekoratif ≥ 24px.
- Target sentuh min 40×40px. Fokus selalu terlihat. Status tidak boleh hanya dibedakan warna.

---

## 10. CSS Variables (siap tempel)

```css
:root {
  /* color */
  --color-bg: #F0F0F0;
  --color-surface: #FFFFFF;
  --color-surface-alt: #E5E5E5;
  --color-border: #DCDDDB;
  --color-text: #1C1C1C;
  --color-text-muted: rgba(28, 28, 28, .6);
  --color-sage-700: #8E9B92;
  --color-sage-500: #9EAC9B;
  --color-sage-300: #B2C0AA;
  --color-sage-100: #C8D5BB;
  --color-success: #8E9B92;
  --color-warning: #D9C48A;
  --color-danger: #C98B80;
  --color-info: #8FA3B3;
  --gradient-hero: radial-gradient(circle at 50% 55%, #8E9B92 0%, #9EAC9B 25%, #B2C0AA 55%, #C8D5BB 100%);

  /* type */
  --font-sans: "Satoshi", system-ui, -apple-system, "Segoe UI", sans-serif;
  --fs-h1: 48px; --fs-h2: 24px; --fs-h3: 18px; --fs-body: 14px; --fs-caption: 12px; --fs-overline: 11px;

  /* shape */
  --radius-sm: 12px; --radius-md: 20px; --radius-lg: 28px; --radius-pill: 999px;
  --shadow-sm: 0 1px 2px rgba(28, 28, 28, .04);
  --shadow-md: 0 8px 24px rgba(28, 28, 28, .06);
}

body { font-family: var(--font-sans); font-size: var(--fs-body); line-height: 1.5;
  color: var(--color-text); background: var(--color-bg); -webkit-font-smoothing: antialiased; }
h1 { font-size: var(--fs-h1); font-weight: 500; line-height: 1.1; letter-spacing: -.02em; }
h2 { font-size: var(--fs-h2); font-weight: 300; line-height: 1.3; letter-spacing: -.01em; }
```

### Tailwind (jika dipakai)
```js
theme: { extend: {
  fontFamily: { sans: ['Satoshi', 'system-ui', 'sans-serif'] },
  colors: {
    mist: '#F0F0F0', cloud: '#E5E5E5', stone: '#DCDDDB', charcoal: '#1C1C1C',
    sage: { 700: '#8E9B92', 500: '#9EAC9B', 300: '#B2C0AA', 100: '#C8D5BB' },
  },
  borderRadius: { sm: '12px', md: '20px', lg: '28px' },
}}
```

---

## 11. Do & Don't

**Do**: pakai Charcoal untuk aksi utama · satu card gradient per layar · radius besar konsisten · whitespace lega.
**Don't**: warna jenuh/neon · border tebal · shadow berat · lebih dari 2 weight font dalam satu card · teks Sage Slate untuk body.
