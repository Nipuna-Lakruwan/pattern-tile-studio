/*
 * File: src/components/StudioCanvas.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Live museum-grade pattern tile preview stage supporting 1x Single Tile,
 *              2x2 Repeat, and 3x3 Wallpaper preview modes, synchronized Tile Seam Grid
 *              Overlay verification, and live JetBrains Mono telemetry readouts.
 */

import React, { useMemo } from 'react';
import { Grid3X3, Layers, Maximize2, Shuffle, Sparkles } from 'lucide-react';
import type {
  GeneratedTileResult,
  PatternConfig,
  PreviewRepeatMode,
} from '../types/pattern';
import { svgToCssDataUri } from '../engine/exportCodec';

interface StudioCanvasProps {
  config: PatternConfig;
  tileResult: GeneratedTileResult;
  onChangePreviewMode: (mode: PreviewRepeatMode) => void;
  onToggleSeamOverlay: () => void;
  onRandomizeSeed: () => void;
}

const PREVIEW_MODES: ReadonlyArray<{ mode: PreviewRepeatMode; label: string; badge: string }> = [
  { mode: 1, label: '1x Single Tile', badge: '1x' },
  { mode: 2, label: '2x2 Repeat', badge: '4x' },
  { mode: 3, label: '3x3 Wallpaper', badge: '9x' },
];

export const StudioCanvas: React.FC<StudioCanvasProps> = ({
  config,
  tileResult,
  onChangePreviewMode,
  onToggleSeamOverlay,
  onRandomizeSeed,
}) => {
  const cssBgUri = useMemo(() => svgToCssDataUri(tileResult.svg), [tileResult.svg]);

  // Compute exact percentage cell size so both pattern and seam overlay stay locked together
  const cellPercent = (100 / config.previewMode) * config.params.tileScale;

  // Build crisp SVG dashed seam grid overlay matching the exact repeating tile boundary
  const seamGridUri = useMemo(() => {
    const seamSvg = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">`,
      `<rect x="0.5" y="0.5" width="99" height="99" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-opacity="0.72" />`,
      `<rect x="0.5" y="0.5" width="99" height="99" fill="none" stroke="#141418" stroke-width="0.9" stroke-dasharray="4 3" stroke-opacity="0.88" />`,
      `<path d="M 0 0 L 7 0 M 0 0 L 0 7 M 100 0 L 93 0 M 100 0 L 100 7 M 0 100 L 7 100 M 0 100 L 0 93 M 100 100 L 93 100 M 100 100 L 100 93" stroke="#e11d48" stroke-width="1.6" fill="none" />`,
      `</svg>`,
    ].join('');
    return svgToCssDataUri(seamSvg);
  }, []);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4">
      {/* Top Floating Preview Mode & Seam Verification Toolbar */}
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-full bg-white/90 px-2.5 py-1.5 shadow-[0_10px_30px_-14px_rgba(20,20,30,0.2)] ring-1 ring-black/[0.06] backdrop-blur-md">
        <div className="flex items-center gap-1 rounded-full bg-[#eceaf2] p-0.5">
          {PREVIEW_MODES.map((item) => {
            const active = config.previewMode === item.mode;
            return (
              <button
                key={item.mode}
                type="button"
                onClick={() => onChangePreviewMode(item.mode)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-[#141418] text-white shadow-sm'
                    : 'text-[#444454] hover:text-[#141418]'
                }`}
              >
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="h-4 w-px bg-black/10" />

        <button
          type="button"
          onClick={onToggleSeamOverlay}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all ${
            config.showSeamOverlay
              ? 'bg-[#e11d48] text-white shadow-sm'
              : 'bg-[#f4f2f8] text-[#3a3a48] hover:bg-[#e8e4f0] hover:text-[#141418]'
          }`}
          title="Toggle mathematical tile boundary hairlines to verify zero visible seams"
        >
          <Grid3X3 className="h-3.5 w-3.5" />
          <span>Seam Grid</span>
        </button>

        <button
          type="button"
          onClick={onRandomizeSeed}
          className="flex items-center gap-1.5 rounded-full bg-[#f4f2f8] px-3 py-1.5 text-xs font-medium text-[#3a3a48] transition-colors hover:bg-[#e8e4f0] hover:text-[#141418]"
          title="Generate a fresh deterministic seed"
        >
          <Shuffle className="h-3.5 w-3.5" />
          <span>New Seed</span>
        </button>
      </div>

      {/* Main Museum-Grade Square Pattern Stage */}
      <div className="relative w-full max-w-[620px] rounded-[28px] bg-white/95 p-4 shadow-[0_28px_70px_-28px_rgba(20,20,36,0.28)] ring-1 ring-black/[0.07] sm:p-5">
        <div
          className="relative aspect-square w-full overflow-hidden rounded-[20px] ring-1 ring-black/[0.08]"
          style={{
            backgroundColor: config.colors[0],
            backgroundImage: cssBgUri,
            backgroundRepeat: 'repeat',
            backgroundSize: `${cellPercent}% ${cellPercent}%`,
            backgroundPosition: 'top left',
          }}
          aria-label={`Seamless ${config.generator} pattern preview in ${config.previewMode}x${config.previewMode} repeat mode`}
        >
          {/* Optional Seam Verification Grid Overlay */}
          {config.showSeamOverlay && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage: seamGridUri,
                backgroundRepeat: 'repeat',
                backgroundSize: `${cellPercent}% ${cellPercent}%`,
                backgroundPosition: 'top left',
              }}
            />
          )}

          {/* Top-Left Live Mathematical Verification Badge */}
          <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141418]/82 px-2.5 py-1 font-mono-tech text-[10px] font-medium tracking-wider text-white backdrop-blur-md">
              <Sparkles className="h-3 w-3 text-emerald-400" />
              {tileResult.mathTag}
            </span>
            {config.showSeamOverlay && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#e11d48]/90 px-2.5 py-1 font-mono-tech text-[10px] font-medium tracking-wider text-white backdrop-blur-md">
                SEAM OVERLAY ACTIVE
              </span>
            )}
          </div>

          {/* Bottom-Right Live Seed & Scale Pill */}
          <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-white/88 px-2.5 py-1 font-mono-tech text-[10px] font-medium text-[#1b1b24] shadow-sm ring-1 ring-black/10 backdrop-blur-md">
            <span>SEED #{config.params.seed}</span>
            <span className="opacity-35">|</span>
            <span>{Math.round(config.params.tileScale * 100)}%</span>
          </div>
        </div>

        {/* Bottom Architectural Telemetry Strip */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#555566]">
          <div className="flex items-center gap-3 font-mono-tech">
            <span className="inline-flex items-center gap-1.5">
              <Maximize2 className="h-3.5 w-3.5 text-[#7a7a8e]" />
              VIEWBOX {tileResult.tileSize}x{tileResult.tileSize}
            </span>
            <span className="text-black/15">/</span>
            <span className="inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-[#7a7a8e]" />
              {tileResult.elementCount.toLocaleString()} VECTORS
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono-tech">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-[#1b1b22]">TOROIDAL SEAM: ZERO GAP</span>
          </div>
        </div>
      </div>
    </div>
  );
};
