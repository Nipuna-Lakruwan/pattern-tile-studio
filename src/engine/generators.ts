/*
 * File: src/engine/generators.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Implements all 6 mathematically seamless toroidal vector SVG pattern generators:
 *              1) Truchet Curves (multi-scale quarter-circle & woven over/under bridges)
 *              2) Toroidal Voronoi (3x3 wrapped stained-glass cells with chamfers & centroids)
 *              3) Guilloche Rosette (banknote-style hypotrochoid/epitrochoid engravings)
 *              4) Flow Field Silk (periodic RK2 vector streamlines wrapping seamlessly)
 *              5) Isometric Cubes (Escher rhombic tumbling blocks with 3-face shading)
 *              6) Wallpaper Kaleidoscope (p4m, p6m, p4, pmm, cmm crystallographic symmetry groups)
 */

import {
  CANONICAL_TILE_SIZE,
  type GeneratedTileResult,
  type PatternConfig,
} from '../types/pattern';
import { createPeriodicFbm, createPrng } from './prng';
import {
  buildChamferedPolygonPath,
  computePeriodicVoronoiCell,
  polygonMetrics,
  wrapCoord,
  type Point2D,
} from './toroidalMath';

const fmt = (n: number): string => Number(n.toFixed(2)).toString();

function positiveMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/**
 * Wraps generated SVG body content inside a clean, Figma/Illustrator-ready seamless tile SVG.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
function wrapTileSvg(
  tileSize: number,
  bgColor: string,
  defsContent: string,
  bodyContent: string
): string {
  const defsBlock = `<defs><clipPath id="tile-bounds"><rect x="0" y="0" width="${tileSize}" height="${tileSize}" /></clipPath>${defsContent}</defs>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tileSize} ${tileSize}" width="${tileSize}" height="${tileSize}" shape-rendering="geometricPrecision">`,
    defsBlock,
    `<rect x="0" y="0" width="${tileSize}" height="${tileSize}" fill="${bgColor}" />`,
    `<g clip-path="url(#tile-bounds)">`,
    bodyContent,
    `</g>`,
    `</svg>`,
  ].join('');
}

/**
 * 1. TRUCHET CURVES
 * Multi-scale quarter-circle and diagonal generative weaving with customizable stroke weight
 * and over/under bridge casings. Every arc lands strictly on periodic edge midpoints.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
function generateTruchetTile(config: PatternConfig, tileSize: number): GeneratedTileResult {
  const { params, colors } = config;
  const [bg, c1, c2, c3, c4] = colors;
  const strokes = [c1, c2, c3, c4];
  const rng = createPrng(params.seed * 31 + 7);

  // Even grid counts enable seamless 2x2 macro-scale Truchet mergers without port mismatches
  const rawN = Math.max(2, Math.min(16, Math.round(params.density)));
  const n = params.complexity >= 5 && rawN >= 4 ? rawN - (rawN % 2) : rawN;
  const cell = tileSize / n;
  const sw = Math.max(0.6, params.strokeWidth * (cell / 72));
  const haloSw = sw * 2.15;
  const parallelThreads = params.complexity >= 7 ? 2 : params.complexity >= 4 ? 1 : 0;
  const rotQuarter = Math.floor(((params.rotation % 360) + 360) % 360 / 90);

  const occupied = new Uint8Array(n * n);
  const elements: string[] = [];

  const drawRibbonPath = (d: string, color: string, isBridgeOver: boolean) => {
    if (isBridgeOver && params.truchetBridges) {
      elements.push(
        `<path d="${d}" fill="none" stroke="${bg}" stroke-width="${fmt(haloSw)}" stroke-linecap="butt" />`
      );
    }
    elements.push(
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${fmt(sw)}" stroke-linecap="butt" />`
    );
  };

  // Multi-scale 2x2 macro Truchet blocks (strictly port-compatible with adjacent 1x1 cells)
  if (params.complexity >= 5 && n >= 4 && n % 2 === 0) {
    const macroProb = Math.min(0.45, 0.14 + (params.complexity - 4) * 0.05);
    for (let gy = 0; gy < n; gy += 2) {
      for (let gx = 0; gx < n; gx += 2) {
        if (rng.next() < macroProb) {
          occupied[gy * n + gx] = 1;
          occupied[gy * n + gx + 1] = 1;
          occupied[(gy + 1) * n + gx] = 1;
          occupied[(gy + 1) * n + gx + 1] = 1;

          const x = gx * cell;
          const y = gy * cell;
          const s2 = cell * 2;
          const orient = (rng.int(0, 1) + rotQuarter) % 2;
          const colA = strokes[rng.int(0, strokes.length - 1)];
          const colB = strokes[rng.int(0, strokes.length - 1)];

          const rSmall = cell * 0.5;
          const rLarge = cell * 1.5;

          if (orient === 0) {
            // Top-left & bottom-right concentric double arcs hitting exact 0.5 & 1.5 edge ports
            drawRibbonPath(
              `M ${fmt(x)} ${fmt(y + rSmall)} A ${fmt(rSmall)} ${fmt(rSmall)} 0 0 0 ${fmt(x + rSmall)} ${fmt(y)}`,
              colA,
              false
            );
            drawRibbonPath(
              `M ${fmt(x)} ${fmt(y + rLarge)} A ${fmt(rLarge)} ${fmt(rLarge)} 0 0 0 ${fmt(x + rLarge)} ${fmt(y)}`,
              colB,
              true
            );
            drawRibbonPath(
              `M ${fmt(x + s2)} ${fmt(y + rLarge)} A ${fmt(rSmall)} ${fmt(rSmall)} 0 0 0 ${fmt(x + rLarge)} ${fmt(y + s2)}`,
              colA,
              false
            );
            drawRibbonPath(
              `M ${fmt(x + s2)} ${fmt(y + rSmall)} A ${fmt(rLarge)} ${fmt(rLarge)} 0 0 0 ${fmt(x + rSmall)} ${fmt(y + s2)}`,
              colB,
              true
            );
          } else {
            // Top-right & bottom-left concentric double arcs
            drawRibbonPath(
              `M ${fmt(x + rLarge)} ${fmt(y)} A ${fmt(rSmall)} ${fmt(rSmall)} 0 0 0 ${fmt(x + s2)} ${fmt(y + rSmall)}`,
              colA,
              false
            );
            drawRibbonPath(
              `M ${fmt(x + rSmall)} ${fmt(y)} A ${fmt(rLarge)} ${fmt(rLarge)} 0 0 0 ${fmt(x + s2)} ${fmt(y + rLarge)}`,
              colB,
              true
            );
            drawRibbonPath(
              `M ${fmt(x + rSmall)} ${fmt(y + s2)} A ${fmt(rSmall)} ${fmt(rSmall)} 0 0 0 ${fmt(x)} ${fmt(y + rLarge)}`,
              colA,
              false
            );
            drawRibbonPath(
              `M ${fmt(x + rLarge)} ${fmt(y + s2)} A ${fmt(rLarge)} ${fmt(rLarge)} 0 0 0 ${fmt(x)} ${fmt(y + rSmall)}`,
              colB,
              true
            );
          }
        }
      }
    }
  }

  // Standard 1x1 cells: quarter-circle arcs, diagonal segments, and woven over/under bridges
  const r = cell * 0.5;
  const subOffset = sw * 1.15;
  const subSw = Math.max(0.5, sw * 0.36);

  for (let gy = 0; gy < n; gy++) {
    for (let gx = 0; gx < n; gx++) {
      if (occupied[gy * n + gx]) continue;

      const x = gx * cell;
      const y = gy * cell;
      const roll = rng.next();
      const bridgeChance = params.truchetBridges ? 0.24 + params.jitter * 0.28 : 0.08;
      const diagChance = params.jitter * 0.22;
      const colMain = strokes[(gx + gy + rng.int(0, 2)) % strokes.length];
      const colAlt = strokes[(gx * 2 + gy + 1) % strokes.length];

      if (roll < bridgeChance) {
        // Woven orthogonal bridge: horizontal + vertical crossing with over/under casing
        const horizontalOver = (gx + gy + rotQuarter) % 2 === 0;
        const hPath = `M ${fmt(x)} ${fmt(y + r)} L ${fmt(x + cell)} ${fmt(y + r)}`;
        const vPath = `M ${fmt(x + r)} ${fmt(y)} L ${fmt(x + r)} ${fmt(y + cell)}`;
        if (horizontalOver) {
          drawRibbonPath(vPath, colAlt, false);
          drawRibbonPath(hPath, colMain, true);
        } else {
          drawRibbonPath(hPath, colMain, false);
          drawRibbonPath(vPath, colAlt, true);
        }
      } else if (roll < bridgeChance + diagChance) {
        // Crisp diagonal diamond weave connecting edge midpoints cleanly
        const flip = (rng.int(0, 1) + rotQuarter) % 2 === 0;
        const p1 = flip
          ? `M ${fmt(x + r)} ${fmt(y)} L ${fmt(x)} ${fmt(y + r)}`
          : `M ${fmt(x + r)} ${fmt(y)} L ${fmt(x + cell)} ${fmt(y + r)}`;
        const p2 = flip
          ? `M ${fmt(x + cell)} ${fmt(y + r)} L ${fmt(x + r)} ${fmt(y + cell)}`
          : `M ${fmt(x)} ${fmt(y + r)} L ${fmt(x + r)} ${fmt(y + cell)}`;
        drawRibbonPath(p1, colMain, false);
        drawRibbonPath(p2, colAlt, false);
      } else {
        // Classic quarter-circle Truchet curves with optional parallel pinstripe threads
        const variant = (rng.int(0, 1) + rotQuarter) % 2;
        const radii = [r];
        if (parallelThreads >= 1 && r - subOffset > 3) {
          radii.push(r - subOffset);
        }
        if (parallelThreads >= 2 && r + subOffset < cell - 3) {
          radii.push(r + subOffset);
        }

        radii.forEach((rad, idx) => {
          const isPrimary = idx === 0;
          const stroke = isPrimary ? colMain : colAlt;
          const width = isPrimary ? sw : subSw;
          const opacity = isPrimary ? 1 : 0.72;

          let d1: string;
          let d2: string;
          if (variant === 0) {
            d1 = `M ${fmt(x)} ${fmt(y + rad)} A ${fmt(rad)} ${fmt(rad)} 0 0 0 ${fmt(x + rad)} ${fmt(y)}`;
            d2 = `M ${fmt(x + cell)} ${fmt(y + cell - rad)} A ${fmt(rad)} ${fmt(rad)} 0 0 0 ${fmt(x + cell - rad)} ${fmt(y + cell)}`;
          } else {
            d1 = `M ${fmt(x + cell - rad)} ${fmt(y)} A ${fmt(rad)} ${fmt(rad)} 0 0 0 ${fmt(x + cell)} ${fmt(y + rad)}`;
            d2 = `M ${fmt(x + rad)} ${fmt(y + cell)} A ${fmt(rad)} ${fmt(rad)} 0 0 0 ${fmt(x)} ${fmt(y + cell - rad)}`;
          }
          elements.push(
            `<path d="${d1}" fill="none" stroke="${stroke}" stroke-width="${fmt(width)}" stroke-opacity="${opacity}" stroke-linecap="butt" />`
          );
          elements.push(
            `<path d="${d2}" fill="none" stroke="${stroke}" stroke-width="${fmt(width)}" stroke-opacity="${opacity}" stroke-linecap="butt" />`
          );
        });
      }
    }
  }

  return {
    svg: wrapTileSvg(tileSize, bg, '', elements.join('')),
    tileSize,
    elementCount: elements.length,
    mathTag: `TRUCHET ${n}x${n}`,
  };
}

/**
 * 2. TOROIDAL VORONOI
 * Computes exact periodic 3x3 wrapped Voronoi polygons with chamfered stained-glass borders,
 * optional crystalline inner facets, and centroid dots.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
function generateVoronoiTile(config: PatternConfig, tileSize: number): GeneratedTileResult {
  const { params, colors } = config;
  const [bg, c1, c2, c3, c4] = colors;
  const cellPalette = [c1, c2, c3, c4];
  const rng = createPrng(params.seed * 47 + 13);

  const grid = Math.max(2, Math.min(8, Math.round(params.density)));
  const step = tileSize / grid;
  const rotRad = (params.rotation * Math.PI) / 180;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  const half = tileSize * 0.5;

  const sites: Point2D[] = [];
  for (let gy = 0; gy < grid; gy++) {
    for (let gx = 0; gx < grid; gx++) {
      const jx = (rng.next() - 0.5) * step * Math.max(0.05, params.jitter * 0.92);
      const jy = (rng.next() - 0.5) * step * Math.max(0.05, params.jitter * 0.92);
      const bx = (gx + 0.5) * step + jx - half;
      const by = (gy + 0.5) * step + jy - half;
      // Rotate around tile center and wrap onto torus [0, tileSize)^2
      const rx = wrapCoord(bx * cosR - by * sinR + half, tileSize);
      const ry = wrapCoord(bx * sinR + by * cosR + half, tileSize);
      sites.push({ x: rx, y: ry });
    }
  }

  const insetFactor = Math.min(0.24, 0.02 + params.strokeWidth * 0.015);
  const chamferRatio = Math.min(0.38, (params.complexity - 1) * 0.042);
  const sw = Math.max(0.5, params.strokeWidth * 0.65);
  const elements: string[] = [];

  for (let i = 0; i < sites.length; i++) {
    const poly = computePeriodicVoronoiCell(i, sites, tileSize);
    if (poly.length < 3) continue;

    const fill = cellPalette[i % cellPalette.length];
    const accentStroke = cellPalette[(i + 2) % cellPalette.length];
    const { centroid } = polygonMetrics(poly);

    // Compute bounding box to emit only periodic shifts that intersect [0, tileSize]^2
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of poly) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }

    const pad = 12;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const dx = ox * tileSize;
        const dy = oy * tileSize;
        if (
          maxX + dx < -pad ||
          minX + dx > tileSize + pad ||
          maxY + dy < -pad ||
          minY + dy > tileSize + pad
        ) {
          continue;
        }

        const outerPath = buildChamferedPolygonPath(poly, insetFactor, chamferRatio, dx, dy);
        elements.push(
          `<path d="${outerPath}" fill="${fill}" fill-opacity="0.92" stroke="${bg}" stroke-width="${fmt(sw)}" stroke-linejoin="round" />`
        );

        // Stained-glass inner crystalline bevel highlight for higher complexity
        if (params.complexity >= 4) {
          const innerInset = Math.min(0.62, insetFactor + 0.16 + (params.complexity - 4) * 0.03);
          const innerPath = buildChamferedPolygonPath(poly, innerInset, chamferRatio * 0.85, dx, dy);
          elements.push(
            `<path d="${innerPath}" fill="none" stroke="${bg}" stroke-opacity="0.42" stroke-width="${fmt(Math.max(0.8, sw * 0.55))}" />`
          );
        }

        if (params.voronoiCentroids) {
          const cx = centroid.x + dx;
          const cy = centroid.y + dy;
          const dotR = Math.max(1.8, Math.min(7, step * 0.045 + params.strokeWidth * 0.25));
          elements.push(
            `<circle cx="${fmt(cx)}" cy="${fmt(cy)}" r="${fmt(dotR)}" fill="${bg}" stroke="${accentStroke}" stroke-width="${fmt(Math.max(0.7, dotR * 0.28))}" />`
          );
        }
      }
    }
  }

  return {
    svg: wrapTileSvg(tileSize, bg, '', elements.join('')),
    tileSize,
    elementCount: elements.length,
    mathTag: `VORONOI ${sites.length} CELLS`,
  };
}

/**
 * 3. GUILLOCHE ROSETTE
 * Banknote-inspired hypotrochoid and epitrochoid spirograph engravings placed on a centered
 * periodic lattice so interlocking moire rosettes cross all 4 tile edges seamlessly.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
function generateGuillocheTile(config: PatternConfig, tileSize: number): GeneratedTileResult {
  const { params, colors } = config;
  const [bg, c1, c2, c3, c4] = colors;
  const palette = [c1, c2, c3, c4];
  const rng = createPrng(params.seed * 53 + 19);

  const cols = Math.max(1, Math.min(4, Math.round(params.density * 0.45)));
  const step = tileSize / cols;
  const layers = Math.max(2, Math.min(10, Math.round(params.complexity)));
  const sw = Math.max(0.45, params.strokeWidth * 0.42);
  const baseRot = (params.rotation * Math.PI) / 180;

  // Choose clean integer lobe count so every hypotrochoid/epitrochoid closes cleanly in 2*pi
  const lobeChoices = [6, 8, 9, 10, 12, 14, 16];
  const primaryLobes = lobeChoices[rng.int(0, lobeChoices.length - 1)];
  const secondaryLobes = lobeChoices[(rng.int(0, lobeChoices.length - 1) + 2) % lobeChoices.length];

  /**
   * Builds a closed trochoid path centered at (0, 0).
   */
  const buildTrochoidPath = (
    outerRadius: number,
    lobes: number,
    amplitude: number,
    phase: number,
    epitrochoid: boolean
  ): string => {
    const samples = Math.max(140, lobes * 22);
    const pts: string[] = [];
    const rSmall = outerRadius / (epitrochoid ? lobes + 1 : lobes);
    const bigR = epitrochoid ? outerRadius - rSmall : outerRadius;
    const d = rSmall * (0.45 + amplitude * 1.15);

    for (let s = 0; s <= samples; s++) {
      const t = (s / samples) * Math.PI * 2;
      let x: number;
      let y: number;
      if (epitrochoid) {
        const ratio = (bigR + rSmall) / rSmall;
        x = (bigR + rSmall) * Math.cos(t) - d * Math.cos(ratio * t);
        y = (bigR + rSmall) * Math.sin(t) - d * Math.sin(ratio * t);
      } else {
        const ratio = (bigR - rSmall) / rSmall;
        x = (bigR - rSmall) * Math.cos(t) + d * Math.cos(ratio * t);
        y = (bigR - rSmall) * Math.sin(t) - d * Math.sin(ratio * t);
      }
      const rx = x * Math.cos(phase) - y * Math.sin(phase);
      const ry = x * Math.sin(phase) + y * Math.cos(phase);
      pts.push(`${s === 0 ? 'M' : 'L'} ${fmt(rx)} ${fmt(ry)}`);
    }
    pts.push('Z');
    return pts.join(' ');
  };

  // Predefine two reusable rosette groups inside <defs> so SVG stays compact and crisp
  const primaryRosettePaths: string[] = [];
  const secondaryRosettePaths: string[] = [];
  const baseRadius = step * (0.34 + params.jitter * 0.16);

  for (let l = 0; l < layers; l++) {
    const t = l / Math.max(1, layers - 1);
    const radius = baseRadius * (0.42 + t * 0.68);
    const phase = baseRot + l * ((Math.PI / primaryLobes) * (0.35 + params.jitter * 0.65));
    const amp = 0.28 + t * 0.58;
    const col = palette[l % palette.length];
    const opacity = 0.55 + (1 - Math.abs(t - 0.5)) * 0.4;
    const isEpi = l % 2 === 1 && params.jitter > 0.25;

    primaryRosettePaths.push(
      `<path d="${buildTrochoidPath(radius, primaryLobes, amp, phase, isEpi)}" fill="none" stroke="${col}" stroke-width="${fmt(sw)}" stroke-opacity="${fmt(opacity)}" />`
    );

    const secRadius = baseRadius * (0.28 + t * 0.54);
    const secPhase = -baseRot + l * ((Math.PI / secondaryLobes) * 0.5);
    const secCol = palette[(l + 2) % palette.length];
    secondaryRosettePaths.push(
      `<path d="${buildTrochoidPath(secRadius, secondaryLobes, amp * 0.85, secPhase, !isEpi)}" fill="none" stroke="${secCol}" stroke-width="${fmt(sw * 0.9)}" stroke-opacity="${fmt(opacity * 0.85)}" />`
    );
  }

  // Fine concentric security center ring
  primaryRosettePaths.push(
    `<circle cx="0" cy="0" r="${fmt(baseRadius * 0.14)}" fill="none" stroke="${c1}" stroke-width="${fmt(sw * 1.1)}" />`
  );
  secondaryRosettePaths.push(
    `<circle cx="0" cy="0" r="${fmt(baseRadius * 0.1)}" fill="${c3}" fill-opacity="0.7" />`
  );

  const defs = [
    `<g id="guilloche-a">${primaryRosettePaths.join('')}</g>`,
    `<g id="guilloche-b">${secondaryRosettePaths.join('')}</g>`,
  ].join('');

  // Place primary rosettes on half-shifted cell centers and secondary rosettes on all periodic vertices (0..cols)
  const uses: string[] = [];
  for (let gy = 0; gy < cols; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const cx = (gx + 0.5) * step;
      const cy = (gy + 0.5) * step;
      uses.push(`<use href="#guilloche-a" x="${fmt(cx)}" y="${fmt(cy)}" />`);
    }
  }
  for (let gy = 0; gy <= cols; gy++) {
    for (let gx = 0; gx <= cols; gx++) {
      const cx = gx * step;
      const cy = gy * step;
      uses.push(`<use href="#guilloche-b" x="${fmt(cx)}" y="${fmt(cy)}" />`);
    }
  }

  return {
    svg: wrapTileSvg(tileSize, bg, defs, uses.join('')),
    tileSize,
    elementCount: (primaryRosettePaths.length + secondaryRosettePaths.length) * uses.length,
    mathTag: `GUILLOCHE ${primaryLobes}-LOBE`,
  };
}

