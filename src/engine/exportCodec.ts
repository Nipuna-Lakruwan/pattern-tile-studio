/*
 * File: src/engine/exportCodec.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Converts seamless vector SVG tiles into CSS background-image data URIs,
 *              encodes/decodes shareable #preset=... URL hashes, and rasterizes high-res
 *              1x/2x/4K single-tile or tiled-wallpaper PNG blobs in the browser.
 */

import {
  DEFAULT_PATTERN_CONFIG,
  DEFAULT_PATTERN_PARAMS,
  type PaletteTuple,
  type PatternConfig,
  type PatternGeneratorId,
  type PreviewRepeatMode,
  type SymmetryGroup,
} from '../types/pattern';

const VALID_GENERATORS: readonly PatternGeneratorId[] = [
  'truchet',
  'voronoi',
  'guilloche',
  'flowfield',
  'isometric',
  'kaleidoscope',
];

const VALID_SYMMETRIES: readonly SymmetryGroup[] = ['p4m', 'p6m', 'p4', 'pmm', 'cmm'];

/**
 * Minifies whitespace inside an SVG document while preserving attribute values.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function compactSvgMarkup(svg: string): string {
  return svg
    .replace(/\r?\n|\t/g, ' ')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Encodes an SVG string into a compact, cross-browser CSS url("data:image/svg+xml,...") token.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function svgToCssDataUri(svg: string): string {
  const compact = compactSvgMarkup(svg);
  const encoded = encodeURIComponent(compact)
    .replace(/%20/g, ' ')
    .replace(/%3D/g, '=')
    .replace(/%3A/g, ':')
    .replace(/%2F/g, '/')
    .replace(/%22/g, "'")
    .replace(/'/g, '%27');
  return `url("data:image/svg+xml,${encoded}")`;
}

/**
 * Produces a drop-in CSS snippet for using the generated tile as a seamless repeating background.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function buildCssBackgroundSnippet(svg: string, tileSizePx: number): string {
  const size = Math.max(32, Math.round(tileSizePx));
  const uri = svgToCssDataUri(svg);
  return [
    '.pattern-surface {',
    `  background-image: ${uri};`,
    '  background-repeat: repeat;',
    `  background-size: ${size}px ${size}px;`,
    '}',
  ].join('\n');
}

interface CompactPresetPayload {
  g: PatternGeneratorId;
  d: number;
  sw: number;
  cx: number;
  r: number;
  j: number;
  s: number;
  ts: number;
  sg: SymmetryGroup;
  tb: boolean;
  vc: boolean;
  c: PaletteTuple;
  p: string;
  pm: PreviewRepeatMode;
}

function toUrlSafeBase64(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromUrlSafeBase64(token: string): string {
  const normalized = token.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(padded, 'base64').toString('utf-8');
}

/**
 * Encodes the active PatternConfig into a compact URL-safe token for #preset=<token> links.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function encodePresetToken(config: PatternConfig): string {
  const payload: CompactPresetPayload = {
    g: config.generator,
    d: config.params.density,
    sw: config.params.strokeWidth,
    cx: config.params.complexity,
    r: config.params.rotation,
    j: config.params.jitter,
    s: config.params.seed,
    ts: config.params.tileScale,
    sg: config.params.symmetryGroup,
    tb: config.params.truchetBridges,
    vc: config.params.voronoiCentroids,
    c: config.colors,
    p: config.paletteId,
    pm: config.previewMode,
  };
  return toUrlSafeBase64(JSON.stringify(payload));
}

function isValidHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
}

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

/**
 * Decodes a #preset=<token> hash string or raw token back into a sanitized PatternConfig.
 * Returns null if the token is missing, corrupted, or fails schema checks.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function decodePresetToken(hashOrToken: string): PatternConfig | null {
  try {
    const raw = hashOrToken.startsWith('#preset=')
      ? hashOrToken.slice('#preset='.length)
      : hashOrToken.trim();
    if (!raw) return null;

    const parsed = JSON.parse(fromUrlSafeBase64(raw)) as Partial<CompactPresetPayload>;
    if (!parsed || typeof parsed !== 'object') return null;

    const generator = VALID_GENERATORS.includes(parsed.g as PatternGeneratorId)
      ? (parsed.g as PatternGeneratorId)
      : DEFAULT_PATTERN_CONFIG.generator;

    const symmetryGroup = VALID_SYMMETRIES.includes(parsed.sg as SymmetryGroup)
      ? (parsed.sg as SymmetryGroup)
      : DEFAULT_PATTERN_PARAMS.symmetryGroup;

    const colors: PaletteTuple =
      Array.isArray(parsed.c) && parsed.c.length === 5 && parsed.c.every(isValidHex)
        ? (parsed.c as PaletteTuple)
        : [...DEFAULT_PATTERN_CONFIG.colors];

    const previewMode: PreviewRepeatMode =
      parsed.pm === 1 || parsed.pm === 2 || parsed.pm === 3 ? parsed.pm : 2;

    return {
      ...DEFAULT_PATTERN_CONFIG,
      generator,
      colors,
      paletteId: typeof parsed.p === 'string' ? parsed.p : 'custom',
      previewMode,
      params: {
        density: clampNum(parsed.d, 2, 16, DEFAULT_PATTERN_PARAMS.density),
        strokeWidth: clampNum(parsed.sw, 0.5, 12, DEFAULT_PATTERN_PARAMS.strokeWidth),
        complexity: clampNum(parsed.cx, 1, 10, DEFAULT_PATTERN_PARAMS.complexity),
        rotation: clampNum(parsed.r, 0, 360, DEFAULT_PATTERN_PARAMS.rotation),
        jitter: clampNum(parsed.j, 0, 1, DEFAULT_PATTERN_PARAMS.jitter),
        seed: Math.round(clampNum(parsed.s, 1, 99999, DEFAULT_PATTERN_PARAMS.seed)),
        tileScale: clampNum(parsed.ts, 0.5, 2, DEFAULT_PATTERN_PARAMS.tileScale),
        symmetryGroup,
        truchetBridges:
          typeof parsed.tb === 'boolean' ? parsed.tb : DEFAULT_PATTERN_PARAMS.truchetBridges,
        voronoiCentroids:
          typeof parsed.vc === 'boolean' ? parsed.vc : DEFAULT_PATTERN_PARAMS.voronoiCentroids,
      },
    };
  } catch {
    return null;
  }
}

/**
 * Renders a seamless vector SVG tile onto a high-resolution offscreen canvas (up to 4096x4096)
 * either as a single tile (repeatCount = 1) or as an N x N tiled wallpaper, returning a PNG Blob.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function renderSvgToPngBlob(
  svg: string,
  outputSizePx: number,
  repeatCount = 1
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const objectUrl = URL.createObjectURL(svgBlob);
    const img = new Image();

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = outputSizePx;
        canvas.height = outputSizePx;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas 2D context unavailable'));
          return;
        }

        const reps = Math.max(1, Math.round(repeatCount));
        const cellSize = outputSizePx / reps;
        for (let gy = 0; gy < reps; gy++) {
          for (let gx = 0; gx < reps; gx++) {
            ctx.drawImage(
              img,
              Math.floor(gx * cellSize),
              Math.floor(gy * cellSize),
              Math.ceil(cellSize),
              Math.ceil(cellSize)
            );
          }
        }

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error('Failed to encode PNG blob'));
              return;
            }
            resolve(blob);
          },
          'image/png',
          1
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to rasterize SVG tile'));
    };

    img.src = objectUrl;
  });
}
