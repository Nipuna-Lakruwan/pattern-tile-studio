/*
 * File: src/types/pattern.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Core TypeScript domain types, generator metadata, default parameter presets,
 *              and export/history schemas for Pattern Tile Studio.
 */

export type PatternGeneratorId =
  | 'truchet'
  | 'voronoi'
  | 'guilloche'
  | 'flowfield'
  | 'isometric'
  | 'kaleidoscope';

export type SymmetryGroup = 'p4m' | 'p6m' | 'p4' | 'pmm' | 'cmm';

export type PreviewRepeatMode = 1 | 2 | 3;

export type PngExportScale = 1 | 2 | 4;

export type PngExportScope = 'single' | 'tiled';

export type PaletteTuple = [string, string, string, string, string];

export interface PatternParams {
  /** Grid / cell frequency across one periodic tile (integer or continuous depending on generator). */
  density: number;
  /** Vector stroke weight in SVG tile units (based on 512x512 canonical tile space). */
  strokeWidth: number;
  /** Detail level: harmonic layers, subdivisions, or concentric threads (1 to 10). */
  complexity: number;
  /** Internal motif / light-angle / flow rotation in degrees (0 to 360). */
  rotation: number;
  /** Stochastic variation or organic distortion factor (0 to 1). */
  jitter: number;
  /** Deterministic PRNG seed (1 to 99999). */
  seed: number;
  /** Live tiling display scale multiplier (0.5 to 2.0) and CSS background-size scale. */
  tileScale: number;
  /** Wallpaper symmetry group for the Kaleidoscope generator. */
  symmetryGroup: SymmetryGroup;
  /** Toggle over/under weave casing bridges in Truchet Curves. */
  truchetBridges: boolean;
  /** Toggle centroid dots in Toroidal Voronoi cells. */
  voronoiCentroids: boolean;
}

export interface PatternConfig {
  generator: PatternGeneratorId;
  params: PatternParams;
  /** 5-color studio palette: [background, primary, secondary, accent, highlight]. */
  colors: PaletteTuple;
  paletteId: string;
  previewMode: PreviewRepeatMode;
  showSeamOverlay: boolean;
  exportScale: PngExportScale;
  exportScope: PngExportScope;
}

export interface DesignerPalette {
  id: string;
  name: string;
  category: string;
  colors: PaletteTuple;
}

export interface StarterArtwork {
  id: string;
  name: string;
  subtitle: string;
  accentHex: string;
}

export interface GeneratorMetadata {
  id: PatternGeneratorId;
  name: string;
  shortName: string;
  tagline: string;
  mathBadge: string;
  defaultParams: Partial<PatternParams>;
}

export interface GeneratedTileResult {
  svg: string;
  tileSize: number;
  elementCount: number;
  mathTag: string;
}

export interface ExtractedSwatch {
  hex: string;
  rgb: [number, number, number];
  share: number;
}

export interface SavedSnapshot {
  id: string;
  name: string;
  createdAt: number;
  thumbnailDataUrl: string;
  config: PatternConfig;
}

export const CANONICAL_TILE_SIZE = 512;

export const BASE_PNG_SIZE = 1024;

export const PNG_EXPORT_SCALES: ReadonlyArray<{
  scale: PngExportScale;
  label: string;
  pixels: number;
}> = [
  { scale: 1, label: '1x', pixels: 1024 },
  { scale: 2, label: '2x', pixels: 2048 },
  { scale: 4, label: '4x (4K)', pixels: 4096 },
];

export const SYMMETRY_GROUPS: ReadonlyArray<{
  id: SymmetryGroup;
  label: string;
  description: string;
}> = [
  { id: 'p4m', label: 'p4m', description: '4-fold dihedral mirror lattice' },
  { id: 'p6m', label: 'p6m', description: '6-fold hexagonal mirror rosette' },
  { id: 'p4', label: 'p4', description: '4-fold chiral rotational pinwheel' },
  { id: 'pmm', label: 'pmm', description: 'Orthogonal double-axis mirror' },
  { id: 'cmm', label: 'cmm', description: 'Centered rhombic glide mirror' },
];

export const GENERATOR_CATALOG: ReadonlyArray<GeneratorMetadata> = [
  {
    id: 'truchet',
    name: 'Truchet Curves',
    shortName: 'Truchet',
    tagline: 'Multi-scale quarter-circle and diagonal weaving with over/under bridges',
    mathBadge: 'MULTI-SCALE WEAVE',
    defaultParams: {
      density: 6,
      strokeWidth: 4.5,
      complexity: 5,
      rotation: 0,
      jitter: 0.35,
      truchetBridges: true,
    },
  },
  {
    id: 'voronoi',
    name: 'Toroidal Voronoi',
    shortName: 'Voronoi',
    tagline: 'Periodic 3x3 wrapped stained-glass cells with chamfered borders and centroids',
    mathBadge: '3x3 TORUS CLIP',
    defaultParams: {
      density: 5,
      strokeWidth: 3.5,
      complexity: 5,
      rotation: 0,
      jitter: 0.72,
      voronoiCentroids: true,
    },
  },
  {
    id: 'guilloche',
    name: 'Guilloche Rosette',
    shortName: 'Guilloche',
    tagline: 'Banknote-inspired hypotrochoid and epitrochoid security engravings',
    mathBadge: 'TROCHOID HARMONICS',
    defaultParams: {
      density: 2,
      strokeWidth: 1.4,
      complexity: 6,
      rotation: 15,
      jitter: 0.3,
    },
  },
  {
    id: 'flowfield',
    name: 'Flow Field Silk',
    shortName: 'Flow Silk',
    tagline: 'Periodic toroidal noise streamlines wrapping smoothly across tile edges',
    mathBadge: 'TOROIDAL RK2 FLOW',
    defaultParams: {
      density: 7,
      strokeWidth: 2.6,
      complexity: 5,
      rotation: 24,
      jitter: 0.48,
    },
  },
  {
    id: 'isometric',
    name: 'Isometric Cubes',
    shortName: 'Isometric',
    tagline: 'Architectural Escher tumbling blocks with dynamic 3-face shading',
    mathBadge: 'RHOMBIC TESSELLATION',
    defaultParams: {
      density: 4,
      strokeWidth: 1.8,
      complexity: 5,
      rotation: 0,
      jitter: 0.25,
    },
  },
  {
    id: 'kaleidoscope',
    name: 'Wallpaper Kaleidoscope',
    shortName: 'Kaleidoscope',
    tagline: 'Crystallographic tile motifs across p4m, p6m, p4, pmm, and cmm groups',
    mathBadge: 'WALLPAPER GROUP',
    defaultParams: {
      density: 2,
      strokeWidth: 2.4,
      complexity: 6,
      rotation: 0,
      jitter: 0.35,
      symmetryGroup: 'p4m',
    },
  },
];

export const DEFAULT_PATTERN_PARAMS: PatternParams = {
  density: 6,
  strokeWidth: 4.5,
  complexity: 5,
  rotation: 0,
  jitter: 0.35,
  seed: 4208,
  tileScale: 1,
  symmetryGroup: 'p4m',
  truchetBridges: true,
  voronoiCentroids: true,
};

export const DEFAULT_PATTERN_CONFIG: PatternConfig = {
  generator: 'truchet',
  params: { ...DEFAULT_PATTERN_PARAMS },
  colors: ['#f4efe6', '#162447', '#d1493f', '#e7a936', '#2a6f97'],
  paletteId: 'bauhaus-primary',
  previewMode: 2,
  showSeamOverlay: false,
  exportScale: 2,
  exportScope: 'single',
};
