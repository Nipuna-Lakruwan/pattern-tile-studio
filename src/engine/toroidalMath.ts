/*
 * File: src/engine/toroidalMath.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Toroidal periodic distance metrics, 3x3 lattice neighbor wrapping, exact
 *              Sutherland-Hodgman half-plane Voronoi polygon clipping, and polygon chamfer/inset
 *              SVG path builders for mathematically seamless stained-glass Voronoi tiles.
 */

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Wraps a scalar coordinate cleanly into [0, period).
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function wrapCoord(value: number, period: number): number {
  const mod = value % period;
  return mod < 0 ? mod + period : mod;
}

/**
 * Returns the shortest signed displacement from a to b on a 1D circle of circumference period.
 * Result lies in [-period / 2, period / 2].
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function toroidalDelta(a: number, b: number, period: number): number {
  let d = (b - a) % period;
  const half = period / 2;
  if (d > half) d -= period;
  if (d < -half) d += period;
  return d;
}

/**
 * Computes squared shortest Euclidean distance between two points on a flat 2D torus [0, period)^2.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function toroidalDistanceSq(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  period: number
): number {
  const dx = toroidalDelta(x1, x2, period);
  const dy = toroidalDelta(y1, y2, period);
  return dx * dx + dy * dy;
}

/**
 * Computes shortest Euclidean distance between two points on a flat 2D torus [0, period)^2.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function toroidalDistance(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  period: number
): number {
  return Math.sqrt(toroidalDistanceSq(x1, y1, x2, y2, period));
}

/**
 * Clips a convex polygon against the half-plane (P - origin) . normal <= 0.
 * Used to construct exact Voronoi cells from perpendicular bisectors.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function clipPolygonHalfPlane(
  polygon: readonly Point2D[],
  ox: number,
  oy: number,
  nx: number,
  ny: number
): Point2D[] {
  if (polygon.length === 0) return [];
  const output: Point2D[] = [];
  const count = polygon.length;

  for (let i = 0; i < count; i++) {
    const curr = polygon[i];
    const next = polygon[(i + 1) % count];
    const dCurr = (curr.x - ox) * nx + (curr.y - oy) * ny;
    const dNext = (next.x - ox) * nx + (next.y - oy) * ny;

    const currInside = dCurr <= 1e-9;
    const nextInside = dNext <= 1e-9;

    if (currInside) {
      output.push(curr);
    }

    if (currInside !== nextInside) {
      const denom = dCurr - dNext;
      if (Math.abs(denom) > 1e-12) {
        const t = dCurr / denom;
        output.push({
          x: curr.x + t * (next.x - curr.x),
          y: curr.y + t * (next.y - curr.y),
        });
      }
    }
  }

  return output;
}

/**
 * Computes the exact periodic Voronoi cell polygon for sites[siteIndex] on a 2D torus
 * by clipping against all neighbor sites across the 3x3 periodic lattice.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function computePeriodicVoronoiCell(
  siteIndex: number,
  sites: readonly Point2D[],
  tileSize: number
): Point2D[] {
  const origin = sites[siteIndex];
  const pad = tileSize * 0.75;
  let poly: Point2D[] = [
    { x: origin.x - pad, y: origin.y - pad },
    { x: origin.x + pad, y: origin.y - pad },
    { x: origin.x + pad, y: origin.y + pad },
    { x: origin.x - pad, y: origin.y + pad },
  ];

  // Collect all 3x3 wrapped neighbor images and sort nearest-first for fast pruning
  const neighbors: Array<{ x: number; y: number; distSq: number }> = [];
  for (let j = 0; j < sites.length; j++) {
    const s = sites[j];
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        if (j === siteIndex && ox === 0 && oy === 0) continue;
        const nx = s.x + ox * tileSize;
        const ny = s.y + oy * tileSize;
        const dx = nx - origin.x;
        const dy = ny - origin.y;
        const distSq = dx * dx + dy * dy;
        if (distSq > 1e-6) {
          neighbors.push({ x: nx, y: ny, distSq });
        }
      }
    }
  }

  neighbors.sort((a, b) => a.distSq - b.distSq);

  for (const nb of neighbors) {
    const midX = (origin.x + nb.x) * 0.5;
    const midY = (origin.y + nb.y) * 0.5;
    const dirX = nb.x - origin.x;
    const dirY = nb.y - origin.y;
    poly = clipPolygonHalfPlane(poly, midX, midY, dirX, dirY);
    if (poly.length < 3) break;
  }

  return poly;
}

/**
 * Computes signed area and centroid of a simple 2D polygon.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function polygonMetrics(points: readonly Point2D[]): {
  area: number;
  centroid: Point2D;
} {
  if (points.length < 3) {
    return { area: 0, centroid: { x: 0, y: 0 } };
  }
  let doubleArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < points.length; i++) {
    const p0 = points[i];
    const p1 = points[(i + 1) % points.length];
    const cross = p0.x * p1.y - p1.x * p0.y;
    doubleArea += cross;
    cx += (p0.x + p1.x) * cross;
    cy += (p0.y + p1.y) * cross;
  }
  const area = doubleArea * 0.5;
  if (Math.abs(area) < 1e-6) {
    return { area: 0, centroid: points[0] };
  }
  return {
    area: Math.abs(area),
    centroid: { x: cx / (6 * area), y: cy / (6 * area) },
  };
}

/**
 * Scales a convex polygon toward its centroid and creates a smoothly chamfered SVG path
 * using quadratic corner curves or beveled cuts for stained-glass aesthetics.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function buildChamferedPolygonPath(
  points: readonly Point2D[],
  insetFactor: number,
  chamferRatio: number,
  offsetX = 0,
  offsetY = 0
): string {
  if (points.length < 3) return '';
  const { centroid } = polygonMetrics(points);
  const scale = Math.max(0.25, Math.min(1, 1 - insetFactor));

  const scaled = points.map((p) => ({
    x: centroid.x + (p.x - centroid.x) * scale + offsetX,
    y: centroid.y + (p.y - centroid.y) * scale + offsetY,
  }));

  const cr = Math.max(0, Math.min(0.42, chamferRatio));
  const fmt = (n: number) => n.toFixed(2);

  if (cr < 0.01) {
    return (
      `M ${fmt(scaled[0].x)} ${fmt(scaled[0].y)} ` +
      scaled
        .slice(1)
        .map((p) => `L ${fmt(p.x)} ${fmt(p.y)}`)
        .join(' ') +
      ' Z'
    );
  }

  const parts: string[] = [];
  const n = scaled.length;
  for (let i = 0; i < n; i++) {
    const prev = scaled[(i - 1 + n) % n];
    const curr = scaled[i];
    const next = scaled[(i + 1) % n];

    const startX = curr.x + (prev.x - curr.x) * cr;
    const startY = curr.y + (prev.y - curr.y) * cr;
    const endX = curr.x + (next.x - curr.x) * cr;
    const endY = curr.y + (next.y - curr.y) * cr;

    if (i === 0) {
      parts.push(`M ${fmt(startX)} ${fmt(startY)}`);
    } else {
      parts.push(`L ${fmt(startX)} ${fmt(startY)}`);
    }
    parts.push(`Q ${fmt(curr.x)} ${fmt(curr.y)} ${fmt(endX)} ${fmt(endY)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}
