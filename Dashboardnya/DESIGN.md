# Design System Specification: Pariwisata Jawa Barat 2025

> **Google Stitch Ready (`DESIGN.md`)** — Import this file via **Settings → Design System → Import DESIGN.md** in Google Stitch. All colors, gradients, typography, radius, and component rules below match the live production dashboard.

---

## 1. Visual Theme & Aesthetic Direction

- **Style:** Frameless Atmospheric Sage — calm, editorial, data-forward executive dashboard inspired by soft botanical sage surfaces and minimal translucent layering.
- **Core Rule:** Zero harsh borders, zero heavy drop shadows. Depth is created purely by layering **Mist Alabaster canvas (`#EFF0ED`)**, **Unified Diagonal Sage Mesh outer cards (`--grad-sage-card`)**, and **Translucent Frosted Mist inner tiles (`rgba(255, 255, 255, 0.78)`)**.
- **Frameless Header & Maps:** The top navigation header and map containers sit directly on the `#EFF0ED` canvas with `background: transparent` and no enclosing box frame.

---

## 2. Color Palette & Gradients

### Neutral & Canvas
| Role | Token | Value | Usage |
|---|---|---|---|
| Page Canvas | `--canvas` | `#EFF0ED` | Main background across all 4 pages (*Mist Alabaster*) |
| Pebble Track | `--surface-pebble-solid` | `#E3E5E1` | Navigation pill track, inactive filter chips |
| Inner Mist Tile | `--surface-mist-tile` | `rgba(255, 255, 255, 0.78)` | Inner stat tiles, table rows, checklist rows, playbook rows inside sage cards (`backdrop-filter: blur(8px)`) |
| Chart Canvas | `--surface-chart` | `rgba(255, 255, 255, 0.86)` | Inner SVG plot area for Scatter, IPA Matrix, and Policy Matrix |
| Frosted Glass | `--surface-glass` | `rgba(255, 255, 255, 0.20)` | Frosted stat cells inside Deep Sage cards (`backdrop-filter: blur(10px)`) |
| Pure White | `--surface-white` | `#FFFFFF` | Text on outer sage cards, micro-badges, white chart bars on deep sage |

### Typography & Ink
| Role | Token | Value | Usage |
|---|---|---|---|
| Jet Charcoal | `--ink-charcoal` | `#181918` | Page H1 title, active nav pill, primary CTA button, text inside light inner tiles, `High Priority` badges |
| Slate Neutral | `--ink-muted` | `#5A5F5B` | Page subtitle, secondary descriptions inside light inner tiles |
| Sage Slate Accent | `--sage-slate` | `#7D8F81` | Year accent (`2025`) in H1 title |
| Pure White on Sage | `--ink-white` | `#FFFFFF` | All outer card headings, KPI numbers, banner text (paired with `--text-shadow-sage`) |
| Text Shadow on Sage | `--text-shadow-sage` | `0 1px 3px rgba(24,25,24,0.36), 0 0 1px rgba(24,25,24,0.24)` | Ensures crisp legibility of white typography over sage gradients |

### Unified Signature Sage Gradient (Diagonal Mesh)
All outer cards, action banners, KPI cards, and highlight panels use one unified diagonal atmospheric sage gradient (`--grad-sage-card`):
```css
background:
  radial-gradient(110% 95% at 15% 15%, rgba(86, 106, 90, 0.94) 0%, rgba(86, 106, 90, 0) 62%),
  radial-gradient(95% 90% at 88% 85%, rgba(164, 184, 158, 0.86) 0%, rgba(164, 184, 158, 0) 68%),
  radial-gradient(85% 75% at 18% 92%, rgba(206, 217, 200, 0.78) 0%, rgba(206, 217, 200, 0) 65%),
  linear-gradient(140deg, #697D6C 0%, #849885 52%, #A6B8A1 100%);
```

