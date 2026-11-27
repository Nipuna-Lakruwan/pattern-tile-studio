/*
 * File: src/engine/palettes.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Defines the 10 curated Designer Palettes and 6 CORS-free procedural starter
 *              artworks for the client-side K-Means Photo Palette Extractor.
 */

import type { DesignerPalette, StarterArtwork } from '../types/pattern';

export const DESIGNER_PALETTES: ReadonlyArray<DesignerPalette> = [
  {
    id: 'bauhaus-primary',
    name: 'Bauhaus Primary',
    category: 'Editorial',
    colors: ['#f4efe6', '#162447', '#d1493f', '#e7a936', '#2a6f97'],
  },
  {
    id: 'nordic-linen',
    name: 'Nordic Linen',
    category: 'Minimal',
    colors: ['#f5f2eb', '#2f3e46', '#6b705c', '#a5a58d', '#cb997e'],
  },
  {
    id: 'midnight-gold',
    name: 'Midnight Gold',
    category: 'Luxury',
    colors: ['#0f1320', '#e8c468', '#c6933a', '#4f6488', '#f5e9c8'],
  },
  {
    id: 'riso-neon',
    name: 'Riso Neon',
    category: 'Print',
    colors: ['#fff9f2', '#1d1b4b', '#ff3d7f', '#00c2a8', '#ffb703'],
  },
  {
    id: 'sage-clay',
    name: 'Sage & Clay',
    category: 'Organic',
    colors: ['#f2ede4', '#3d5245', '#c87255', '#87a08e', '#ddb892'],
  },
  {
    id: 'kyoto-indigo',
    name: 'Kyoto Indigo',
    category: 'Craft',
    colors: ['#edf2f7', '#1b2a4a', '#325288', '#7ea1c4', '#d96b52'],
  },
  {
    id: 'acid-chrome',
    name: 'Acid Chrome',
    category: 'Futuristic',
    colors: ['#121318', '#d4ff33', '#60f2d1', '#8a7aff', '#e4e7ef'],
  },
  {
    id: 'warm-terracotta',
    name: 'Warm Terracotta',
    category: 'Earth',
    colors: ['#f8efe4', '#8c3b27', '#d26b47', '#e5a45c', '#3c493f'],
  },
  {
    id: 'swiss-mono',
    name: 'Swiss Mono',
    category: 'Swiss',
    colors: ['#f7f7f5', '#141418', '#52525e', '#a1a1b0', '#e03e2d'],
  },
  {
    id: 'pastel-candy',
    name: 'Pastel Candy',
    category: 'Playful',
    colors: ['#fdf6fa', '#5c4b8a', '#f284b6', '#72c6d4', '#f7c56e'],
  },
];

export const STARTER_ARTWORKS: ReadonlyArray<StarterArtwork> = [
  {
    id: 'desert-dunes',
    name: 'Sahara Ochre',
    subtitle: 'Sunlit sandstone & cobalt shadow',
    accentHex: '#d26b47',
  },
  {
    id: 'kyoto-wave',
    name: 'Kyoto Indigo',
    subtitle: 'Ukiyo-e Prussian wave & vermilion sun',
    accentHex: '#1b2a4a',
  },
  {
    id: 'alpine-botanical',
    name: 'Alpine Moss',
    subtitle: 'Pine canopy, sage mist & amber resin',
    accentHex: '#3d5245',
  },
  {
    id: 'neon-arcade',
    name: 'Tokyo Dusk',
    subtitle: 'Electric magenta, cyan & midnight glass',
    accentHex: '#ff3d7f',
  },
  {
    id: 'bauhaus-studio',
    name: 'Weimar Poster',
    subtitle: 'Constructivist primary blocks on cream',
    accentHex: '#e7a936',
  },
  {
    id: 'ceramic-coast',
    name: 'Amalfi Glaze',
    subtitle: 'Mediterranean azure, lemon & terracotta',
    accentHex: '#2a6f97',
  },
];

const artworkDataCache = new Map<string, string>();

