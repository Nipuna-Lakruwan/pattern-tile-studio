/*
 * File: src/components/PaletteExtractorModal.tsx
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Client-side Photo Palette Extractor modal powered by K-Means++ color
 *              quantization. Accepts any uploaded photo or 1-click selection from 6 starter
 *              artworks and applies the extracted 5-color palette directly into the studio.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ImagePlus, RefreshCw, Sparkles, Upload, X } from 'lucide-react';
import type { ExtractedSwatch, PaletteTuple } from '../types/pattern';
import { getStarterArtworkDataUrl, STARTER_ARTWORKS } from '../engine/palettes';
import { extractPaletteFromImageUrl } from '../engine/kmeans';

interface PaletteExtractorModalProps {
  open: boolean;
  onClose: () => void;
  onApplyPalette: (palette: PaletteTuple, sourceLabel: string) => void;
}

const ROLE_LABELS = ['BG', 'PRI', 'SEC', 'ACC', 'HI'] as const;

export const PaletteExtractorModal: React.FC<PaletteExtractorModalProps> = ({
  open,
  onClose,
  onApplyPalette,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedUrl, setSelectedUrl] = useState<string>('');
  const [selectedLabel, setSelectedLabel] = useState<string>('Sahara Ochre');
  const [swatches, setSwatches] = useState<ExtractedSwatch[]>([]);
  const [studioPalette, setStudioPalette] = useState<PaletteTuple | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const starterThumbs = useMemo(
    () =>
      STARTER_ARTWORKS.map((art) => ({
        art,
        url: getStarterArtworkDataUrl(art.id, 220),
      })),
    []
  );

  const runExtraction = async (url: string, label: string) => {
    setSelectedUrl(url);
    setSelectedLabel(label);
    setBusy(true);
    setError(null);
    try {
      const result = await extractPaletteFromImageUrl(url, 5);
      setSwatches(result.swatches);
      setStudioPalette(result.palette);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not extract palette');
    } finally {
      setBusy(false);
    }
  };

  // Auto-run K-Means on first starter artwork when modal opens for instant interactivity
  useEffect(() => {
    if (open && !selectedUrl && starterThumbs.length > 0) {
      void runExtraction(starterThumbs[0].url, starterThumbs[0].art.name);
    }
  }, [open, selectedUrl, starterThumbs]);

  if (!open) return null;

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please upload a PNG, JPG, WebP, or SVG image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void runExtraction(reader.result, file.name.replace(/\.[^.]+$/, ''));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRotateOrder = () => {
    if (!studioPalette) return;
    const rotated: PaletteTuple = [
      studioPalette[1],
      studioPalette[2],
      studioPalette[3],
      studioPalette[4],
      studioPalette[0],
    ];
    setStudioPalette(rotated);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141418]/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Photo Palette Extractor"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-[26px] bg-white shadow-[0_32px_90px_-24px_rgba(14,14,24,0.45)] ring-1 ring-black/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#141418]" />
              <h2 className="text-base font-semibold tracking-tight text-[#141418]">
                Photo Palette Extractor
              </h2>
              <span className="rounded-full bg-[#eceaf2] px-2 py-0.5 font-mono-tech text-[10px] font-medium text-[#4a4a5c]">
                K-MEANS++ 5-CLUSTER
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#606072]">
              Upload any photo or choose a starter artwork to quantize a 5-color studio palette locally.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f3f1f7] text-[#454555] transition-colors hover:bg-[#e7e3ef] hover:text-[#141418]"
            aria-label="Close palette extractor"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="max-h-[75vh] space-y-5 overflow-y-auto p-6 thin-scrollbar">
          {/* Upload Dropzone + Active Image Preview */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFile(file);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex min-h-[168px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition-all ${
                dragActive
                  ? 'border-[#141418] bg-[#eceaf4]'
                  : 'border-black/15 bg-[#f7f6fb] hover:border-black/30 hover:bg-[#f0edf7]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                  e.target.value = '';
                }}
              />
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-black/5">
                <Upload className="h-4 w-4 text-[#141418]" />
              </div>
              <p className="mt-3 text-xs font-semibold text-[#141418]">
                Drop any photo or click to upload
              </p>
              <p className="mt-1 text-[11px] text-[#666678]">
                100% browser-local pixel quantization
              </p>
            </div>

            {/* Active Analyzed Image Preview */}
            <div className="relative overflow-hidden rounded-2xl bg-[#f3f1f7] ring-1 ring-black/[0.08]">
              {selectedUrl ? (
                <img
                  src={selectedUrl}
                  alt={selectedLabel}
                  className="h-[168px] w-full object-cover"
                />
              ) : (
                <div className="flex h-[168px] items-center justify-center text-xs text-[#6e6e80]">
                  <ImagePlus className="mr-2 h-4 w-4" />
                  Select an image
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/75 via-black/40 to-transparent px-3.5 py-2.5 text-white">
                <span className="truncate text-xs font-medium">{selectedLabel}</span>
                <span className="font-mono-tech text-[10px] opacity-90">
                  {busy ? 'QUANTIZING...' : '96x96 SAMPLE'}
                </span>
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
              {error}
            </div>
          )}

          {/* Extracted 5-Color K-Means Palette Result */}
          {studioPalette && (
            <div className="rounded-2xl bg-[#f7f6fb] p-4 ring-1 ring-black/[0.06]">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono-tech text-[11px] font-semibold tracking-wider text-[#3b3b4a]">
                  EXTRACTED STUDIO PALETTE
                </span>
                <button
                  type="button"
                  onClick={handleRotateOrder}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-[#2c2c38] shadow-xs ring-1 ring-black/[0.08] transition-colors hover:bg-[#eceaf2]"
                >
                  <RefreshCw className="h-3 w-3" />
                  Swap Background Role
                </button>
              </div>

              <div className="grid grid-cols-5 gap-2.5">
                {studioPalette.map((hex, idx) => {
                  const matched = swatches.find(
                    (s) => s.hex.toLowerCase() === hex.toLowerCase()
                  );
                  const pct = matched ? Math.round(matched.share * 100) : 20;
                  return (
                    <div
                      key={`${hex}-${idx}`}
                      className="overflow-hidden rounded-xl bg-white shadow-xs ring-1 ring-black/[0.08]"
                    >
                      <div className="h-14 w-full" style={{ backgroundColor: hex }} />
                      <div className="px-2 py-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tech text-[9px] font-semibold text-[#757589]">
                            {ROLE_LABELS[idx]}
                          </span>
                          <span className="font-mono-tech text-[9px] text-[#757589]">{pct}%</span>
                        </div>
                        <div className="mt-0.5 font-mono-tech text-[11px] font-semibold uppercase text-[#141418]">
                          {hex}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6 Starter Artworks Grid */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-mono-tech text-[11px] font-semibold tracking-wider text-[#4b4b5c]">
                OR PICK FROM 6 STARTER ARTWORKS
              </span>
              <span className="text-[11px] text-[#727286]">Instant K-Means sampling</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
              {starterThumbs.map(({ art, url }) => {
                const isSelected = selectedLabel === art.name;
                return (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => void runExtraction(url, art.name)}
                    className={`group overflow-hidden rounded-xl text-left transition-all ring-1 ${
                      isSelected
                        ? 'ring-2 ring-[#141418] shadow-sm'
                        : 'ring-black/[0.08] hover:ring-black/25'
                    }`}
                  >
                    <div className="relative aspect-square w-full overflow-hidden bg-[#eceaf2]">
                      <img
                        src={url}
                        alt={art.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="bg-white px-2 py-1.5">
                      <div className="truncate text-[11px] font-semibold text-[#181820]">
                        {art.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-black/[0.06] bg-[#faf9fc] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2 text-xs font-medium text-[#4a4a5c] transition-colors hover:bg-black/5"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!studioPalette || busy}
            onClick={() => {
              if (!studioPalette) return;
              onApplyPalette(studioPalette, selectedLabel);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#141418] px-5 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#272730] disabled:opacity-40"
          >
            <Check className="h-3.5 w-3.5" />
            Apply 5-Color Palette
          </button>
        </div>
      </div>
    </div>
  );
};
