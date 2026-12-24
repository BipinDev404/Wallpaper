import { WallpaperConfig } from '../types/wallpaper';

export interface GridMetrics {
  width: number;
  height: number;
  scale: number;
  cell: number;
  cols: number;
  rows: number;
  gridW: number;
  gridH: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  thickness: number;
  rulerFontSize: number;
  tickMajor: number;
  tickMinor: number;
  tickGap: number;
  isPhone: boolean;
  quoteX: number;
  quoteY: number;
  quoteAlign: 'left' | 'center';
  quoteFontSize: number;
}

export interface LineSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  major?: boolean;
  label?: string;
}

export interface CircleArc {
  cx: number;
  cy: number;
  r: number;
  startAngle: number; // radians
  endAngle: number;
  major?: boolean;
}

export interface GoldenSpiralData {
  originX: number;
  originY: number;
  size: number;
  rectangles: { x: number; y: number; w: number; h: number }[];
  arcs: { cx: number; cy: number; r: number; startAngle: number; endAngle: number }[];
}

export function isPhoneAspect(width: number, height: number): boolean {
  return height / Math.max(1, width) >= 1.5;
}

export function computeGridMetrics(config: WallpaperConfig): GridMetrics {
  const width = Math.max(320, Math.round(config.width));
  const height = Math.max(320, Math.round(config.height));

  // Scale uniformly off the 1080px short edge so grid cells stay strictly square across all ratios
  const scale = Math.min(width, height) / 1080;

  const baseMarginX = Math.min(110 * scale, width * 0.14);
  const baseMarginY = Math.min(90 * scale, height * 0.12);

  const rawCell = Math.max(14, config.gridCellSize) * scale;
  const availW = Math.max(rawCell * 2, width - baseMarginX * 2);
  const availH = Math.max(rawCell * 2, height - baseMarginY * 2);

  const cols = Math.max(2, Math.floor(availW / rawCell + 0.0001));
  const rows = Math.max(2, Math.floor(availH / rawCell + 0.0001));

  const gridW = cols * rawCell;
  const gridH = rows * rawCell;

  const left = (width - gridW) / 2;
  const top = (height - gridH) / 2;
  const right = left + gridW;
  const bottom = top + gridH;

  const thickness = Math.max(0.5, config.gridThickness * scale);
  const rulerFontSize = Math.max(9, Math.round(13 * scale));
  const tickMajor = 14 * scale;
  const tickMinor = 7 * scale;
  const tickGap = 6 * scale;

  const isPhone = isPhoneAspect(width, height);

  // Determine quote anchor & alignment
  let baseX = left + gridW / 2;
  let baseY = top + gridH / 2;
  let quoteAlign: 'left' | 'center' = 'center';

  switch (config.quotePosition) {
    case 'center':
      baseX = left + gridW / 2;
      // On portrait phones, drop the default center quote below the lock screen clock zone (~36-40%)
      baseY = isPhone ? top + gridH * 0.62 : top + gridH / 2;
      break;
    case 'upper':
      baseX = left + gridW / 2;
      baseY = isPhone ? top + gridH * 0.48 : top + gridH * 0.28;
      break;
    case 'lower':
      baseX = left + gridW / 2;
      baseY = isPhone ? top + gridH * 0.78 : top + gridH * 0.75;
      break;
    case 'bottom-left':
      baseX = left + Math.max(rawCell * 0.9, 44 * scale);
      baseY = bottom - Math.max(rawCell * 1.1, 64 * scale);
      quoteAlign = 'left';
      break;
    case 'top-left':
      baseX = left + Math.max(rawCell * 0.9, 44 * scale);
      // Clear lock screen clock even if top-left is chosen on phone
      baseY = isPhone ? top + gridH * 0.46 : top + Math.max(rawCell * 1.2, 72 * scale);
      quoteAlign = 'left';
      break;
    case 'custom':
      baseX = left + gridW / 2;
      baseY = isPhone ? top + gridH * 0.62 : top + gridH / 2;
      break;
  }

  const quoteX = baseX + (config.quoteOffsetX / 100) * gridW;
  const quoteY = baseY + (config.quoteOffsetY / 100) * gridH;

  // Slightly scale quote down on narrow portrait canvases so two lines fit comfortably
  const widthFactor = isPhone ? 0.92 : 1.0;
  const quoteFontSize = Math.max(12, config.quoteSize * scale * widthFactor);

  return {
    width,
    height,
    scale,
    cell: rawCell,
    cols,
    rows,
    gridW,
    gridH,
    left,
    top,
    right,
    bottom,
    thickness,
    rulerFontSize,
    tickMajor,
    tickMinor,
    tickGap,
    isPhone,
    quoteX,
    quoteY,
    quoteAlign,
    quoteFontSize,
  };
}

