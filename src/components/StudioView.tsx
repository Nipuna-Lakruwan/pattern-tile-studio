/*
 * File: src/components/StudioView.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Main Swiss editorial studio workspace integrating all 6 seamless pattern
 *              generators, tactile scrubbable sliders, 10 curated palettes, K-Means photo
 *              palette extraction, snapshot history, shareable #preset URLs, Vector SVG,
 *              1-click CSS data-URI copy, and 4K PNG single/tiled export.
 */

import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  Clock,
  Code2,
  Copy,
  Dices,
  Download,
  FileCode2,
  Image as ImageIcon,
  Link2,
  Palette,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  BASE_PNG_SIZE,
  CANONICAL_TILE_SIZE,
  DEFAULT_PATTERN_PARAMS,
  GENERATOR_CATALOG,
  PNG_EXPORT_SCALES,
  SYMMETRY_GROUPS,
  type PaletteTuple,
  type PatternConfig,
  type PatternGeneratorId,
  type PatternParams,
  type SavedSnapshot,
} from '../types/pattern';
import { generatePatternTileSvg } from '../engine/generators';
import { DESIGNER_PALETTES } from '../engine/palettes';
import {
  buildCssBackgroundSnippet,
  encodePresetToken,
  renderSvgToPngBlob,
  svgToCssDataUri,
} from '../engine/exportCodec';
import { TactileSlider } from './TactileSlider';
import { StudioCanvas } from './StudioCanvas';
import { PaletteExtractorModal } from './PaletteExtractorModal';
import { HistoryDrawer } from './HistoryDrawer';

interface StudioViewProps {
  config: PatternConfig;
  onChangeConfig: React.Dispatch<React.SetStateAction<PatternConfig>>;
}

const SNAPSHOT_STORAGE_KEY = 'pattern_tile_studio_snapshots_v1';
const SWATCH_ROLES = ['BG', 'PRI', 'SEC', 'ACC', 'HI'] as const;