/**
 * Procedurally paints one of the 6 starter artworks onto an offscreen canvas and returns
 * a CORS-free PNG data URL ready for display and real K-Means pixel quantization.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function getStarterArtworkDataUrl(artworkId: string, size = 240): string {
  const cacheKey = `${artworkId}:${size}`;
  const cached = artworkDataCache.get(cacheKey);
  if (cached) return cached;

  if (typeof document === 'undefined') {
    return '';
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const s = size;

  switch (artworkId) {
    case 'desert-dunes': {
      const sky = ctx.createLinearGradient(0, 0, 0, s * 0.65);
      sky.addColorStop(0, '#1f3b68');
      sky.addColorStop(0.55, '#5983b0');
      sky.addColorStop(1, '#f4d3a1');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, s, s);

      ctx.fillStyle = '#f8efe4';
      ctx.beginPath();
      ctx.arc(s * 0.72, s * 0.28, s * 0.13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e5a45c';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.56);
      ctx.quadraticCurveTo(s * 0.32, s * 0.42, s * 0.65, s * 0.58);
      ctx.quadraticCurveTo(s * 0.88, s * 0.68, s, s * 0.52);
      ctx.lineTo(s, s);
      ctx.lineTo(0, s);
      ctx.fill();

      ctx.fillStyle = '#c85a32';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.74);
      ctx.quadraticCurveTo(s * 0.4, s * 0.6, s * 0.76, s * 0.78);
      ctx.lineTo(s, s * 0.72);
      ctx.lineTo(s, s);
      ctx.lineTo(0, s);
      ctx.fill();

      ctx.fillStyle = '#6f2618';
      ctx.beginPath();
      ctx.moveTo(0, s * 0.88);
      ctx.quadraticCurveTo(s * 0.52, s * 0.78, s, s * 0.92);
      ctx.lineTo(s, s);
      ctx.lineTo(0, s);
      ctx.fill();
      break;
    }

    case 'kyoto-wave': {
      ctx.fillStyle = '#f2ede4';
      ctx.fillRect(0, 0, s, s);

      ctx.fillStyle = '#d94f3d';
      ctx.beginPath();
      ctx.arc(s * 0.68, s * 0.3, s * 0.17, 0, Math.PI * 2);
      ctx.fill();

      const waveColors = ['#7ea1c4', '#325288', '#1b2a4a'];
      waveColors.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        const baseY = s * (0.48 + i * 0.16);
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= s; x += s / 16) {
          const y = baseY + Math.sin((x / s) * Math.PI * 3 + i * 1.4) * (s * 0.07);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(s, s);
        ctx.lineTo(0, s);
        ctx.closePath();
        ctx.fill();
      });
      break;
    }

    case 'alpine-botanical': {
      ctx.fillStyle = '#ece6d8';
      ctx.fillRect(0, 0, s, s);

      ctx.fillStyle = '#9bb5a1';
      ctx.beginPath();
      ctx.arc(s * 0.3, s * 0.35, s * 0.28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#385745';
      ctx.beginPath();
      ctx.arc(s * 0.68, s * 0.56, s * 0.32, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1e3328';
      ctx.fillRect(0, s * 0.72, s, s * 0.28);

      ctx.fillStyle = '#d89b48';
      ctx.beginPath();
      ctx.arc(s * 0.5, s * 0.34, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'neon-arcade': {
      const bg = ctx.createLinearGradient(0, 0, s, s);
      bg.addColorStop(0, '#101223');
      bg.addColorStop(1, '#261447');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, s, s);

      ctx.fillStyle = '#ff2e88';
      ctx.beginPath();
      ctx.arc(s * 0.36, s * 0.42, s * 0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#00e5c3';
      ctx.beginPath();
      ctx.arc(s * 0.72, s * 0.62, s * 0.22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffd166';
      ctx.fillRect(s * 0.14, s * 0.74, s * 0.72, s * 0.1);
      break;
    }

    case 'bauhaus-studio': {
      ctx.fillStyle = '#f4efe6';
      ctx.fillRect(0, 0, s, s);

      ctx.fillStyle = '#182544';
      ctx.fillRect(s * 0.08, s * 0.1, s * 0.36, s * 0.8);

      ctx.fillStyle = '#d63e34';
      ctx.beginPath();
      ctx.arc(s * 0.64, s * 0.36, s * 0.24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#eab32e';
      ctx.beginPath();
      ctx.moveTo(s * 0.44, s * 0.9);
      ctx.lineTo(s * 0.92, s * 0.9);
      ctx.lineTo(s * 0.68, s * 0.48);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#257099';
      ctx.fillRect(s * 0.48, s * 0.1, s * 0.42, s * 0.14);
      break;
    }

    case 'ceramic-coast':
    default: {
      ctx.fillStyle = '#f7f4ec';
      ctx.fillRect(0, 0, s, s);

      ctx.fillStyle = '#1d5d8c';
      ctx.fillRect(0, 0, s * 0.5, s * 0.5);

      ctx.fillStyle = '#63b4d1';
      ctx.fillRect(s * 0.5, s * 0.5, s * 0.5, s * 0.5);

      ctx.fillStyle = '#f2c94c';
      ctx.beginPath();
      ctx.arc(s * 0.74, s * 0.26, s * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d66843';
      ctx.beginPath();
      ctx.arc(s * 0.26, s * 0.74, s * 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  const url = canvas.toDataURL('image/png');
  artworkDataCache.set(cacheKey, url);
  return url;
}
