/*
 * File: src/engine/engine.test.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Comprehensive Vitest unit test suite covering deterministic PRNG seeding,
 *              strictly periodic noise boundaries, toroidal Voronoi distance and area
 *              conservation, K-Means++ RGB palette extraction, all 6 seamless SVG generators,
 *              all 5 wallpaper symmetry groups, CSS data-URI encoding, and #preset URL codecs.
 */

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PATTERN_CONFIG,
  GENERATOR_CATALOG,
  SYMMETRY_GROUPS,
  type PatternConfig,
} from '../types/pattern';
import { createPeriodicFbm, createPeriodicNoise, createPrng } from './prng';
import {
  computePeriodicVoronoiCell,
  polygonMetrics,
  toroidalDelta,
  toroidalDistance,
  wrapCoord,
} from './toroidalMath';
import { extractPaletteFromRgbArray, swatchesToStudioPalette } from './kmeans';
import { DESIGNER_PALETTES, STARTER_ARTWORKS } from './palettes';
import { generatePatternTileSvg } from './generators';
import {
  buildCssBackgroundSnippet,
  decodePresetToken,
  encodePresetToken,
  svgToCssDataUri,
} from './exportCodec';

describe('Deterministic PRNG & Periodic Noise Engine', () => {
  it('produces identical deterministic sequences for the same seed and diverges for different seeds', () => {
    const rngA = createPrng(20261128);
    const rngB = createPrng(20261128);
    const rngC = createPrng(98765432);

    const seqA = Array.from({ length: 12 }, () => rngA.next());
    const seqB = Array.from({ length: 12 }, () => rngB.next());
    const seqC = Array.from({ length: 12 }, () => rngC.next());

    expect(seqA).toEqual(seqB);
    expect(seqA).not.toEqual(seqC);
    for (const value of seqA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('maintains strict periodic equality across tile boundaries for 2D gradient noise and FBM', () => {
    const period = 4;
    const noise = createPeriodicNoise(4208, period);
    const fbm = createPeriodicFbm(4208, 3, 3);

    for (let i = 0; i < 10; i++) {
      const x = i * 0.37;
      const y = i * 0.61;
      expect(noise(x, y)).toBeCloseTo(noise(x + period, y), 10);
      expect(noise(x, y)).toBeCloseTo(noise(x, y + period), 10);
      expect(noise(x, y)).toBeCloseTo(noise(x + period, y + period), 10);

      const u = i / 10;
      const v = (i * 0.73) % 1;
      expect(fbm(u, v)).toBeCloseTo(fbm(u + 1, v), 10);
      expect(fbm(u, v)).toBeCloseTo(fbm(u, v + 1), 10);
    }
  });
});

describe('Toroidal Periodic Distance & Voronoi Tessellation', () => {
  it('computes shortest wrapped delta and distance across opposite tile edges', () => {
    expect(wrapCoord(-10, 512)).toBe(502);
    expect(wrapCoord(520, 512)).toBe(8);

    // Distance from x=10 to x=502 on a 512-unit torus wraps cleanly to -20
    expect(toroidalDelta(10, 502, 512)).toBe(-20);
    expect(toroidalDelta(502, 10, 512)).toBe(20);

    // Corner-to-corner across both wrapped edges: dx=6, dy=8 -> hypot=10
    expect(toroidalDistance(3, 4, 509, 508, 512)).toBeCloseTo(10, 8);
  });

  it('conserves exact total tile area T^2 across all periodic 3x3 Voronoi cells', () => {
    const tileSize = 512;
    const rng = createPrng(777);
    const sites = Array.from({ length: 16 }, () => ({
      x: rng.range(0, tileSize),
      y: rng.range(0, tileSize),
    }));

    let totalArea = 0;
    for (let i = 0; i < sites.length; i++) {
      const cell = computePeriodicVoronoiCell(i, sites, tileSize);
      expect(cell.length).toBeGreaterThanOrEqual(3);
      totalArea += polygonMetrics(cell).area;
    }

    // Periodic Voronoi cells must partition the torus with zero gaps and zero overlaps
    expect(totalArea).toBeCloseTo(tileSize * tileSize, 1);
  });
});

describe('Client-Side K-Means++ Color Quantization', () => {
  it('recovers planted RGB color clusters accurately from a synthetic pixel array', () => {
    const targetClusters: Array<[number, number, number]> = [
      [245, 240, 230], // Cream
      [22, 36, 71],    // Deep Navy
      [210, 72, 62],   // Vermilion
      [232, 170, 52],  // Ochre
      [42, 112, 152],  // Cerulean
    ];

    const pixels: number[] = [];
    for (const [r, g, b] of targetClusters) {
      for (let count = 0; count < 80; count++) {
        pixels.push(r, g, b);
      }
    }

    const swatches = extractPaletteFromRgbArray(pixels, {
      k: 5,
      channels: 3,
      maxIterations: 30,
      seed: 42,
    });

    expect(swatches).toHaveLength(5);
    const totalShare = swatches.reduce((acc, s) => acc + s.share, 0);
    expect(totalShare).toBeCloseTo(1, 5);

    // Every planted RGB target should match one recovered centroid within Euclidean distance < 4
    for (const target of targetClusters) {
      const found = swatches.some(
        (s) =>
          Math.hypot(
            s.rgb[0] - target[0],
            s.rgb[1] - target[1],
            s.rgb[2] - target[2]
          ) < 4
      );
      expect(found).toBe(true);
    }

    const studioPalette = swatchesToStudioPalette(swatches);
    expect(studioPalette).toHaveLength(5);
    for (const hex of studioPalette) {
      expect(hex).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
});

describe('Six Seamless SVG Pattern Generators & Symmetry Groups', () => {
  it('generates deterministic, valid SVG tiles for all 6 parametric generators', () => {
    expect(GENERATOR_CATALOG).toHaveLength(6);

    for (const meta of GENERATOR_CATALOG) {
      const cfg: PatternConfig = {
        ...DEFAULT_PATTERN_CONFIG,
        generator: meta.id,
        params: {
          ...DEFAULT_PATTERN_CONFIG.params,
          ...(meta.defaultParams ?? {}),
          seed: 1337,
        },
      };

      const run1 = generatePatternTileSvg(cfg, 512);
      const run2 = generatePatternTileSvg(cfg, 512);

      expect(run1.svg).toBe(run2.svg);
      expect(run1.svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
      expect(run1.svg).toContain('viewBox="0 0 512 512"');
      expect(run1.svg.endsWith('</svg>')).toBe(true);
      expect(run1.elementCount).toBeGreaterThan(0);
    }
  });

  it('supports all 5 Wallpaper Kaleidoscope symmetry groups (p4m, p6m, p4, pmm, cmm)', () => {
    const outputs = new Set<string>();

    for (const group of SYMMETRY_GROUPS) {
      const cfg: PatternConfig = {
        ...DEFAULT_PATTERN_CONFIG,
        generator: 'kaleidoscope',
        params: {
          ...DEFAULT_PATTERN_CONFIG.params,
          symmetryGroup: group.id,
          seed: 9001,
        },
      };
      const result = generatePatternTileSvg(cfg, 512);
      expect(result.mathTag).toBe(`WALLPAPER ${group.id.toUpperCase()}`);
      expect(result.svg).toContain('id="k-wedge"');
      outputs.add(result.svg);
    }

    expect(outputs.size).toBe(5);
  });

  it('ships 10 curated Designer Palettes and 6 Starter Artworks with valid hex codes', () => {
    expect(DESIGNER_PALETTES).toHaveLength(10);
    expect(STARTER_ARTWORKS).toHaveLength(6);

    for (const pal of DESIGNER_PALETTES) {
      expect(pal.colors).toHaveLength(5);
      for (const hex of pal.colors) {
        expect(hex).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
    }
  });
});

describe('CSS Data-URI Generator & Shareable Preset URL Codec', () => {
  it('encodes SVG tiles into safe, ready-to-paste CSS background-image snippets', () => {
    const result = generatePatternTileSvg(DEFAULT_PATTERN_CONFIG, 512);
    const uri = svgToCssDataUri(result.svg);
    const snippet = buildCssBackgroundSnippet(result.svg, 256);

    expect(uri.startsWith('url("data:image/svg+xml,')).toBe(true);
    expect(uri.endsWith('")')).toBe(true);
    // Must not contain raw unescaped double quotes inside the data URI payload
    expect(uri.slice(5, -2)).not.toContain('"');
    expect(uri).not.toContain('\n');

    expect(snippet).toContain('background-image: url("data:image/svg+xml,');
    expect(snippet).toContain('background-repeat: repeat;');
    expect(snippet).toContain('background-size: 256px 256px;');
  });

  it('round-trips PatternConfig through #preset=... URL tokens cleanly', () => {
    const customConfig: PatternConfig = {
      ...DEFAULT_PATTERN_CONFIG,
      generator: 'kaleidoscope',
      paletteId: 'midnight-gold',
      colors: ['#0f1320', '#e8c468', '#c6933a', '#4f6488', '#f5e9c8'],
      previewMode: 3,
      params: {
        ...DEFAULT_PATTERN_CONFIG.params,
        density: 8,
        strokeWidth: 3.2,
        complexity: 9,
        rotation: 120,
        jitter: 0.64,
        seed: 55123,
        tileScale: 1.35,
        symmetryGroup: 'p6m',
        truchetBridges: false,
        voronoiCentroids: false,
      },
    };

    const token = encodePresetToken(customConfig);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);

    const decoded = decodePresetToken(`#preset=${token}`);
    expect(decoded).not.toBeNull();
    expect(decoded?.generator).toBe('kaleidoscope');
    expect(decoded?.colors).toEqual(customConfig.colors);
    expect(decoded?.previewMode).toBe(3);
    expect(decoded?.params).toEqual(customConfig.params);
  });

  it('returns null gracefully on corrupted or empty #preset tokens', () => {
    expect(decodePresetToken('')).toBeNull();
    expect(decodePresetToken('#preset=')).toBeNull();
    expect(decodePresetToken('#preset=!!!not-valid-base64!!!')).toBeNull();
  });
});