/**
 * Convert hex color to RGBA string.
 */
export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped.toFixed(4)})`;
}

/**
 * Returns relative luminance (0..1) of a hex color to pick legible contrast defaults.
 */
export function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(full.slice(0, 2), 16) || 0);
  const g = toLinear(parseInt(full.slice(2, 4), 16) || 0);
  const b = toLinear(parseInt(full.slice(4, 6), 16) || 0);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Compute linear gradient endpoints for a given angle in degrees (CSS-like: 0deg = left->right, 90deg = top->bottom).
 */
export function getGradientEndpoints(
  width: number,
  height: number,
  angleDeg: number
): { x1: number; y1: number; x2: number; y2: number } {
  const rad = ((angleDeg - 0) * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const halfDiag = Math.abs(width * dx) / 2 + Math.abs(height * dy) / 2;
  const cx = width / 2;
  const cy = height / 2;
  return {
    x1: cx - dx * halfDiag,
    y1: cy - dy * halfDiag,
    x2: cx + dx * halfDiag,
    y2: cy + dy * halfDiag,
  };
}

/**
 * Ray-rect intersection from bottom-left corner (left, bottom) at angle degrees above horizontal.
 */
export function computeAngleLines(metrics: GridMetrics): LineSegment[] {
  const { left, top, right, bottom, gridW, gridH } = metrics;
  const angles = [15, 30, 45, 60, 75];
  const segments: LineSegment[] = [];

  for (const deg of angles) {
    const rad = (deg * Math.PI) / 180;
    const dx = Math.cos(rad);
    const dy = -Math.sin(rad);
    const tRight = gridW / dx;
    const tTop = -gridH / dy;
    const t = Math.min(tRight, tTop);
    segments.push({
      x1: left,
      y1: bottom,
      x2: left + dx * t,
      y2: bottom + dy * t,
      major: deg === 45,
      label: `${deg}°`,
    });
  }
  return segments;
}

/**
 * Concentric quarter circles centered on bottom-left corner clipped inside grid rect.
 */
export function computeQuarterCircles(metrics: GridMetrics): CircleArc[] {
  const { left, bottom, gridW, gridH, cell } = metrics;
  const maxR = Math.min(gridW, gridH) * 1.15;
  const step = cell * 2;
  const arcs: CircleArc[] = [];
  let idx = 1;
  for (let r = step; r <= maxR; r += step) {
    arcs.push({
      cx: left,
      cy: bottom,
      r,
      startAngle: -Math.PI / 2,
      endAngle: 0,
      major: idx % 2 === 0,
    });
    idx++;
  }
  return arcs;
}

/**
 * Classic golden rectangle subdivision + quarter-circle Fibonacci/golden spiral centered inside the grid.
 */
export function computeGoldenSpiral(metrics: GridMetrics): GoldenSpiralData {
  const phi = 1.61803398875;
  const { left, top, gridW, gridH, cell } = metrics;

  const isPortrait = gridH > gridW * 1.05;
  const pad = cell * 1.2;
  const availW = Math.max(cell * 2, gridW - pad * 2);
  const availH = Math.max(cell * 2, gridH - pad * 2);

  let boxW: number;
  let boxH: number;

  if (!isPortrait) {
    boxW = availW;
    boxH = boxW / phi;
    if (boxH > availH) {
      boxH = availH;
      boxW = boxH * phi;
    }
  } else {
    boxH = availH;
    boxW = boxH / phi;
    if (boxW > availW) {
      boxW = availW;
      boxH = boxW * phi;
    }
  }

  let rx = left + (gridW - boxW) / 2;
  let ry = top + (gridH - boxH) / 2;
  let rw = boxW;
  let rh = boxH;

  const rectangles: { x: number; y: number; w: number; h: number }[] = [];
  const arcs: { cx: number; cy: number; r: number; startAngle: number; endAngle: number }[] = [];

  // 8 subdivisions rotating clockwise
  // If landscape start with left square, else top square
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    const dir = isPortrait ? (i + 1) % 4 : i % 4;
    if (dir === 0) {
      // Square on left
      const s = rh;
      rectangles.push({ x: rx, y: ry, w: s, h: s });
      arcs.push({ cx: rx + s, cy: ry + s, r: s, startAngle: Math.PI, endAngle: Math.PI * 1.5 });
      rx += s;
      rw -= s;
    } else if (dir === 1) {
      // Square on top
      const s = rw;
      rectangles.push({ x: rx, y: ry, w: s, h: s });
      arcs.push({ cx: rx, cy: ry + s, r: s, startAngle: Math.PI * 1.5, endAngle: Math.PI * 2 });
      ry += s;
      rh -= s;
    } else if (dir === 2) {
      // Square on right
      const s = rh;
      rectangles.push({ x: rx + rw - s, y: ry, w: s, h: s });
      arcs.push({ cx: rx + rw - s, cy: ry, r: s, startAngle: 0, endAngle: Math.PI * 0.5 });
      rw -= s;
    } else {
      // Square on bottom
      const s = rw;
      rectangles.push({ x: rx, y: ry + rh - s, w: s, h: s });
      arcs.push({ cx: rx + s, cy: ry + rh - s, r: s, startAngle: Math.PI * 0.5, endAngle: Math.PI });
      rh -= s;
    }
    if (rw < 2 || rh < 2) break;
  }

  return {
    originX: left + (gridW - boxW) / 2,
    originY: top + (gridH - boxH) / 2,
    size: boxW,
    rectangles,
    arcs,
  };
}

/**
 * Isometric 30° / -30° lines clipped to the inner grid bounds.
 */
export function computeIsometricLines(metrics: GridMetrics): LineSegment[] {
  const { left, top, right, bottom, gridW, gridH, cell } = metrics;
  const step = cell * 1.5;
  const tan30 = Math.tan(Math.PI / 6);
  const segments: LineSegment[] = [];

  // Two diagonal families: y = m*x + c where m = +tan30 and m = -tan30
  // Vertical spacing = step
  const maxOffset = gridH + gridW * tan30;

  for (const slope of [tan30, -tan30]) {
    for (let c = -maxOffset; c <= maxOffset; c += step) {
      // Line relative to (left, top): y = slope * x + c
      const pts: { x: number; y: number }[] = [];

      // Intersection with x = 0
      const yAt0 = c;
      if (yAt0 >= 0 && yAt0 <= gridH) pts.push({ x: left, y: top + yAt0 });

      // Intersection with x = gridW
      const yAtW = slope * gridW + c;
      if (yAtW >= 0 && yAtW <= gridH) pts.push({ x: right, y: top + yAtW });

      // Intersection with y = 0
      const xAt0 = -c / slope;
      if (xAt0 > 0 && xAt0 < gridW) pts.push({ x: left + xAt0, y: top });

      // Intersection with y = gridH
      const xAtH = (gridH - c) / slope;
      if (xAtH > 0 && xAtH < gridW) pts.push({ x: left + xAtH, y: bottom });

      if (pts.length >= 2) {
        segments.push({
          x1: pts[0].x,
          y1: pts[0].y,
          x2: pts[1].x,
          y2: pts[1].y,
        });
      }
    }
  }

  return segments;
}

/**
 * Clamp numeric value to range.
 */
export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Escape XML entities for SVG output.
 */
export function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
