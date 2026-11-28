<!--
  File: README.md
  Author: Nipuna Lakruwan
  Date: 2026-11-28 (Modified: 2026-11-29)
  Action: Modified
  Previous: Feature table README with the live demo link only inside this comment, so GitHub did not
            show it.
  Change (2026-11-29 by Nipuna Lakruwan): Rewrote the README in the style of my other portfolio
            projects, with a visible live link, a promo reel preview (docs/promo-preview.gif linking
            to docs/promo-reel.mp4), how it works with links to the code, what the tests and CI cover,
            and an honest limits section.
-->

# Pattern Tile Studio

**Seamless repeating pattern tiles, generated from maths and exported as SVG, CSS or PNG.**

Live: **https://nipuna-lakruwan.github.io/pattern-tile-studio/**

<p align="center">
  <a href="docs/promo-reel.mp4"><img src="docs/promo-preview.gif" width="270" alt="Promo reel preview: repeating patterns being generated and tiled"></a><br>
  <sub>8-second preview. <a href="docs/promo-reel.mp4">Watch the full reel (MP4, 24 s)</a></sub>
</p>

A pattern tile only works if its edges line up when repeated. Every generator here treats the tile
as a torus: anything that leaves one edge comes back in on the opposite edge. So the tiles repeat
with no seams, and you can check that in 2x2 and 3x3 preview with a seam grid on top.

| Studio | 3x3 repeat with seam grid |
| :---: | :---: |
| ![Studio](docs/screenshots/hero.png) | ![Tiled preview](docs/screenshots/tiled.png) |

## What it does

Six generators, all in [`generators.ts`](src/engine/generators.ts):

| Generator | How it stays seamless |
|---|---|
| Truchet curves | Quarter circles and diagonals on a grid whose size divides the tile, with matching ports on every edge |
| Toroidal Voronoi | Seed points are copied into the 8 neighbouring tiles and each cell is clipped with Sutherland-Hodgman, so cells crossing an edge continue on the other side |
| Guilloche rosette | Spirograph curves (hypotrochoids and epitrochoids) placed on a lattice that repeats with the tile |
| Flow field | Periodic gradient noise steers RK2 streamlines; a line leaving an edge is drawn again from the opposite edge |
| Isometric cubes | A rhombus tiling whose period fits the tile, shaded by light direction |
| Wallpaper kaleidoscope | A motif repeated with the symmetry groups p4m, p6m, p4, pmm and cmm |

- **Seeded:** the same seed always gives the same tile, and Randomize picks a new one.
- **Palettes:** 10 built-in palettes, or extract one from a photo with k-means++ clustering.
- **Exports:** SVG, a CSS `background-image` data URL ready to paste, PNG up to 4096 x 4096,
  saved snapshots and shareable `#preset=` links.

## How it works

| Part | Code |
|---|---|
| Seeded random numbers (Mulberry32), periodic gradient noise and fBm | [`prng.ts`](src/engine/prng.ts) |
| Wrapped distances and polygon clipping on the torus | [`toroidalMath.ts`](src/engine/toroidalMath.ts) |
| The six generators, each returning an SVG tile | [`generators.ts`](src/engine/generators.ts) |
| k-means++ palette extraction | [`kmeans.ts`](src/engine/kmeans.ts) |
| SVG, CSS and PNG export, `#preset=` links | [`exportCodec.ts`](src/engine/exportCodec.ts) |
| Built-in palettes and starter setups | [`palettes.ts`](src/engine/palettes.ts) |

Stack: React 18, TypeScript (strict), Vite 6, Tailwind CSS v4.

## Tests and CI

11 Vitest tests in [`engine.test.ts`](src/engine/engine.test.ts) cover that the PRNG repeats for a
seed and differs across seeds, that the noise has exactly equal values on opposite edges, wrapped
distances across edges, that the Voronoi cells add up to exactly the tile's area, that k-means
recovers planted colour clusters, valid deterministic SVG for all six generators and all five
symmetry groups, the palette catalogue, CSS export, and `#preset=` round trips and bad tokens.
The GitHub Actions workflow runs ESLint, the tests and the type-checked build on every push to
`main`, then deploys to GitHub Pages.

```bash
npm install
npm run dev     # local dev server
npm run lint    # ESLint
npm test        # Vitest
npm run build   # type-check and build to dist/
```

## Limits and known issues

- **Seamless is tested for the noise and the Voronoi area,** not by comparing rendered edge pixels
  for every generator. The 3x3 preview with the seam grid is the visual check.
- **Dense settings make large SVGs.** Flow fields and fine Truchet grids can produce files of
  several megabytes, and the CSS data URL grows with them.
- **PNG at 4096 px uses a lot of memory** and can fail on low-end phones.

## Project layout

```text
src/engine/      PRNG, torus maths, generators, k-means, export, palettes
src/components/  studio, canvas, palette extractor, sliders, history drawer
src/types/       pattern config types
docs/            screenshots, promo reel and preview
```

## License

MIT. See [LICENSE](LICENSE).