/**
 * 4. FLOW FIELD SILK
 * Traces RK2 midpoint streamlines through a strictly periodic 2D gradient noise field.
 * Unwrapped curves are emitted at every intersecting toroidal offset so strokes wrap across
 * all 4 boundaries with exact tangent continuity and zero seam artifacts.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
function generateFlowFieldTile(config: PatternConfig, tileSize: number): GeneratedTileResult {
  const { params, colors } = config;
  const [bg, c1, c2, c3, c4] = colors;
  const palette = [c1, c2, c3, c4];
  const rng = createPrng(params.seed * 67 + 29);

  const baseFreq = Math.max(2, Math.min(6, Math.round(2 + params.complexity * 0.35)));
  const octaves = params.complexity >= 6 ? 3 : 2;
  const fbm = createPeriodicFbm(params.seed, baseFreq, octaves);

  const baseAngle = (params.rotation * Math.PI) / 180;
  const curlStrength = Math.PI * (1.8 + params.jitter * 4.2);

  const fieldAngle = (x: number, y: number): number => {
    const u = wrapCoord(x, tileSize) / tileSize;
    const v = wrapCoord(y, tileSize) / tileSize;
    return baseAngle + fbm(u, v) * curlStrength;
  };

  const gridCount = Math.max(3, Math.min(12, Math.round(params.density)));
  const steps = Math.round(14 + params.complexity * 4.5);
  const stepLen = tileSize / (26 + params.complexity * 1.4);
  const baseSw = Math.max(0.6, params.strokeWidth * 0.72);
  const subRibbons = params.complexity >= 7 ? 3 : params.complexity >= 4 ? 2 : 1;

  const elements: string[] = [];

  for (let gy = 0; gy < gridCount; gy++) {
    for (let gx = 0; gx < gridCount; gx++) {
      const startX =
        ((gx + 0.5 + (rng.next() - 0.5) * (0.85 * Math.max(0.15, params.jitter))) / gridCount) *
        tileSize;
      const startY =
        ((gy + 0.5 + (rng.next() - 0.5) * (0.85 * Math.max(0.15, params.jitter))) / gridCount) *
        tileSize;

      // Trace forward and backward using RK2 midpoint integration in unwrapped R^2 space
      const traceDir = (dir: 1 | -1): Point2D[] => {
        const pts: Point2D[] = [];
        let cx = startX;
        let cy = startY;
        for (let s = 0; s < steps; s++) {
          const a0 = fieldAngle(cx, cy);
          const mx = cx + Math.cos(a0) * stepLen * 0.5 * dir;
          const my = cy + Math.sin(a0) * stepLen * 0.5 * dir;
          const a1 = fieldAngle(mx, my);
          cx += Math.cos(a1) * stepLen * dir;
          cy += Math.sin(a1) * stepLen * dir;
          pts.push({ x: cx, y: cy });
        }
        return pts;
      };

      const backward = traceDir(-1).reverse();
      const forward = traceDir(1);
      const curve: Point2D[] = [...backward, { x: startX, y: startY }, ...forward];

      // Determine all periodic tile shifts (tx, ty) that this unwrapped curve intersects
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of curve) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }

      const margin = baseSw * 3 + 8;
      const minTx = Math.floor((minX - margin) / tileSize);
      const maxTx = Math.floor((maxX + margin) / tileSize);
      const minTy = Math.floor((minY - margin) / tileSize);
      const maxTy = Math.floor((maxY + margin) / tileSize);

      const colorIdx = (gx + gy + rng.int(0, 3)) % palette.length;
      const mainColor = palette[colorIdx];
      const highlightColor = palette[(colorIdx + 1) % palette.length];
      const opacity = 0.52 + rng.next() * 0.42;

      for (let ty = minTy; ty <= maxTy; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          const shiftX = -tx * tileSize;
          const shiftY = -ty * tileSize;

          // Build smooth quadratic spline path through midpoints
          const buildPath = (offsetPerp: number): string => {
            const shifted = curve.map((p, idx) => {
              if (offsetPerp === 0) {
                return { x: p.x + shiftX, y: p.y + shiftY };
              }
              const prev = curve[Math.max(0, idx - 1)];
              const next = curve[Math.min(curve.length - 1, idx + 1)];
              const dx = next.x - prev.x;
              const dy = next.y - prev.y;
              const len = Math.hypot(dx, dy) || 1;
              return {
                x: p.x + shiftX - (dy / len) * offsetPerp,
                y: p.y + shiftY + (dx / len) * offsetPerp,
              };
            });

            const segs: string[] = [`M ${fmt(shifted[0].x)} ${fmt(shifted[0].y)}`];
            for (let i = 1; i < shifted.length - 1; i++) {
              const mx = (shifted[i].x + shifted[i + 1].x) * 0.5;
              const my = (shifted[i].y + shifted[i + 1].y) * 0.5;
              segs.push(`Q ${fmt(shifted[i].x)} ${fmt(shifted[i].y)} ${fmt(mx)} ${fmt(my)}`);
            }
            const last = shifted[shifted.length - 1];
            segs.push(`L ${fmt(last.x)} ${fmt(last.y)}`);
            return segs.join(' ');
          };

          elements.push(
            `<path d="${buildPath(0)}" fill="none" stroke="${mainColor}" stroke-width="${fmt(baseSw)}" stroke-opacity="${fmt(opacity)}" stroke-linecap="round" stroke-linejoin="round" />`
          );

          if (subRibbons >= 2) {
            elements.push(
              `<path d="${buildPath(baseSw * 1.35)}" fill="none" stroke="${highlightColor}" stroke-width="${fmt(Math.max(0.45, baseSw * 0.42))}" stroke-opacity="${fmt(opacity * 0.72)}" stroke-linecap="round" />`
            );
          }
          if (subRibbons >= 3) {
            elements.push(
              `<path d="${buildPath(-baseSw * 1.35)}" fill="none" stroke="${highlightColor}" stroke-width="${fmt(Math.max(0.45, baseSw * 0.35))}" stroke-opacity="${fmt(opacity * 0.55)}" stroke-linecap="round" />`
            );
          }
        }
      }
    }
  }

  return {
    svg: wrapTileSvg(tileSize, bg, '', elements.join('')),
    tileSize,
    elementCount: elements.length,
    mathTag: `SILK ${gridCount * gridCount} STREAMS`,
  };
}

/**
 * 5. ISOMETRIC CUBES
 * Architectural Escher tumbling blocks tessellation on an exact periodic rhombic lattice
 * with dynamic 3-face shading (top, left, right), inner recessed steps, and light-angle rotation.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
function generateIsometricTile(config: PatternConfig, tileSize: number): GeneratedTileResult {
  const { params, colors } = config;
  const [bg, c1, c2, c3, c4] = colors;
  const rng = createPrng(params.seed * 89 + 41);

  const cols = Math.max(2, Math.min(10, Math.round(params.density)));
  // Exact periodic vertical pair count maintaining canonical 30-degree isometric aspect ratio
  const rowPairs = Math.max(1, Math.round(cols / Math.sqrt(3)));
  const dx = tileSize / cols;
  const hw = dx * 0.5;
  const pairH = tileSize / rowPairs;
  const vh = pairH / 3;
  const sw = Math.max(0.4, params.strokeWidth * 0.55);

  // Rotate 3-face shading assignment smoothly according to light angle (params.rotation)
  const lightShift = Math.floor((((params.rotation % 360) + 360) % 360) / 120);
  const baseFaces = [c4, c2, c1];
  const altFaces = [c3, c1, c2];

  // Deterministic per-cell variation table indexed modulo (cols, rowPairs * 2) for strict periodicity
  const totalUniqueRows = rowPairs * 2;
  const cellModes = new Uint8Array(cols * totalUniqueRows);
  for (let i = 0; i < cellModes.length; i++) {
    const r = rng.next();
    if (r < params.jitter * 0.45) {
      cellModes[i] = 1; // Accent stepped block
    } else if (r < params.jitter * 0.72 && params.complexity >= 4) {
      cellModes[i] = 2; // Hollow recessed Escher inset cube
    } else {
      cellModes[i] = 0; // Classic architectural cube
    }
  }

  const elements: string[] = [];

  const polyStr = (pts: ReadonlyArray<[number, number]>): string =>
    pts.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');

  // Iterate including 1 periodic halo around every border so edge-straddling cubes wrap cleanly
  for (let row = -2; row <= totalUniqueRows + 1; row++) {
    const isOdd = positiveMod(row, 2) === 1;
    const cy = row * 1.5 * vh;
    const modRow = positiveMod(row, totalUniqueRows);

    for (let col = -1; col <= cols + 1; col++) {
      const cx = col * dx + (isOdd ? hw : 0);
      if (cx + hw < -4 || cx - hw > tileSize + 4 || cy + vh < -4 || cy - vh > tileSize + 4) {
        continue;
      }

      const modCol = positiveMod(col, cols);
      const mode = cellModes[modRow * cols + modCol];
      const paletteSet = mode === 1 ? altFaces : baseFaces;
      const topColor = paletteSet[(0 + lightShift) % 3];
      const leftColor = paletteSet[(1 + lightShift) % 3];
      const rightColor = paletteSet[(2 + lightShift) % 3];

      const topPts: Array<[number, number]> = [
        [cx, cy - vh],
        [cx + hw, cy - vh * 0.5],
        [cx, cy],
        [cx - hw, cy - vh * 0.5],
      ];
      const leftPts: Array<[number, number]> = [
        [cx - hw, cy - vh * 0.5],
        [cx, cy],
        [cx, cy + vh],
        [cx - hw, cy + vh * 0.5],
      ];
      const rightPts: Array<[number, number]> = [
        [cx + hw, cy - vh * 0.5],
        [cx + hw, cy + vh * 0.5],
        [cx, cy + vh],
        [cx, cy],
      ];

      elements.push(
        `<polygon points="${polyStr(topPts)}" fill="${topColor}" stroke="${bg}" stroke-width="${fmt(sw)}" stroke-linejoin="round" />`
      );
      elements.push(
        `<polygon points="${polyStr(leftPts)}" fill="${leftColor}" stroke="${bg}" stroke-width="${fmt(sw)}" stroke-linejoin="round" />`
      );
      elements.push(
        `<polygon points="${polyStr(rightPts)}" fill="${rightColor}" stroke="${bg}" stroke-width="${fmt(sw)}" stroke-linejoin="round" />`
      );

      // Escher recessed inner-cube cutout or architectural facade striping for higher complexity
      if (mode === 2 || params.complexity >= 6) {
        const s = mode === 2 ? 0.52 : 0.42;
        const innerTop: Array<[number, number]> = [
          [cx, cy - vh * s],
          [cx + hw * s, cy - vh * 0.5 * s],
          [cx, cy],
          [cx - hw * s, cy - vh * 0.5 * s],
        ];
        const innerLeft: Array<[number, number]> = [
          [cx - hw * s, cy - vh * 0.5 * s],
          [cx, cy],
          [cx, cy + vh * s],
          [cx - hw * s, cy + vh * 0.5 * s],
        ];
        const innerRight: Array<[number, number]> = [
          [cx + hw * s, cy - vh * 0.5 * s],
          [cx + hw * s, cy + vh * 0.5 * s],
          [cx, cy + vh * s],
          [cx, cy],
        ];
        // Inverted lighting inside recessed block produces classic Escher optical depth
        elements.push(
          `<polygon points="${polyStr(innerTop)}" fill="${rightColor}" stroke="${bg}" stroke-width="${fmt(sw * 0.7)}" stroke-linejoin="round" />`
        );
        elements.push(
          `<polygon points="${polyStr(innerLeft)}" fill="${topColor}" stroke="${bg}" stroke-width="${fmt(sw * 0.7)}" stroke-linejoin="round" />`
        );
        elements.push(
          `<polygon points="${polyStr(innerRight)}" fill="${leftColor}" stroke="${bg}" stroke-width="${fmt(sw * 0.7)}" stroke-linejoin="round" />`
        );
      }

      if (params.complexity >= 8) {
        // Subtle architectural hatch lines across top diamond
        const stepsHatch = 3;
        for (let h = 1; h < stepsHatch; h++) {
          const f = h / stepsHatch;
          const x1 = cx - hw * (1 - f);
          const y1 = cy - vh * 0.5 - vh * 0.5 * f;
          const x2 = cx + hw * f;
          const y2 = cy - vh * (1 - f) * 0.5;
          elements.push(
            `<line x1="${fmt(x1)}" y1="${fmt(y1)}" x2="${fmt(x2)}" y2="${fmt(y2)}" stroke="${bg}" stroke-opacity="0.35" stroke-width="${fmt(Math.max(0.5, sw * 0.5))}" />`
          );
        }
      }
    }
  }

  return {
    svg: wrapTileSvg(tileSize, bg, '', elements.join('')),
    tileSize,
    elementCount: elements.length,
    mathTag: `ISOMETRIC ${cols}x${totalUniqueRows}`,
  };
}

/**
 * 6. WALLPAPER KALEIDOSCOPE
 * Generates symmetrical geometric tile motifs under the 5 crystallographic wallpaper groups:
 * p4m (4-fold mirror), p6m (6-fold hexagonal mirror), p4 (4-fold chiral rotation),
 * pmm (orthogonal mirrors), and cmm (centered rhombic glide mirror).
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
function generateKaleidoscopeTile(config: PatternConfig, tileSize: number): GeneratedTileResult {
  const { params, colors } = config;
  const [bg, c1, c2, c3, c4] = colors;
  const palette = [c1, c2, c3, c4];
  const group = params.symmetryGroup;
  const rng = createPrng(params.seed * 101 + 59);

  const cells = Math.max(1, Math.min(4, Math.round(params.density * 0.45)));
  const unit = tileSize / cells;
  const halfUnit = unit * 0.5;
  const sw = Math.max(0.6, params.strokeWidth * 0.65);
  const shapeCount = Math.max(3, Math.round(params.complexity + 2));

  /**
   * Generates a rich geometric motif inside a canonical wedge [0, radius] x [0, radius]
   * with optional internal angular twist from params.rotation.
   */
  const buildFundamentalMotif = (radius: number, wedgeAngleDeg: number): string => {
    const shapes: string[] = [];
    const maxAngleRad = (wedgeAngleDeg * Math.PI) / 180;
    const twistRad = ((params.rotation % 90) * Math.PI) / 360;

    for (let i = 0; i < shapeCount; i++) {
      const col = palette[i % palette.length];
      const strokeCol = palette[(i + 1) % palette.length];
      const kind = rng.int(0, 3);
      const r1 = radius * rng.range(0.14, 0.92);
      const r2 = radius * rng.range(0.22, 0.98);
      const a1 = rng.range(0, maxAngleRad * 0.85) + twistRad * 0.25;
      const a2 = Math.min(maxAngleRad, a1 + rng.range(0.18, 0.65) * maxAngleRad);

      const x1 = Math.cos(a1) * r1;
      const y1 = Math.sin(a1) * r1;
      const x2 = Math.cos(a2) * r2;
      const y2 = Math.sin(a2) * r2;

      if (kind === 0) {
        // Geometric petal / kite polygon
        const midA = (a1 + a2) * 0.5;
        const midR = (r1 + r2) * (0.55 + params.jitter * 0.25);
        const xm = Math.cos(midA) * midR;
        const ym = Math.sin(midA) * midR;
        shapes.push(
          `<polygon points="${fmt(x1)},${fmt(y1)} ${fmt(xm)},${fmt(ym)} ${fmt(x2)},${fmt(y2)}" fill="${col}" fill-opacity="0.88" stroke="${bg}" stroke-width="${fmt(sw * 0.65)}" stroke-linejoin="round" />`
        );
      } else if (kind === 1) {
        // Concentric geometric arc ribbon
        const arcR = radius * (0.24 + (i / shapeCount) * 0.72);
        const ax1 = Math.cos(a1) * arcR;
        const ay1 = Math.sin(a1) * arcR;
        const ax2 = Math.cos(a2) * arcR;
        const ay2 = Math.sin(a2) * arcR;
        shapes.push(
          `<path d="M ${fmt(ax1)} ${fmt(ay1)} A ${fmt(arcR)} ${fmt(arcR)} 0 0 1 ${fmt(ax2)} ${fmt(ay2)}" fill="none" stroke="${col}" stroke-width="${fmt(sw * 1.4)}" stroke-linecap="round" />`
        );
      } else if (kind === 2) {
        // Bauhaus jewel disc with crisp ring
        const dotR = radius * rng.range(0.05, 0.14);
        shapes.push(
          `<circle cx="${fmt(x1)}" cy="${fmt(y1)}" r="${fmt(dotR)}" fill="${col}" stroke="${strokeCol}" stroke-width="${fmt(sw * 0.55)}" />`
        );
      } else {
        // Architectural faceted chevron bar
        const midA = (a1 + a2) * 0.5;
        const rInner = Math.min(r1, r2) * 0.68;
        const xi = Math.cos(midA) * rInner;
        const yi = Math.sin(midA) * rInner;
        shapes.push(
          `<path d="M ${fmt(x1)} ${fmt(y1)} L ${fmt(xi)} ${fmt(yi)} L ${fmt(x2)} ${fmt(y2)}" fill="none" stroke="${col}" stroke-width="${fmt(sw * 1.15)}" stroke-linecap="round" stroke-linejoin="round" />`
        );
      }
    }

    // Center focal jewel
    shapes.push(
      `<circle cx="0" cy="0" r="${fmt(radius * 0.09)}" fill="${c1}" stroke="${bg}" stroke-width="${fmt(sw * 0.7)}" />`
    );

    return shapes.join('');
  };

  let defs = '';
  const body: string[] = [];

  if (group === 'p6m') {
    // 6-fold hexagonal mirror symmetry mapped onto exact periodic centered rectangular lattice
    const cols = Math.max(1, Math.min(4, cells));
    const rowPairs = Math.max(1, Math.round(cols / Math.sqrt(3)));
    const dx = tileSize / cols;
    const dy = tileSize / rowPairs;
    const radius = Math.min(dx, dy) * 0.56;

    const wedge = buildFundamentalMotif(radius, 30);
    const rosetteTransforms: string[] = [];
    for (let k = 0; k < 6; k++) {
      const deg = k * 60;
      rosetteTransforms.push(`<use href="#k-wedge" transform="rotate(${deg})" />`);
      rosetteTransforms.push(`<use href="#k-wedge" transform="rotate(${deg}) scale(1,-1)" />`);
    }

    defs = `<g id="k-wedge">${wedge}</g><g id="k-rosette">${rosetteTransforms.join('')}</g>`;

    for (let py = -1; py <= rowPairs + 1; py++) {
      for (let px = -1; px <= cols + 1; px++) {
        // Primary lattice site
        const x1 = px * dx;
        const y1 = py * dy;
        body.push(`<use href="#k-rosette" x="${fmt(x1)}" y="${fmt(y1)}" />`);
        // Centered hexagonal offset site
        const x2 = (px + 0.5) * dx;
        const y2 = (py + 0.5) * dy;
        body.push(`<use href="#k-rosette" x="${fmt(x2)}" y="${fmt(y2)}" />`);
      }
    }
  } else {
    // Square / rectangular crystallographic wallpaper groups: p4m, p4, pmm, cmm
    const wedgeDeg = group === 'p4m' ? 45 : 90;
    const radius = halfUnit * (group === 'cmm' ? 0.92 : 0.96);
    const wedge = buildFundamentalMotif(radius, wedgeDeg);

    const cellSymmetry: string[] = [];
    if (group === 'p4m') {
      for (let k = 0; k < 4; k++) {
        const deg = k * 90;
        cellSymmetry.push(`<use href="#k-wedge" transform="rotate(${deg})" />`);
        cellSymmetry.push(`<use href="#k-wedge" transform="rotate(${deg}) scale(1,-1)" />`);
      }
    } else if (group === 'p4') {
      for (let k = 0; k < 4; k++) {
        cellSymmetry.push(`<use href="#k-wedge" transform="rotate(${k * 90})" />`);
      }
    } else {
      // pmm and cmm share D2 orthogonal mirror reflections inside each rosette
      cellSymmetry.push(`<use href="#k-wedge" />`);
      cellSymmetry.push(`<use href="#k-wedge" transform="scale(-1,1)" />`);
      cellSymmetry.push(`<use href="#k-wedge" transform="scale(1,-1)" />`);
      cellSymmetry.push(`<use href="#k-wedge" transform="scale(-1,-1)" />`);
    }

    defs = `<g id="k-wedge">${wedge}</g><g id="k-cell">${cellSymmetry.join('')}</g>`;

    for (let gy = 0; gy < cells; gy++) {
      for (let gx = 0; gx < cells; gx++) {
        const cx = (gx + 0.5) * unit;
        const cy = (gy + 0.5) * unit;
        body.push(`<use href="#k-cell" x="${fmt(cx)}" y="${fmt(cy)}" />`);
      }
    }

    // cmm adds centered rhombic lattice sites on all cell corners (0..cells)
    if (group === 'cmm') {
      for (let gy = 0; gy <= cells; gy++) {
        for (let gx = 0; gx <= cells; gx++) {
          const cx = gx * unit;
          const cy = gy * unit;
          body.push(`<use href="#k-cell" x="${fmt(cx)}" y="${fmt(cy)}" />`);
        }
      }
    }
  }

  return {
    svg: wrapTileSvg(tileSize, bg, defs, body.join('')),
    tileSize,
    elementCount: body.length * shapeCount * (group === 'p6m' ? 12 : group === 'p4m' ? 8 : 4),
    mathTag: `WALLPAPER ${group.toUpperCase()}`,
  };
}

/**
 * Main dispatcher generating a mathematically seamless vector SVG tile for any PatternConfig.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function generatePatternTileSvg(
  config: PatternConfig,
  tileSize = CANONICAL_TILE_SIZE
): GeneratedTileResult {
  switch (config.generator) {
    case 'truchet':
      return generateTruchetTile(config, tileSize);
    case 'voronoi':
      return generateVoronoiTile(config, tileSize);
    case 'guilloche':
      return generateGuillocheTile(config, tileSize);
    case 'flowfield':
      return generateFlowFieldTile(config, tileSize);
    case 'isometric':
      return generateIsometricTile(config, tileSize);
    case 'kaleidoscope':
      return generateKaleidoscopeTile(config, tileSize);
    default:
      return generateTruchetTile(config, tileSize);
  }
}
