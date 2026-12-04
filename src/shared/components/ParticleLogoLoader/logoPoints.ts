import logoSvg from '@/shared/assets/logos/dm-icon-only.svg?raw';

/** Logo mark geometry (SVG user units, viewBox 0 0 525 342). */
export const LOGO_W = 525;
export const LOGO_H = 342;

export const LOGO_PATHS: string[] = Array.from(logoSvg.matchAll(/<path[^>]*\sd="([^"]+)"/g)).map(
  (m) => m[1],
);

export interface LogoPoint {
  x: number;
  y: number;
}

let cached: LogoPoint[] | null = null;

/**
 * Rasterize the logo paths once and sample filled pixels on a grid, returning ~`target` points
 * sorted bottom-to-top (largest y first). Cached module-level.
 */
export function getLogoPoints(target = 1200): LogoPoint[] {
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = LOGO_W;
  canvas.height = LOGO_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return (cached = []);
  ctx.fillStyle = '#000'; // offscreen mask only, never painted on screen
  for (const d of LOGO_PATHS) ctx.fill(new Path2D(d));
  const { data } = ctx.getImageData(0, 0, LOGO_W, LOGO_H);
  let filled = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 127) filled++;
  const step = Math.max(1, Math.sqrt(filled / target));
  const pts: LogoPoint[] = [];
  for (let y = step / 2; y < LOGO_H; y += step) {
    for (let x = step / 2; x < LOGO_W; x += step) {
      if (data[(Math.floor(y) * LOGO_W + Math.floor(x)) * 4 + 3] > 127) pts.push({ x, y });
    }
  }
  pts.sort((a, b) => b.y - a.y);
  cached = pts;
  return pts;
}