export const StudioView: React.FC<StudioViewProps> = ({ config, onChangeConfig }) => {
  const [openSections, setOpenSections] = useState({
    generator: true,
    params: true,
    palette: true,
    export: true,
  });

  const [extractorOpen, setExtractorOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [showCssPreview, setShowCssPreview] = useState(false);
  const [copiedCss, setCopiedCss] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [pngBusy, setPngBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const [snapshots, setSnapshots] = useState<SavedSnapshot[]>(() => {
    try {
      const raw = localStorage.getItem(SNAPSHOT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SavedSnapshot[]) : [];
    } catch {
      return [];
    }
  });

  // Synthesize seamless canonical SVG tile whenever generator, parameters, or colors change
  const tileResult = useMemo(
    () => generatePatternTileSvg(config, CANONICAL_TILE_SIZE),
    [config]
  );

  const activeGeneratorMeta = useMemo(
    () => GENERATOR_CATALOG.find((g) => g.id === config.generator) ?? GENERATOR_CATALOG[0],
    [config.generator]
  );

  const cssSnippet = useMemo(
    () =>
      buildCssBackgroundSnippet(
        tileResult.svg,
        Math.round(256 * config.params.tileScale)
      ),
    [tileResult.svg, config.params.tileScale]
  );

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  };

  const updateParam = <K extends keyof PatternParams>(key: K, value: PatternParams[K]) => {
    onChangeConfig((prev) => ({
      ...prev,
      params: {
        ...prev.params,
        [key]: value,
      },
    }));
  };

  const handleSelectGenerator = (id: PatternGeneratorId) => {
    const meta = GENERATOR_CATALOG.find((g) => g.id === id);
    onChangeConfig((prev) => ({
      ...prev,
      generator: id,
      params: {
        ...prev.params,
        ...(meta?.defaultParams ?? {}),
      },
    }));
  };

  const handleRandomizeSeed = () => {
    const nextSeed = Math.floor(Math.random() * 99990) + 10;
    updateParam('seed', nextSeed);
  };

  const handleUpdateSwatch = (index: number, hex: string) => {
    onChangeConfig((prev) => {
      const next = [...prev.colors] as PaletteTuple;
      next[index] = hex;
      return {
        ...prev,
        colors: next,
        paletteId: 'custom',
      };
    });
  };

  const handleCyclePalette = () => {
    onChangeConfig((prev) => {
      const [c0, c1, c2, c3, c4] = prev.colors;
      return {
        ...prev,
        colors: [c0, c2, c3, c4, c1],
        paletteId: 'custom',
      };
    });
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([tileResult.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `pattern-tile-${config.generator}-${config.params.seed}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Downloaded seamless Vector SVG tile');
  };

  const handleCopyCss = async () => {
    try {
      await navigator.clipboard.writeText(cssSnippet);
      setCopiedCss(true);
      showToast('Copied CSS background-image SVG snippet');
      window.setTimeout(() => setCopiedCss(false), 1800);
    } catch {
      setShowCssPreview(true);
      showToast('Clipboard blocked; CSS snippet opened below');
    }
  };

  const handleDownloadPng = async () => {
    setPngBusy(true);
    try {
      const outputPx = BASE_PNG_SIZE * config.exportScale;
      const repeats = config.exportScope === 'tiled' ? 3 : 1;
      const blob = await renderSvgToPngBlob(tileResult.svg, outputPx, repeats);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const scopeTag = config.exportScope === 'tiled' ? 'wallpaper-3x3' : 'single-tile';
      link.download = `pattern-tile-${config.generator}-${scopeTag}-${outputPx}px.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast(`Exported ${outputPx}x${outputPx} PNG (${scopeTag})`);
    } catch {
      showToast('PNG export failed in this browser context');
    } finally {
      setPngBusy(false);
    }
  };

  const handleCopyShareLink = async () => {
    const token = encodePresetToken(config);
    const nextHash = `#preset=${token}`;
    window.history.replaceState(null, '', nextHash);
    const fullUrl = `${window.location.origin}${window.location.pathname}${nextHash}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedShare(true);
      showToast('Copied shareable #preset link to clipboard');
      window.setTimeout(() => setCopiedShare(false), 1800);
    } catch {
      showToast('Updated URL hash with shareable #preset link');
    }
  };

  const handleSaveSnapshot = () => {
    const uriMatch = svgToCssDataUri(tileResult.svg);
    // Extract raw data:image/svg+xml,... payload inside url("...")
    const dataUrl = uriMatch.slice(5, -2);
    const entry: SavedSnapshot = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: `${activeGeneratorMeta.shortName} #${config.params.seed}`,
      createdAt: Date.now(),
      thumbnailDataUrl: dataUrl,
      config: JSON.parse(JSON.stringify(config)) as PatternConfig,
    };
    const updated = [entry, ...snapshots].slice(0, 24);
    setSnapshots(updated);
    try {
      localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage quota errors gracefully
    }
    showToast(`Saved snapshot "${entry.name}"`);
  };

  const handleDeleteSnapshot = (id: string) => {
    const updated = snapshots.filter((s) => s.id !== id);
    setSnapshots(updated);
    try {
      localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors
    }
  };

  const handleClearSnapshots = () => {
    setSnapshots([]);
    try {
      localStorage.removeItem(SNAPSHOT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeDefaultParams = {
    ...DEFAULT_PATTERN_PARAMS,
    ...(activeGeneratorMeta.defaultParams ?? {}),
  };

  return (
    <div className="studio-backdrop min-h-screen text-[#141418]">
      {/* Floating Swiss Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#141418] text-white shadow-sm">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <rect x="3" y="3" width="8" height="8" rx="1.5" />
                <rect x="13" y="3" width="8" height="8" rx="1.5" />
                <rect x="3" y="13" width="8" height="8" rx="1.5" />
                <path d="M13 17a4 4 0 0 1 4-4m0 8a4 4 0 0 0 4-4" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <div className="flex items-baseline gap-1.5">
                <h1 className="text-base font-semibold tracking-tight text-[#141418]">
                  Pattern Tile
                </h1>
                <span className="font-editorial text-xl italic text-[#3a3a4a]">Studio</span>
              </div>
              <p className="font-mono-tech text-[10px] tracking-wider text-[#68687a]">
                TOROIDAL SEAMLESS VECTOR ENGINE
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRandomizeSeed}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f1f8] px-3.5 py-2 text-xs font-medium text-[#1b1b24] transition-colors hover:bg-[#e6e2f0]"
            >
              <Dices className="h-3.5 w-3.5" />
              <span>Randomize Seed</span>
            </button>

            <button
              type="button"
              onClick={handleSaveSnapshot}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f1f8] px-3.5 py-2 text-xs font-medium text-[#1b1b24] transition-colors hover:bg-[#e6e2f0]"
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              <span>Save Snapshot</span>
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f1f8] px-3.5 py-2 text-xs font-medium text-[#1b1b24] transition-colors hover:bg-[#e6e2f0]"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>History</span>
              <span className="rounded-full bg-white px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[#141418] ring-1 ring-black/[0.08]">
                {snapshots.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyShareLink()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#141418] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#2a2a34]"
            >
              {copiedShare ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              <span>{copiedShare ? 'Link Copied' : 'Share Preset'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Two-Column Swiss Editorial Studio Workspace */}
      <main className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_410px] lg:items-start">
        {/* Left/Center Live Seamless Preview Stage & Quick CSS Bar */}
        <section className="flex flex-col items-center gap-5 lg:sticky lg:top-20">
          <StudioCanvas
            config={config}
            tileResult={tileResult}
            onChangePreviewMode={(previewMode) =>
              onChangeConfig((prev) => ({ ...prev, previewMode }))
            }
            onToggleSeamOverlay={() =>
              onChangeConfig((prev) => ({
                ...prev,
                showSeamOverlay: !prev.showSeamOverlay,
              }))
            }
            onRandomizeSeed={handleRandomizeSeed}
          />

          {/* Quick CSS Background Data-URI Bar */}
          <div className="w-full max-w-[620px] rounded-[22px] bg-white/95 p-4 shadow-[0_18px_45px_-24px_rgba(20,20,34,0.22)] ring-1 ring-black/[0.06]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Code2 className="h-4 w-4 text-[#141418]" />
                <span className="text-xs font-semibold text-[#141418]">
                  Instant CSS Background Data-URI
                </span>
                <span className="rounded-full bg-[#eceaf2] px-2 py-0.5 font-mono-tech text-[10px] text-[#555568]">
                  {(cssSnippet.length / 1024).toFixed(1)} KB
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowCssPreview((v) => !v)}
                  className="rounded-full bg-[#f3f1f8] px-3 py-1.5 text-[11px] font-medium text-[#343442] transition-colors hover:bg-[#e6e2f0]"
                >
                  {showCssPreview ? 'Hide Code' : 'Inspect CSS'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyCss()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#141418] px-3.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#2a2a34]"
                >
                  {copiedCss ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedCss ? 'Copied CSS' : 'Copy CSS'}</span>
                </button>
              </div>
            </div>

            {showCssPreview && (
              <pre className="mt-3 max-h-36 overflow-auto rounded-xl bg-[#141418] p-3 font-mono-tech text-[11px] leading-relaxed text-[#e6e4f0] thin-scrollbar">
                {cssSnippet}
              </pre>
            )}
          </div>
        </section>

        {/* Right Floating Parametric Inspector Panel */}
        <aside className="space-y-4">
          {/* 01 GENERATOR */}
          <div className="overflow-hidden rounded-[24px] bg-white/95 shadow-[0_18px_50px_-24px_rgba(20,20,30,0.22)] ring-1 ring-black/[0.06]">
            <button
              type="button"
              onClick={() => toggleSection('generator')}
              className="flex w-full items-center justify-between px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tech text-[11px] font-semibold text-[#7b7b90]">01</span>
                <span className="text-xs font-semibold tracking-wider text-[#141418]">
                  PATTERN GENERATOR
                </span>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-[#6d6d82] transition-transform ${
                  openSections.generator ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openSections.generator && (
              <div className="space-y-3 border-t border-black/[0.05] px-5 pb-5 pt-4">
                <div className="grid grid-cols-2 gap-2">
                  {GENERATOR_CATALOG.map((gen) => {
                    const active = config.generator === gen.id;
                    return (
                      <button
                        key={gen.id}
                        type="button"
                        onClick={() => handleSelectGenerator(gen.id)}
                        className={`rounded-xl p-3 text-left transition-all ring-1 ${
                          active
                            ? 'bg-[#141418] text-white ring-[#141418] shadow-sm'
                            : 'bg-[#f7f6fb] text-[#1a1a24] ring-black/[0.06] hover:bg-[#efecf6]'
                        }`}
                      >
                        <div className="text-xs font-semibold leading-tight">{gen.name}</div>
                        <div
                          className={`mt-1 font-mono-tech text-[9px] tracking-wider ${
                            active ? 'text-white/70' : 'text-[#6c6c80]'
                          }`}
                        >
                          {gen.mathBadge}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <p className="rounded-xl bg-[#f7f6fb] px-3 py-2 text-[11px] leading-relaxed text-[#525264]">
                  {activeGeneratorMeta.tagline}
                </p>

                {/* Context-Specific Symmetry / Geometry Controls */}
                {config.generator === 'kaleidoscope' && (
                  <div className="space-y-2 rounded-xl bg-[#f5f3fa] p-3 ring-1 ring-black/[0.05]">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tech text-[10px] font-semibold tracking-wider text-[#4a4a5e]">
                        WALLPAPER SYMMETRY GROUP
                      </span>
                      <span className="font-mono-tech text-[10px] text-[#75758a]">
                        {
                          SYMMETRY_GROUPS.find((g) => g.id === config.params.symmetryGroup)
                            ?.description
                        }
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {SYMMETRY_GROUPS.map((group) => {
                        const active = config.params.symmetryGroup === group.id;
                        return (
                          <button
                            key={group.id}
                            type="button"
                            onClick={() => updateParam('symmetryGroup', group.id)}
                            className={`rounded-lg py-1.5 font-mono-tech text-xs font-semibold transition-all ${
                              active
                                ? 'bg-[#141418] text-white shadow-xs'
                                : 'bg-white text-[#353545] ring-1 ring-black/[0.07] hover:bg-[#ece9f5]'
                            }`}
                          >
                            {group.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {config.generator === 'truchet' && (
                  <label className="flex cursor-pointer items-center justify-between rounded-xl bg-[#f5f3fa] px-3.5 py-2.5 text-xs font-medium text-[#1b1b24] ring-1 ring-black/[0.05]">
                    <span>Over/Under Weave Bridges</span>
                    <input
                      type="checkbox"
                      checked={config.params.truchetBridges}
                      onChange={(e) => updateParam('truchetBridges', e.target.checked)}
                      className="h-4 w-4 accent-[#141418]"
                    />
                  </label>
                )}

                {config.generator === 'voronoi' && (
                  <label className="flex cursor-pointer items-center justify-between rounded-xl bg-[#f5f3fa] px-3.5 py-2.5 text-xs font-medium text-[#1b1b24] ring-1 ring-black/[0.05]">
                    <span>Stained-Glass Centroid Dots</span>
                    <input
                      type="checkbox"
                      checked={config.params.voronoiCentroids}
                      onChange={(e) => updateParam('voronoiCentroids', e.target.checked)}
                      className="h-4 w-4 accent-[#141418]"
                    />
                  </label>
                )}
              </div>
            )}
          </div>

          {/* 02 PARAMETERS */}
          <div className="overflow-hidden rounded-[24px] bg-white/95 shadow-[0_18px_50px_-24px_rgba(20,20,30,0.22)] ring-1 ring-black/[0.06]">
            <button
              type="button"
              onClick={() => toggleSection('params')}
              className="flex w-full items-center justify-between px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tech text-[11px] font-semibold text-[#7b7b90]">02</span>
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#141418]" />
                <span className="text-xs font-semibold tracking-wider text-[#141418]">
                  PARAMETRIC CONTROLS
                </span>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-[#6d6d82] transition-transform ${
                  openSections.params ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openSections.params && (
              <div className="space-y-2.5 border-t border-black/[0.05] px-5 pb-5 pt-4">
                <TactileSlider
                  label="Density / Grid"
                  value={config.params.density}
                  defaultValue={activeDefaultParams.density}
                  min={2}
                  max={16}
                  step={1}
                  formatValue={(v) => `${Math.round(v)}x`}
                  onChange={(v) => updateParam('density', Math.round(v))}
                />

                <TactileSlider
                  label="Stroke Width"
                  value={config.params.strokeWidth}
                  defaultValue={activeDefaultParams.strokeWidth}
                  min={0.5}
                  max={12}
                  step={0.1}
                  formatValue={(v) => `${v.toFixed(1)} px`}
                  onChange={(v) => updateParam('strokeWidth', v)}
                />

                <TactileSlider
                  label="Complexity / Detail"
                  value={config.params.complexity}
                  defaultValue={activeDefaultParams.complexity}
                  min={1}
                  max={10}
                  step={1}
                  formatValue={(v) => `Lv ${Math.round(v)}`}
                  onChange={(v) => updateParam('complexity', Math.round(v))}
                />

                <TactileSlider
                  label="Rotation"
                  value={config.params.rotation}
                  defaultValue={activeDefaultParams.rotation}
                  min={0}
                  max={360}
                  step={1}
                  formatValue={(v) => `${Math.round(v)} deg`}
                  onChange={(v) => updateParam('rotation', Math.round(v))}
                />

                <TactileSlider
                  label="Jitter / Chaos"
                  value={config.params.jitter}
                  defaultValue={activeDefaultParams.jitter}
                  min={0}
                  max={1}
                  step={0.01}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => updateParam('jitter', v)}
                />

                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <TactileSlider
                      label="Seed"
                      value={config.params.seed}
                      defaultValue={DEFAULT_PATTERN_PARAMS.seed}
                      min={1}
                      max={99999}
                      step={1}
                      formatValue={(v) => `#${Math.round(v)}`}
                      onChange={(v) => updateParam('seed', Math.round(v))}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleRandomizeSeed}
                    title="Randomize Seed"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#eceaf2] text-[#141418] transition-colors hover:bg-[#ddd8ea]"
                  >
                    <Dices className="h-4 w-4" />
                  </button>
                </div>

                <TactileSlider
                  label="Tile Scale"
                  value={config.params.tileScale}
                  defaultValue={DEFAULT_PATTERN_PARAMS.tileScale}
                  min={0.5}
                  max={2}
                  step={0.05}
                  formatValue={(v) => `${Math.round(v * 100)}%`}
                  onChange={(v) => updateParam('tileScale', v)}
                />
              </div>
            )}
          </div>

          {/* 03 PALETTE & PHOTO K-MEANS */}
          <div className="overflow-hidden rounded-[24px] bg-white/95 shadow-[0_18px_50px_-24px_rgba(20,20,30,0.22)] ring-1 ring-black/[0.06]">
            <button
              type="button"
              onClick={() => toggleSection('palette')}
              className="flex w-full items-center justify-between px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tech text-[11px] font-semibold text-[#7b7b90]">03</span>
                <Palette className="h-3.5 w-3.5 text-[#141418]" />
                <span className="text-xs font-semibold tracking-wider text-[#141418]">
                  COLOR & PHOTO PALETTE
                </span>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-[#6d6d82] transition-transform ${
                  openSections.palette ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openSections.palette && (
              <div className="space-y-4 border-t border-black/[0.05] px-5 pb-5 pt-4">
                {/* Photo Palette Extractor Trigger */}
                <button
                  type="button"
                  onClick={() => setExtractorOpen(true)}
                  className="flex w-full items-center justify-between rounded-2xl bg-[#141418] px-4 py-3 text-left text-white shadow-sm transition-all hover:bg-[#262630]"
                >
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="h-4 w-4 text-emerald-400" />
                    <div>
                      <div className="text-xs font-semibold">Extract Palette from Photo</div>
                      <div className="font-mono-tech text-[10px] text-white/65">
                        CLIENT-SIDE K-MEANS++ QUANTIZATION
                      </div>
                    </div>
                  </div>
                  <span className="rounded-full bg-white/15 px-2.5 py-1 font-mono-tech text-[10px] font-semibold">
                    OPEN
                  </span>
                </button>

                {/* Individual 5-Swatch Editors */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono-tech text-[10px] font-semibold tracking-wider text-[#5d5d72]">
                      ACTIVE 5-COLOR SWATCHES
                    </span>
                    <button
                      type="button"
                      onClick={handleCyclePalette}
                      className="inline-flex items-center gap-1 rounded-full bg-[#f3f1f8] px-2.5 py-1 text-[10px] font-medium text-[#30303e] hover:bg-[#e7e3f1]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Cycle Accents
                    </button>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {config.colors.map((hex, idx) => (
                      <label
                        key={idx}
                        className="group flex cursor-pointer flex-col items-center rounded-xl bg-[#f7f6fb] p-1.5 ring-1 ring-black/[0.07] transition-colors hover:bg-[#efecf6]"
                      >
                        <div
                          className="relative h-8 w-full overflow-hidden rounded-lg ring-1 ring-black/10"
                          style={{ backgroundColor: hex }}
                        >
                          <input
                            type="color"
                            value={hex}
                            onChange={(e) => handleUpdateSwatch(idx, e.target.value)}
                            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                            aria-label={`Edit ${SWATCH_ROLES[idx]} color`}
                          />
                        </div>
                        <span className="mt-1 font-mono-tech text-[9px] font-semibold text-[#6a6a7d]">
                          {SWATCH_ROLES[idx]}
                        </span>
                        <span className="font-mono-tech text-[9px] uppercase text-[#20202a]">
                          {hex.slice(1)}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* 10 Curated Designer Palettes */}
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono-tech text-[10px] font-semibold tracking-wider text-[#5d5d72]">
                      10 CURATED DESIGNER PALETTES
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {DESIGNER_PALETTES.map((pal) => {
                      const active = config.paletteId === pal.id;
                      return (
                        <button
                          key={pal.id}
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({
                              ...prev,
                              colors: [...pal.colors] as PaletteTuple,
                              paletteId: pal.id,
                            }))
                          }
                          className={`rounded-xl p-2.5 text-left transition-all ring-1 ${
                            active
                              ? 'bg-[#141418] text-white ring-[#141418]'
                              : 'bg-[#f7f6fb] text-[#191922] ring-black/[0.06] hover:bg-[#efecf6]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-[11px] font-semibold">{pal.name}</span>
                          </div>
                          <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full ring-1 ring-black/10">
                            {pal.colors.map((c, idx) => (
                              <span
                                key={idx}
                                className="flex-1"
                                style={{ backgroundColor: c }}
                              />
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 04 EXPORT SUITE */}
          <div className="overflow-hidden rounded-[24px] bg-white/95 shadow-[0_18px_50px_-24px_rgba(20,20,30,0.22)] ring-1 ring-black/[0.06]">
            <button
              type="button"
              onClick={() => toggleSection('export')}
              className="flex w-full items-center justify-between px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tech text-[11px] font-semibold text-[#7b7b90]">04</span>
                <Download className="h-3.5 w-3.5 text-[#141418]" />
                <span className="text-xs font-semibold tracking-wider text-[#141418]">
                  EXPORT SUITE
                </span>
              </div>
              <ChevronDown
                className={`h-4 w-4 text-[#6d6d82] transition-transform ${
                  openSections.export ? 'rotate-180' : ''
                }`}
              />
            </button>

            {openSections.export && (
              <div className="space-y-3.5 border-t border-black/[0.05] px-5 pb-5 pt-4">
                {/* Primary Vector SVG & CSS Copy Actions */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#141418] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#2a2a34]"
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    <span>Vector SVG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyCss()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#eceaf2] px-4 py-2.5 text-xs font-semibold text-[#141418] transition-colors hover:bg-[#dfdbe9]"
                  >
                    {copiedCss ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedCss ? 'Copied CSS' : 'Copy CSS URI'}</span>
                  </button>
                </div>

                {/* High-Res PNG Export Configurator */}
                <div className="space-y-2.5 rounded-2xl bg-[#f7f6fb] p-3.5 ring-1 ring-black/[0.06]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tech text-[10px] font-semibold tracking-wider text-[#4b4b5e]">
                      HIGH-RES RASTER PNG
                    </span>
                    <span className="font-mono-tech text-[10px] text-[#6d6d80]">
                      {BASE_PNG_SIZE * config.exportScale} x {BASE_PNG_SIZE * config.exportScale} PX
                    </span>
                  </div>

                  {/* Scope Selector: Single Tile vs Tiled Wallpaper */}
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#eceaf2] p-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({ ...prev, exportScope: 'single' }))
                      }
                      className={`rounded-lg py-1.5 text-[11px] font-semibold transition-all ${
                        config.exportScope === 'single'
                          ? 'bg-white text-[#141418] shadow-xs'
                          : 'text-[#555568] hover:text-[#141418]'
                      }`}
                    >
                      Single Tile (1x1)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeConfig((prev) => ({ ...prev, exportScope: 'tiled' }))
                      }
                      className={`rounded-lg py-1.5 text-[11px] font-semibold transition-all ${
                        config.exportScope === 'tiled'
                          ? 'bg-white text-[#141418] shadow-xs'
                          : 'text-[#555568] hover:text-[#141418]'
                      }`}
                    >
                      Tiled Wallpaper (3x3)
                    </button>
                  </div>

                  {/* Scale Selector: 1x / 2x / 4x (4K) */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {PNG_EXPORT_SCALES.map((item) => {
                      const active = config.exportScale === item.scale;
                      return (
                        <button
                          key={item.scale}
                          type="button"
                          onClick={() =>
                            onChangeConfig((prev) => ({ ...prev, exportScale: item.scale }))
                          }
                          className={`rounded-lg py-1.5 font-mono-tech text-[11px] font-semibold transition-all ${
                            active
                              ? 'bg-[#141418] text-white'
                              : 'bg-white text-[#3b3b4a] ring-1 ring-black/[0.07] hover:bg-[#eceaf2]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={pngBusy}
                    onClick={() => void handleDownloadPng()}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#141418] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#2a2a34] disabled:opacity-50"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span>
                      {pngBusy
                        ? 'Rendering High-Res PNG...'
                        : `Download ${config.exportScale === 4 ? '4K' : `${BASE_PNG_SIZE * config.exportScale}px`} PNG`}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      </main>

      {/* Modals & Drawers */}
      <PaletteExtractorModal
        open={extractorOpen}
        onClose={() => setExtractorOpen(false)}
        onApplyPalette={(palette, label) => {
          onChangeConfig((prev) => ({
            ...prev,
            colors: palette,
            paletteId: `photo:${label}`,
          }));
          showToast(`Applied K-Means palette from "${label}"`);
        }}
      />

      <HistoryDrawer
        open={historyOpen}
        snapshots={snapshots}
        onClose={() => setHistoryOpen(false)}
        onRestore={(snap) => {
          onChangeConfig(snap.config);
          showToast(`Restored snapshot "${snap.name}"`);
        }}
        onDelete={handleDeleteSnapshot}
        onClearAll={handleClearSnapshots}
      />

      {/* Live Toast Feedback Pill */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#141418] px-4 py-2 text-xs font-medium text-white shadow-xl ring-1 ring-white/15">
          {toast}
        </div>
      )}
    </div>
  );
};
