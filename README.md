<!--

[![Live Demo](https://img.shields.io/badge/Live_Demo-Launch_App-10b981?style=for-the-badge&logo=githubpages&logoColor=white)](https://nipuna-lakruwan.github.io/pattern-tile-studio/)

**Live Demo:** https://nipuna-lakruwan.github.io/pattern-tile-studio/
  File: README.md
  Author: Nipuna Lakruwan
  Date: 2026-11-28
  Action: Added (new file; previously none)
  Description: Comprehensive project documentation for Pattern Tile Studio detailing the
               6 toroidal seamless pattern generators, wallpaper symmetry groups, K-Means
               photo palette extractor, CSS data-URI and 4K PNG export suite, architecture,
               and GitHub Pages deployment guide.
-->

<div align="center">

# Pattern Tile Studio

**Mathematically seamless parametric vector pattern tiles. 100% client-side, built for GitHub Pages.**

[![React 18](https://img.shields.io/badge/React-18-141418?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-141418?style=flat-square&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-6-141418?style=flat-square&logo=vite&logoColor=646CFF)](https://vite.dev)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-141418?style=flat-square&logo=tailwindcss&logoColor=38BDF8)](https://tailwindcss.com)
[![Vitest](https://img.shields.io/badge/Tests-Vitest-10b981?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-6d28d9?style=flat-square)](./LICENSE)

<br />

![Pattern Tile Studio Hero Workspace](./docs/screenshots/hero.png)

</div>

---

## Overview

**Pattern Tile Studio** is a browser-based Swiss editorial design tool for generating **mathematically seamless repeating vector pattern tiles**. Every generator operates on a flat 2D torus (`[0, 512) x [0, 512)`) using periodic lattice wrapping, half-plane polygon clipping, periodic gradient noise, and crystallographic wallpaper symmetry groups so tiles repeat infinitely at `1x`, `2x2 (4x)`, and `3x3 (9x)` with **zero visible seams**.

Everything executes **100% locally in the browser** with zero servers, zero uploads, and instant export to **Vector SVG**, **CSS `background-image: url("data:image/svg+xml,...")`**, and **4K PNG** (`4096 x 4096 px`).

---

## Studio Preview

| Studio Workspace & Parametric Inspector | 3x3 Wallpaper Repeat & Seam Grid Verification |
| :---: | :---: |
| ![Pattern Tile Studio Workspace](./docs/screenshots/hero.png) | ![Tiled Seamless Wallpaper Mode](./docs/screenshots/tiled.png) |

---

## 6 Mathematically Seamless Pattern Generators

| Generator | Mathematical Foundation | Highlights |
| :--- | :--- | :--- |
| **1. Truchet Curves** | Multi-scale port-matched quarter-circle & diagonal lattice | Supports `2x2` macro-cell mergers, concentric pinstripe threads, and toggleable over/under weave bridge casings. |
| **2. Toroidal Voronoi** | Exact Sutherland-Hodgman half-plane clipping on a 3x3 periodic lattice | Guarantees exact area conservation (`sum = T^2`), beveled/chamfered stained-glass borders, crystalline inner facets, and optional centroid dots. |
| **3. Guilloche Rosette** | Banknote-inspired hypotrochoid & epitrochoid harmonic spirographs | Interlocking centered-lattice engraving rings that weave across all 4 tile borders with fine moire interference. |
| **4. Flow Field Silk** | Strictly periodic multi-octave gradient FBM + RK2 midpoint streamlines | Unwrapped curves are emitted across every intersecting toroidal shift so strokes wrap with exact tangent continuity and zero edge caps. |
| **5. Isometric Cubes** | Periodic rhombic Escher tumbling-block tessellation | Dynamic 3-face light-direction shading, recessed inner-cube Escher optical cutouts, and architectural hatch lines. |
| **6. Wallpaper Kaleidoscope** | Crystallographic wallpaper symmetry groups (`p4m`, `p6m`, `p4`, `pmm`, `cmm`) | Generates a geometric fundamental wedge and tiles it via exact rotational, dihedral mirror, centered rhombic, and hexagonal supercell transforms. |

---

## Key Studio Features

- **Live Seamless Preview Modes**: Switch instantaneously between `1x Single Tile`, `2x2 Repeat`, and `3x3 Wallpaper`, plus toggle the synchronized **Tile Seam Grid Overlay** to inspect tile boundaries with precision hairlines and corner crosshairs.
- **Client-Side Photo Palette Extractor (K-Means++)**: Drop or upload any photo (or choose from **6 built-in starter artworks**) to run local K-Means++ color quantization in the browser and extract a balanced 5-color studio palette.
- **10 Curated Designer Palettes**: `Bauhaus Primary`, `Nordic Linen`, `Midnight Gold`, `Riso Neon`, `Sage & Clay`, `Kyoto Indigo`, `Acid Chrome`, `Warm Terracotta`, `Swiss Mono`, and `Pastel Candy`, plus individual 5-swatch editors and 1-click accent cycling.
- **Tactile Parametric Controls**: Hardware-inspired scrubbable fill-bar sliders with keyboard arrows, tabular JetBrains Mono readouts, and 1-click reset for `Density / Grid`, `Stroke Width`, `Complexity / Detail`, `Rotation`, `Jitter / Chaos`, `Seed`, and `Tile Scale`.
- **Complete Export Suite**:
  - Clean **Vector SVG** (`viewBox="0 0 512 512"`) ready for Figma, Illustrator, or web use.
  - **1-Click Copy CSS `background-image: url("data:image/svg+xml,...")`** snippet with live code inspector.
  - **High-Res 4K PNG** (`1x 1024px`, `2x 2048px`, `4x 4096px`) in either **Single Tile (1x1)** or **Tiled Wallpaper (3x3)** mode.
  - Local **Snapshot History** drawer (`localStorage`) and shareable **`#preset=...`** URL links.

---

## Architecture

```text
pattern-tile-studio/
├── .github/workflows/deploy.yml      # Automated Vitest + Vite build + GitHub Pages deploy
├── docs/screenshots/                 # README showcase imagery (hero.png, tiled.png)
├── src/
│   ├── types/pattern.ts              # PatternConfig, generator catalog, & symmetry group types
│   ├── engine/
│   │   ├── prng.ts                   # Mulberry32 PRNG & strictly periodic 2D gradient noise/FBM
│   │   ├── toroidalMath.ts           # Periodic torus distances & exact 3x3 Voronoi clipping
│   │   ├── kmeans.ts                 # Client-side K-Means++ 5-cluster color quantizer
│   │   ├── palettes.ts               # 10 curated Designer Palettes & 6 procedural artworks
│   │   ├── generators.ts             # All 6 mathematically seamless vector SVG generators
│   │   ├── exportCodec.ts            # CSS data-URI encoder, #preset URL codec, & 4K PNG renderer
│   │   └── engine.test.ts            # Vitest unit test suite covering math, K-Means, & codecs
│   └── components/
│       ├── StudioView.tsx            # Main Swiss editorial workspace & parametric inspector
│       ├── StudioCanvas.tsx          # 1x / 2x2 / 3x3 preview stage & Seam Grid Overlay
│       ├── PaletteExtractorModal.tsx # Photo upload & starter artwork K-Means modal
│       ├── HistoryDrawer.tsx         # LocalStorage snapshot history tray
│       └── TactileSlider.tsx         # Scrubbable fill-bar slider with reset control
└── vite.config.ts                    # Configured with base: './' for GitHub Pages
```

---

## Local Development

```bash
# Install dependencies
npm install

# Start Vite dev server
npm run dev

# Run Vitest unit test suite
npm test

# Type-check and build production static bundle
npm run build
```

---

## Deploying to GitHub Pages

This project ships with `base: './'` in `vite.config.ts` and a ready-to-use GitHub Actions workflow at `.github/workflows/deploy.yml`.

1. Push the repository to GitHub on the `main` branch.
2. Open **Settings -> Pages** and set **Source** to **GitHub Actions**.
3. Every push to `main` automatically runs `npm test`, builds `./dist`, and deploys directly to GitHub Pages.

---

## License

MIT License. Copyright (c) 2026 Nipuna Lakruwan. See [LICENSE](./LICENSE) for details.
