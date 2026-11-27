/*
 * File: src/engine/kmeans.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Client-side K-Means++ color quantization engine that extracts a harmonious
 *              5-color studio palette from raw RGB/RGBA pixel arrays or uploaded photos.
 */

import type { ExtractedSwatch, PaletteTuple } from '../types/pattern';
import { createPrng } from './prng';

export interface KMeansOptions {
  /** Number of color clusters to extract (default 5). */
  k?: number;
  /** Maximum Lloyd refinement iterations (default 24). */
  maxIterations?: number;
  /** Deterministic PRNG seed for K-Means++ initialization (default 42). */
  seed?: number;
  /** Number of channels per pixel: 3 for RGB arrays, 4 for RGBA ImageData (default 4). */
  channels?: 3 | 4;
}

/**
 * Formats an RGB triplet (0-255) into a lowercase 6-digit hex color string.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const hex = (v: number) => clamp(v).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/**
 * Parses a hex color string (#rrggbb) into an [r, g, b] tuple.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function hexToRgb(hex: string): [number, number, number] {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Computes perceptual relative luminance (ITU-R BT.709) in [0, 1].
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function relativeLuminance(rgb: [number, number, number]): number {
  return (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255;
}

/**
 * Computes approximate HSV saturation in [0, 1] for accent ranking.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
function colorSaturation(rgb: [number, number, number]): number {
  const r = rgb[0] / 255;
  const g = rgb[1] / 255;
  const b = rgb[2] / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}

function rgbDistSq(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  // Redmean perceptual weighting emphasizes green/red differences over blue
  const rMean = (a[0] + b[0]) * 0.5;
  return (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
}

/**
 * Runs K-Means++ color quantization over an RGB or RGBA pixel array and returns k sorted swatches.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function extractPaletteFromRgbArray(
  pixels: Uint8ClampedArray | Uint8Array | readonly number[],
  options: KMeansOptions = {}
): ExtractedSwatch[] {
  const k = Math.max(1, Math.min(12, options.k ?? 5));
  const maxIterations = Math.max(1, options.maxIterations ?? 24);
  const channels = options.channels ?? 4;
  const rng = createPrng(options.seed ?? 42);

  // Subsample large buffers to <= 2400 pixels for instant interactive latency
  const totalPixels = Math.floor(pixels.length / channels);
  const sampleStride = Math.max(1, Math.floor(totalPixels / 2400));
  const samples: Array<[number, number, number]> = [];

  for (let p = 0; p < totalPixels; p += sampleStride) {
    const idx = p * channels;
    if (channels === 4 && pixels[idx + 3] < 128) continue;
    samples.push([pixels[idx], pixels[idx + 1], pixels[idx + 2]]);
  }

  if (samples.length === 0) {
    return Array.from({ length: k }, (_, i) => {
      const v = Math.round((i / Math.max(1, k - 1)) * 220 + 20);
      return { hex: rgbToHex(v, v, v), rgb: [v, v, v], share: 1 / k };
    });
  }

  // K-Means++ seeding: pick first centroid deterministically, then sample proportional to D^2
  const centroids: Array<[number, number, number]> = [];
  const firstIdx = rng.int(0, samples.length - 1);
  centroids.push([...samples[firstIdx]]);

  const minDists = new Float64Array(samples.length).fill(Infinity);
  for (let c = 1; c < k; c++) {
    let totalDist = 0;
    const latest = centroids[c - 1];
    for (let i = 0; i < samples.length; i++) {
      const d = rgbDistSq(samples[i], latest);
      if (d < minDists[i]) minDists[i] = d;
      totalDist += minDists[i];
    }

    if (totalDist <= 1e-6) {
      centroids.push([...samples[rng.int(0, samples.length - 1)]]);
      continue;
    }

    let threshold = rng.next() * totalDist;
    let chosenIdx = samples.length - 1;
    for (let i = 0; i < samples.length; i++) {
      threshold -= minDists[i];
      if (threshold <= 0) {
        chosenIdx = i;
        break;
      }
    }
    centroids.push([...samples[chosenIdx]]);
  }

  // Lloyd refinement loop
  const assignments = new Int32Array(samples.length);
  const sumR = new Float64Array(k);
  const sumG = new Float64Array(k);
  const sumB = new Float64Array(k);
  const counts = new Int32Array(k);

  for (let iter = 0; iter < maxIterations; iter++) {
    sumR.fill(0);
    sumG.fill(0);
    sumB.fill(0);
    counts.fill(0);

    let changed = false;
    for (let i = 0; i < samples.length; i++) {
      const sample = samples[i];
      let bestCluster = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c++) {
        const d = rgbDistSq(sample, centroids[c]);
        if (d < bestDist) {
          bestDist = d;
          bestCluster = c;
        }
      }
      if (assignments[i] !== bestCluster) {
        assignments[i] = bestCluster;
        changed = true;
      }
      sumR[bestCluster] += sample[0];
      sumG[bestCluster] += sample[1];
      sumB[bestCluster] += sample[2];
      counts[bestCluster] += 1;
    }

    for (let c = 0; c < k; c++) {
      if (counts[c] > 0) {
        centroids[c] = [
          sumR[c] / counts[c],
          sumG[c] / counts[c],
          sumB[c] / counts[c],
        ];
      }
    }

    if (!changed && iter > 0) break;
  }

  const swatches: ExtractedSwatch[] = centroids.map((rgb, idx) => {
    const rounded: [number, number, number] = [
      Math.round(rgb[0]),
      Math.round(rgb[1]),
      Math.round(rgb[2]),
    ];
    return {
      hex: rgbToHex(rounded[0], rounded[1], rounded[2]),
      rgb: rounded,
      share: counts[idx] / samples.length,
    };
  });

  // Sort by descending cluster share
  swatches.sort((a, b) => b.share - a.share);
  return swatches;
}

/**
 * Arranges 5 extracted swatches into a high-contrast Pattern Studio 5-tuple:
 * [background, primary, secondary, accent, highlight].
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function swatchesToStudioPalette(swatches: readonly ExtractedSwatch[]): PaletteTuple {
  const padded = [...swatches];
  while (padded.length < 5) {
    padded.push(
      padded[padded.length - 1] ?? {
        hex: '#141418',
        rgb: [20, 20, 24],
        share: 0,
      }
    );
  }
  const top5 = padded.slice(0, 5);

  // Pick background as either the lightest or darkest extreme with highest neutral dominance
  const byLum = [...top5].sort((a, b) => relativeLuminance(a.rgb) - relativeLuminance(b.rgb));
  const lightest = byLum[byLum.length - 1];
  const darkest = byLum[0];
  const bg =
    relativeLuminance(lightest.rgb) > 0.72 || lightest.share >= darkest.share
      ? lightest
      : darkest;

  const remaining = top5.filter((s) => s !== bg);
  // Rank remaining colors by contrast distance against background and chroma richness
  const bgLum = relativeLuminance(bg.rgb);
  remaining.sort((a, b) => {
    const scoreA = Math.abs(relativeLuminance(a.rgb) - bgLum) * 0.75 + colorSaturation(a.rgb) * 0.25;
    const scoreB = Math.abs(relativeLuminance(b.rgb) - bgLum) * 0.75 + colorSaturation(b.rgb) * 0.25;
    return scoreB - scoreA;
  });

  return [
    bg.hex,
    remaining[0].hex,
    remaining[1].hex,
    remaining[2].hex,
    remaining[3].hex,
  ];
}

/**
 * Loads an image URL or data URI in the browser, downscales to 96x96, and runs K-Means++
 * quantization to extract 5 swatches directly on the client.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function extractPaletteFromImageUrl(
  imageUrl: string,
  k = 5
): Promise<{ swatches: ExtractedSwatch[]; palette: PaletteTuple }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 96;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const imageData = ctx.getImageData(0, 0, size, size);
        const swatches = extractPaletteFromRgbArray(imageData.data, {
          k,
          channels: 4,
          maxIterations: 28,
          seed: 42,
        });
        resolve({
          swatches,
          palette: swatchesToStudioPalette(swatches),
        });
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Unable to decode image for palette extraction'));
    img.src = imageUrl;
  });
}