### Monochromatic Map & Chart Data Ramp
- **Priority / Problem Focus (`Q1` / `Banyak ODTW, Sepi` / `Prioritas APBD`):** `#2C322D` (*Deep Charcoal-Moss*)
- **High / Optimal (`Q2` / `Keduanya Tinggi` / `Quick Wins`):** `#7B917E` (*Eucalyptus Sage*)
- **Secondary / Day-Trip (`Q4` / `Sedikit ODTW, Ramai` / `Skalakan Kualitas`):** `#AFC1AA` (*Soft Lichen*)
- **Low / Baseline (`Q3` / `Keduanya Rendah` / `Bertahap`):** `#CED2CB` (*Pebble Stone*)
- **NA / Partial Data Regions:** `#DCDFD9` (*Recessed Mist*)

---

## 3. Typography — Satoshi

- **Font Family:** `"Satoshi", system-ui, -apple-system, "Segoe UI", sans-serif` (Fontshare weights: `300, 400, 500, 700`).
- **Tabular Figures:** Apply `font-variant-numeric: tabular-nums` on all KPI numbers, tables, rankings, and currency values.

| Role | Size | Weight | Line Height | Tracking | Color |
|---|---|---|---|---|---|
| Page Title (H1) | `28px` | Bold `700` | `1.15` | `-0.02em` | `#181918` (year `2025`: `500`, `#7D8F81`) |
| Card / Section Title | `18px` | SemiBold `600` | `1.3` | `-0.01em` | `#FFFFFF` + text-shadow (or `#181918` on frameless map) |
| KPI Hero Number | `32px` | Bold `700` | `1.05` | `-0.02em` | `#FFFFFF` + text-shadow |
| KPI Overline Label | `11px` | SemiBold `600` | `1.2` | `+0.08em` | `rgba(255,255,255,0.92)` UPPERCASE |
| Body / Table Row | `14px` | Regular–Medium `400–500` | `1.5` | `0` | `#181918` inside inner mist tiles |
| Caption / Subtext | `12px` | Regular `400` | `1.4` | `0` | `#5A5F5B` on light, `rgba(255,255,255,0.90)` on sage |

---

## 4. Layout, Spacing & Shape

- **Container:** `max-width: 1440px`, desktop padding `24px 32px 48px`, grid gap `16px`.
- **Border Radius:**
  - Outer cards & banners: `26px`
  - Inner tiles & chart canvases: `18px–20px`
  - Table rows / list items: `14px–16px`
  - Navigation tabs, buttons, chips, status badges: `999px` (Full Pill)
- **Navigation Shell:** Frameless horizontal header with left title/subtitle and right action group (`Metodologi & Data` translucent pill + 4-tab Pebble Grey sliding pill capsule: `Overview`, `Eksplorasi`, `Rekomendasi Daerah`, `Aksi Pemerintah`).

---

## 5. Component Patterns

- **Primary CTA Button:** `#181918` bg, `#FFFFFF` text, `min-height: 40px`, `padding: 0 20px`, `border-radius: 999px`.
- **Secondary Button:** `#FFFFFF` (or `rgba(255,255,255,0.88)` on sage) bg, `#181918` text, `border-radius: 999px`.
- **Action Banner:** Full-width `--grad-sage-deep` card, frosted pill step badge (`01 • URGENSI 2025`), white bold headline with shadow, Charcoal CTA pill on right.
- **Frameless Map Container:** `background: transparent; border: none;` — SVG map polygons use canvas-matched stroke (`#EFF0ED`) so the map floats directly on the page background.
- **Status Pills:** High Priority = `#181918` bg + `#FFFFFF` text; Medium = `rgba(217, 196, 138, 0.42)` + `#181918`; Good/Optimal = `#D3DFCD` + `#181918`.

---

## 6. Do's & Don'ts

- **Do:** Keep the exact 4-page layout structure; pair white text over sage gradients with subtle dark text-shadow; keep maps frameless; use Jet Charcoal `#181918` selectively for active states and primary CTAs.
- **Don't:** Add neon/saturated red, orange, or blue colors; put thick borders or white box frames around maps; use white text on light translucent inner tiles without dark Charcoal contrast.
