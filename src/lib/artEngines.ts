import { ArtMode, WallpaperConfig } from '../types/wallpaper';
import { escapeXml, hexLuminance, hexToRgba } from './wallpaperMath';

interface Vec2 {
  x: number;
  y: number;
}

type Primitive =
  | {
      kind: 'path';
      d: Vec2[];
      closed?: boolean;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      dash?: number[];
    }
  | {
      kind: 'line';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      stroke: string;
      strokeWidth: number;
      dash?: number[];
    }
  | {
      kind: 'circle';
      cx: number;
      cy: number;
      r: number;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      dash?: number[];
    }
  | {
      kind: 'arc';
      cx: number;
      cy: number;
      r: number;
      startAngle: number;
      endAngle: number;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
      closeToCenter?: boolean;
    }
  | {
      kind: 'rect';
      x: number;
      y: number;
      w: number;
      h: number;
      fill?: string;
      stroke?: string;
      strokeWidth?: number;
    }
  | {
      kind: 'text';
      x: number;
      y: number;
      text: string;
      fontSize: number;
      color: string;
      align?: 'left' | 'center' | 'right';
    };

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Noise2D {
  private perm: Uint8Array;
  private gx: Float32Array;
  private gy: Float32Array;

  constructor(seed: number) {
    const rand = mulberry32(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = p[i];
      p[i] = p[j];
      p[j] = tmp;
    }
    this.perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];

    this.gx = new Float32Array(256);
    this.gy = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const a = rand() * Math.PI * 2;
      this.gx[i] = Math.cos(a);
      this.gy[i] = Math.sin(a);
    }
  }

  private fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  private dot(h: number, x: number, y: number): number {
    const i = h & 255;
    return this.gx[i] * x + this.gy[i] * y;
  }

  sample(x: number, y: number): number {
    const xi = Math.floor(x) & 255;
    const yi = Math.floor(y) & 255;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const u = this.fade(xf);
    const v = this.fade(yf);

    const aa = this.perm[this.perm[xi] + yi];
    const ab = this.perm[this.perm[xi] + yi + 1];
    const ba = this.perm[this.perm[xi + 1] + yi];
    const bb = this.perm[this.perm[xi + 1] + yi + 1];

    const x1 = this.dot(aa, xf, yf) + u * (this.dot(ba, xf - 1, yf) - this.dot(aa, xf, yf));
    const x2 =
      this.dot(ab, xf, yf - 1) + u * (this.dot(bb, xf - 1, yf - 1) - this.dot(ab, xf, yf - 1));
    return x1 + v * (x2 - x1);
  }

  fbm(x: number, y: number, octaves = 3): number {
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      val += amp * this.sample(x * freq + i * 11.7, y * freq + i * 23.1);
      norm += amp;
      amp *= 0.5;
      freq *= 2.04;
    }
    return val / norm;
  }
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function mixColor(hexA: string, hexB: string, t: number, alpha = 1): string {
  const parse = (h: string) => {
    const clean = h.replace('#', '').padEnd(6, '0').slice(0, 6);
    return [
      parseInt(clean.slice(0, 2), 16) || 0,
      parseInt(clean.slice(2, 4), 16) || 0,
      parseInt(clean.slice(4, 6), 16) || 0,
    ];
  };
  const a = parse(hexA);
  const b = parse(hexB);
  const k = clamp01(t);
  const r = Math.round(a[0] + (b[0] - a[0]) * k);
  const g = Math.round(a[1] + (b[1] - a[1]) * k);
  const bl = Math.round(a[2] + (b[2] - a[2]) * k);
  return `rgba(${r}, ${g}, ${bl}, ${clamp01(alpha).toFixed(4)})`;
}

// ---------------------------------------------------------------------------
// 1. RIDGELINE (Joy Division / stacked hidden-line noise waves)
// ---------------------------------------------------------------------------
function buildRidgeline(
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): Primitive[] {
  const prims: Primitive[] = [];
  const noise = new Noise2D(config.artSeed);
  const rows = Math.round(14 + (config.artDensity / 100) * 58);
  const cols = Math.round(70 + (config.artSecondary / 100) * 90);
  const lw = Math.max(0.6, config.artLineWidth * scale);
  const freq = 1.6 + config.artScale * 2.2;
  const maxAmp = h * (0.04 + (config.artDetail / 100) * 0.16);
  const focus = 0.6 + (config.artSpacing / 100) * 4.5; // Gaussian sharpness
  const topPad = h * 0.17;
  const botPad = h * 0.1;
  const usableH = h - topPad - botPad;
  const xPad = w * 0.06;
  const usableW = w - xPad * 2;
  const isMasked = config.artVariant === 0;
  const isGrad = config.artVariant === 2;

  for (let r = 0; r < rows; r++) {
    const rt = r / Math.max(1, rows - 1);
    const baseY = oy + topPad + rt * usableH;
    const pts: Vec2[] = [];

    for (let c = 0; c <= cols; c++) {
      const ct = c / cols;
      const x = ox + xPad + ct * usableW;
      const dist = (ct - 0.5) * 2;
      const env = Math.exp(-Math.pow(Math.abs(dist), 2.1) * focus);
      const n1 = Math.abs(noise.fbm(ct * freq, rt * 4.2 + 0.5, 4));
      const n2 = Math.max(0, noise.sample(ct * freq * 1.9 + 5.1, rt * 3.1));
      const elevation = (n1 * 1.35 + n2 * 0.5) * env * maxAmp;
      pts.push({ x, y: baseY - elevation });
    }

    if (isMasked || config.artToggle || isGrad) {
      const poly: Vec2[] = [
        ...pts,
        { x: ox + xPad + usableW, y: baseY + h * 0.25 },
        { x: ox + xPad, y: baseY + h * 0.25 },
      ];
      if (isGrad) {
        prims.push({
          kind: 'path',
          d: poly,
          closed: true,
          fill: mixColor(config.bgColor, config.artAccent, 0.18 + rt * 0.42, 0.92),
        });
      } else {
        prims.push({
          kind: 'path',
          d: poly,
          closed: true,
          fill: config.bgColor,
        });
      }
    }

    const rowAlpha = isMasked || isGrad
      ? config.artOpacity * (0.42 + 0.58 * rt)
      : config.artOpacity * (0.28 + 0.62 * (1 - Math.abs(rt - 0.5) * 1.1));

    prims.push({
      kind: 'path',
      d: pts,
      stroke: mixColor(config.artAccent, config.artColor, 0.35 + 0.65 * rt, rowAlpha),
      strokeWidth: lw * (isMasked ? 0.95 + 0.25 * rt : 1),
    });
  }

  return prims;
}

// ---------------------------------------------------------------------------
// 2. FLOW FIELD (Vector / Curl Noise Streamlines)
// ---------------------------------------------------------------------------
function buildFlowField(
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): Primitive[] {
  const prims: Primitive[] = [];
  const rand = mulberry32(config.artSeed);
  const noise = new Noise2D(config.artSeed + 37);
  const count = Math.round(60 + (config.artDensity / 100) * 320);
  const steps = Math.round(14 + (config.artSpacing / 100) * 60);
  const stepLen = Math.min(w, h) * 0.011;
  const fieldScale = 1.2 + config.artScale * 1.9;
  const turb = 0.8 + (config.artDetail / 100) * 3.8;
  const lw = Math.max(0.5, config.artLineWidth * scale);
  const isDashed = config.artVariant === 1;
  const isCurl = config.artVariant === 2;
  const taper = config.artSecondary / 100;

  for (let i = 0; i < count; i++) {
    let px = ox + rand() * w;
    let py = oy + rand() * h;
    const pts: Vec2[] = [{ x: px, y: py }];

    for (let s = 0; s < steps; s++) {
      const nx = ((px - ox) / Math.min(w, h)) * fieldScale;
      const ny = ((py - oy) / Math.min(w, h)) * fieldScale;
      let angle: number;
      if (isCurl) {
        const eps = 0.04;
        const n1 = noise.fbm(nx, ny + eps, 2);
        const n2 = noise.fbm(nx, ny - eps, 2);
        const n3 = noise.fbm(nx + eps, ny, 2);
        const n4 = noise.fbm(nx - eps, ny, 2);
        angle = Math.atan2(-(n3 - n4), n1 - n2) * (0.7 + turb * 0.15);
      } else {
        angle = noise.fbm(nx, ny, 3) * Math.PI * 2 * turb;
      }

      const midX = px + Math.cos(angle) * stepLen * 0.5;
      const midY = py + Math.sin(angle) * stepLen * 0.5;
      const mx = ((midX - ox) / Math.min(w, h)) * fieldScale;
      const my = ((midY - oy) / Math.min(w, h)) * fieldScale;
      const a2 = isCurl ? angle : noise.fbm(mx, my, 3) * Math.PI * 2 * turb;

      px += Math.cos(a2) * stepLen;
      py += Math.sin(a2) * stepLen;
      if (px < ox - 10 || px > ox + w + 10 || py < oy - 10 || py > oy + h + 10) break;
      pts.push({ x: px, y: py });
    }

    if (pts.length < 3) continue;

    // Fade streams softly near outer edges based on artSecondary
    const mid = pts[Math.floor(pts.length / 2)];
    const dCenter = Math.hypot((mid.x - (ox + w / 2)) / (w * 0.5), (mid.y - (oy + h / 2)) / (h * 0.5));
    const edgeFactor = clamp01(1 - taper * 0.65 * Math.max(0, dCenter - 0.35));
    const useAccent = rand() > 0.72;
    const strokeCol = hexToRgba(
      useAccent ? config.artAccent : config.artColor,
      config.artOpacity * edgeFactor * (0.28 + rand() * 0.62)
    );

    prims.push({
      kind: 'path',
      d: pts,
      stroke: strokeCol,
      strokeWidth: lw * (0.7 + rand() * 0.75),
      dash: isDashed ? [Math.max(4, 10 * scale), Math.max(3, 8 * scale)] : undefined,
    });

    if (config.artToggle) {
      prims.push({
        kind: 'circle',
        cx: pts[0].x,
        cy: pts[0].y,
        r: Math.max(1.2, 2.2 * scale),
        fill: hexToRgba(config.artColor, config.artOpacity * edgeFactor * 0.8),
      });
    }
  }

  return prims;
}

// ---------------------------------------------------------------------------
// 3. MESH (Bowyer-Watson Delaunay Triangulation + Voronoi Dual Cells)
// ---------------------------------------------------------------------------
interface Tri {
  a: number;
  b: number;
  c: number;
  cx: number;
  cy: number;
  r2: number;
}

function makeTri(pts: Vec2[], a: number, b: number, c: number): Tri | null {
  const pa = pts[a];
  const pb = pts[b];
  const pc = pts[c];
  const d = 2 * (pa.x * (pb.y - pc.y) + pb.x * (pc.y - pa.y) + pc.x * (pa.y - pb.y));
  if (Math.abs(d) < 1e-8) return null;
  const a2 = pa.x * pa.x + pa.y * pa.y;
  const b2 = pb.x * pb.x + pb.y * pb.y;
  const c2 = pc.x * pc.x + pc.y * pc.y;
  const cx = (a2 * (pb.y - pc.y) + b2 * (pc.y - pa.y) + c2 * (pa.y - pb.y)) / d;
  const cy = (a2 * (pc.x - pb.x) + b2 * (pa.x - pc.x) + c2 * (pb.x - pa.x)) / d;
  const r2 = (pa.x - cx) * (pa.x - cx) + (pa.y - cy) * (pa.y - cy);
  return { a, b, c, cx, cy, r2 };
}

function delaunay(points: Vec2[], ox: number, oy: number, w: number, h: number): Tri[] {
  const pts = [...points];
  const pad = Math.max(w, h) * 4;
  const st0 = pts.length;
  pts.push({ x: ox - pad, y: oy - pad });
  pts.push({ x: ox + w + pad * 2, y: oy - pad });
  pts.push({ x: ox + w * 0.5, y: oy + h + pad * 2 });

  const superT = makeTri(pts, st0, st0 + 1, st0 + 2);
  let triangles: Tri[] = superT ? [superT] : [];

  for (let i = 0; i < points.length; i++) {
    const p = pts[i];
    const bad: Tri[] = [];
    const good: Tri[] = [];

    for (const t of triangles) {
      const dist2 = (p.x - t.cx) * (p.x - t.cx) + (p.y - t.cy) * (p.y - t.cy);
      if (dist2 <= t.r2) bad.push(t);
      else good.push(t);
    }

    const edgeCount = new Map<string, [number, number, number]>();
    for (const t of bad) {
      const edges: [number, number][] = [
        [t.a, t.b],
        [t.b, t.c],
        [t.c, t.a],
      ];
      for (const [u, v] of edges) {
        const key = u < v ? `${u}_${v}` : `${v}_${u}`;
        const prev = edgeCount.get(key);
        if (prev) prev[2]++;
        else edgeCount.set(key, [u, v, 1]);
      }
    }

    triangles = good;
    for (const [u, v, cnt] of edgeCount.values()) {
      if (cnt === 1) {
        const nt = makeTri(pts, u, v, i);
        if (nt) triangles.push(nt);
      }
    }
  }

  return triangles.filter((t) => t.a < st0 && t.b < st0 && t.c < st0);
}

function buildMesh(
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): Primitive[] {
  const prims: Primitive[] = [];
  const rand = mulberry32(config.artSeed);
  const aspect = w / Math.max(1, h);
  const targetCols = Math.max(4, Math.round((4 + (config.artDensity / 100) * 12) / Math.max(0.6, config.artScale * 0.7)));
  const cols = aspect >= 1 ? targetCols : Math.max(3, Math.round(targetCols * aspect));
  const rows = aspect >= 1 ? Math.max(3, Math.round(targetCols / aspect)) : targetCols;
  const jitter = (config.artDetail / 100) * 0.84;
  const cellW = w / cols;
  const cellH = h / rows;

  const pts: Vec2[] = [];
  // Over-cover border so cells bleed cleanly off every edge
  for (let j = -1; j <= rows + 1; j++) {
    for (let i = -1; i <= cols + 1; i++) {
      const bx = ox + i * cellW + cellW * 0.5;
      const by = oy + j * cellH + cellH * 0.5;
      pts.push({
        x: bx + (rand() - 0.5) * cellW * jitter,
        y: by + (rand() - 0.5) * cellH * jitter,
      });
    }
  }

  const tris = delaunay(pts, ox - cellW, oy - cellH, w + cellW * 2, h + cellH * 2);
  const lw = Math.max(0.5, config.artLineWidth * scale);
  const isVoronoi = config.artVariant === 1;
  const isShaded = config.artVariant === 2;
  const gap = (config.artSpacing / 100) * 0.35;
  const shadeDepth = config.artSecondary / 100;

  if (isVoronoi) {
    const byVertex = new Map<number, Vec2[]>();
    for (const t of tris) {
      for (const idx of [t.a, t.b, t.c]) {
        const list = byVertex.get(idx);
        const cc = { x: t.cx, y: t.cy };
        if (list) list.push(cc);
        else byVertex.set(idx, [cc]);
      }
    }

    for (const [idx, corners] of byVertex.entries()) {
      if (corners.length < 3) continue;
      const center = pts[idx];
      if (center.x < ox - cellW || center.x > ox + w + cellW || center.y < oy - cellH || center.y > oy + h + cellH) {
        continue;
      }
      corners.sort(
        (p1, p2) =>
          Math.atan2(p1.y - center.y, p1.x - center.x) -
          Math.atan2(p2.y - center.y, p2.x - center.x)
      );
      const insetPts = corners.map((c) => ({
        x: c.x + (center.x - c.x) * gap,
        y: c.y + (center.y - c.y) * gap,
      }));
      const shade = clamp01(
        (1 - (center.y - oy) / h) * 0.5 + (1 - (center.x - ox) / w) * 0.35 + (rand() - 0.5) * 0.25
      );
      prims.push({
        kind: 'path',
        d: insetPts,
        closed: true,
        fill: shadeDepth > 0.05 ? hexToRgba(config.artColor, config.artOpacity * shade * shadeDepth * 0.22) : undefined,
        stroke: hexToRgba(config.artColor, config.artOpacity * (0.45 + 0.55 * shade)),
        strokeWidth: lw,
      });
    }
  } else {
    const drawnEdges = new Set<string>();
    for (const t of tris) {
      const pa = pts[t.a];
      const pb = pts[t.b];
      const pc = pts[t.c];
      const cx = (pa.x + pb.x + pc.x) / 3;
      const cy = (pa.y + pb.y + pc.y) / 3;
      const light = clamp01(0.15 + 0.7 * (1 - (cy - oy) / h) + 0.25 * (1 - (cx - ox) / w));

      if (isShaded) {
        const inset = [pa, pb, pc].map((p) => ({
          x: p.x + (cx - p.x) * gap,
          y: p.y + (cy - p.y) * gap,
        }));
        const jitterShade = (rand() - 0.5) * 0.28 * shadeDepth;
        prims.push({
          kind: 'path',
          d: inset,
          closed: true,
          fill: mixColor(
            config.bgColor,
            config.artColor,
            clamp01((light + jitterShade) * (0.14 + 0.48 * shadeDepth)),
            config.artOpacity
          ),
          stroke: hexToRgba(config.artColor, config.artOpacity * 0.22),
          strokeWidth: Math.max(0.5, lw * 0.75),
        });
      } else {
        const edges: [number, number][] = [
          [t.a, t.b],
          [t.b, t.c],
          [t.c, t.a],
        ];
        for (const [u, v] of edges) {
          const k = u < v ? `${u}_${v}` : `${v}_${u}`;
          if (drawnEdges.has(k)) continue;
          drawnEdges.add(k);
          prims.push({
            kind: 'line',
            x1: pts[u].x,
            y1: pts[u].y,
            x2: pts[v].x,
            y2: pts[v].y,
            stroke: hexToRgba(config.artColor, config.artOpacity * (0.25 + 0.65 * light)),
            strokeWidth: lw,
          });
        }
      }
    }
  }

  if (config.artToggle) {
    const r = Math.max(1.5, 3 * scale);
    for (const p of pts) {
      if (p.x < ox || p.x > ox + w || p.y < oy || p.y > oy + h) continue;
      prims.push({
        kind: 'circle',
        cx: p.x,
        cy: p.y,
        r,
        fill: hexToRgba(config.artColor, Math.min(1, config.artOpacity * 1.1)),
      });
    }
  }

  return prims;
}

// ---------------------------------------------------------------------------
// 4. MOIRÉ (Wave Interference Concentric Rings / Rotated Line Grids)
// ---------------------------------------------------------------------------
function buildMoire(
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): Primitive[] {
  const prims: Primitive[] = [];
  const count = Math.round(18 + (config.artDensity / 100) * 76);
  const lw = Math.max(0.5, config.artLineWidth * scale);
  const spread = 0.08 + (config.artSpacing / 100) * 0.42;
  const angleRad = ((config.artDetail / 100) * 90 * Math.PI) / 180;
  const coreShift = ((config.artSecondary - 50) / 100) * 0.35;
  const maxR = Math.hypot(w, h) * 0.68 * config.artScale;
  const cx = ox + w * 0.5;
  const cy = oy + h * 0.5;

  if (config.artVariant === 1) {
    // Rotated parallel line grids
    const diag = Math.hypot(w, h) * 1.15;
    const step = diag / Math.max(8, count);
    const drawSet = (ang: number, col: string) => {
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const px = -dy;
      const py = dx;
      for (let i = -count; i <= count; i++) {
        const off = i * step;
        const bold = config.artToggle && i % 5 === 0;
        prims.push({
          kind: 'line',
          x1: cx + px * off - dx * diag * 0.6,
          y1: cy + py * off - dy * diag * 0.6,
          x2: cx + px * off + dx * diag * 0.6,
          y2: cy + py * off + dy * diag * 0.6,
          stroke: hexToRgba(col, config.artOpacity * (bold ? 0.95 : 0.65)),
          strokeWidth: bold ? lw * 1.8 : lw,
        });
      }
    };
    drawSet(coreShift * Math.PI, config.artColor);
    drawSet(coreShift * Math.PI + angleRad * 0.45 + 0.04, config.artAccent);
  } else {
    // Dual or triple concentric ring emitters
    const centers: { x: number; y: number; color: string }[] = [];
    if (config.artVariant === 2) {
      for (let k = 0; k < 3; k++) {
        const a = angleRad + (k * Math.PI * 2) / 3;
        centers.push({
          x: cx + Math.cos(a) * Math.min(w, h) * spread * 0.72,
          y: cy + Math.sin(a) * Math.min(w, h) * spread * 0.72 + coreShift * h * 0.25,
          color: k === 1 ? config.artAccent : config.artColor,
        });
      }
    } else {
      centers.push({
        x: cx - Math.cos(angleRad) * Math.min(w, h) * spread * 0.65,
        y: cy - Math.sin(angleRad) * Math.min(w, h) * spread * 0.65 + coreShift * h * 0.25,
        color: config.artColor,
      });
      centers.push({
        x: cx + Math.cos(angleRad) * Math.min(w, h) * spread * 0.65,
        y: cy + Math.sin(angleRad) * Math.min(w, h) * spread * 0.65 - coreShift * h * 0.25,
        color: config.artAccent,
      });
    }

    const rStep = maxR / count;
    for (const emitter of centers) {
      for (let i = 1; i <= count; i++) {
        const bold = config.artToggle && i % 5 === 0;
        prims.push({
          kind: 'circle',
          cx: emitter.x,
          cy: emitter.y,
          r: i * rStep,
          stroke: hexToRgba(emitter.color, config.artOpacity * (bold ? 0.95 : 0.68)),
          strokeWidth: bold ? lw * 1.85 : lw,
        });
      }
    }
  }

  return prims;
}

// ---------------------------------------------------------------------------
// 5. BAUHAUS (Swiss Modular Geometric Poster Grid)
// ---------------------------------------------------------------------------
function buildBauhaus(
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): Primitive[] {
  const prims: Primitive[] = [];
  const rand = mulberry32(config.artSeed);
  const aspect = w / Math.max(1, h);
  const baseCols = Math.max(3, Math.round(3 + (config.artDensity / 100) * 10));
  const cols = aspect >= 1 ? baseCols : Math.max(2, Math.round(baseCols * aspect));
  const rows = aspect >= 1 ? Math.max(2, Math.round(baseCols / aspect)) : baseCols;

  const cellSize = Math.min(w / cols, h / rows);
  const gridW = cols * cellSize;
  const gridH = rows * cellSize;
  const startX = ox + (w - gridW) / 2;
  const startY = oy + (h - gridH) / 2;
  const gutter = (config.artSpacing / 100) * cellSize * 0.16;
  const fillProb = clamp01(0.35 + config.artScale * 0.35);
  const arcChance = config.artDetail / 100;
  const splitChance = config.artSecondary / 100;
  const lw = Math.max(0.8, config.artLineWidth * 1.15 * scale);
  const isMono = config.artVariant === 1;
  const isOutline = config.artVariant === 2;
  const isLightBg = hexLuminance(config.bgColor) > 0.45;

  const palette = isMono
    ? [config.artColor, hexToRgba(config.artColor, 0.25), hexToRgba(config.artColor, 0.55)]
    : [config.artColor, config.artAccent, hexToRgba(config.artColor, isLightBg ? 0.16 : 0.22)];

  const pickColor = () => palette[Math.floor(rand() * palette.length)];

  if (config.artToggle) {
    for (let i = 0; i <= cols; i++) {
      prims.push({
        kind: 'line',
        x1: startX + i * cellSize,
        y1: startY,
        x2: startX + i * cellSize,
        y2: startY + gridH,
        stroke: hexToRgba(config.artColor, config.artOpacity * 0.22),
        strokeWidth: Math.max(0.6, 0.8 * scale),
      });
    }
    for (let j = 0; j <= rows; j++) {
      prims.push({
        kind: 'line',
        x1: startX,
        y1: startY + j * cellSize,
        x2: startX + gridW,
        y2: startY + j * cellSize,
        stroke: hexToRgba(config.artColor, config.artOpacity * 0.22),
        strokeWidth: Math.max(0.6, 0.8 * scale),
      });
    }
  }

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      if (rand() > fillProb) continue;
      const x = startX + i * cellSize + gutter;
      const y = startY + j * cellSize + gutter;
      const s = cellSize - gutter * 2;
      if (s <= 2) continue;
      const strokeVal = isOutline ? hexToRgba(config.artColor, config.artOpacity) : undefined;
      const colPicked = pickColor();
      const shapeColor = colPicked.startsWith('rgba')
        ? colPicked
        : hexToRgba(colPicked, config.artOpacity);

      const useArc = rand() < arcChance;
      const rot = Math.floor(rand() * 4);

      if (useArc) {
        // Quarter circle or semicircle or full circle
        const arcType = rand();
        if (arcType < 0.5) {
          const corners = [
            { cx: x, cy: y, a0: 0, a1: Math.PI / 2 },
            { cx: x + s, cy: y, a0: Math.PI / 2, a1: Math.PI },
            { cx: x + s, cy: y + s, a0: Math.PI, a1: Math.PI * 1.5 },
            { cx: x, cy: y + s, a0: Math.PI * 1.5, a1: Math.PI * 2 },
          ];
          const c = corners[rot];
          prims.push({
            kind: 'arc',
            cx: c.cx,
            cy: c.cy,
            r: s,
            startAngle: c.a0,
            endAngle: c.a1,
            closeToCenter: true,
            fill: isOutline ? undefined : shapeColor,
            stroke: strokeVal,
            strokeWidth: lw,
          });
        } else if (arcType < 0.8) {
          prims.push({
            kind: 'circle',
            cx: x + s / 2,
            cy: y + s / 2,
            r: s * 0.44,
            fill: isOutline ? undefined : shapeColor,
            stroke: strokeVal,
            strokeWidth: lw,
          });
        } else {
          // Concentric ring
          prims.push({
            kind: 'circle',
            cx: x + s / 2,
            cy: y + s / 2,
            r: s * 0.4,
            stroke: shapeColor,
            strokeWidth: Math.max(lw, s * 0.14),
          });
        }
      } else if (rand() < splitChance) {
        // Diagonal split triangle
        const tris: Vec2[][] = [
          [
            { x, y },
            { x: x + s, y },
            { x, y: y + s },
          ],
          [
            { x, y },
            { x: x + s, y },
            { x: x + s, y: y + s },
          ],
          [
            { x: x + s, y },
            { x: x + s, y: y + s },
            { x, y: y + s },
          ],
          [
            { x, y },
            { x: x + s, y: y + s },
            { x, y: y + s },
          ],
        ];
        prims.push({
          kind: 'path',
          d: tris[rot],
          closed: true,
          fill: isOutline ? undefined : shapeColor,
          stroke: strokeVal,
          strokeWidth: lw,
        });
      } else {
        prims.push({
          kind: 'rect',
          x,
          y,
          w: s,
          h: s,
          fill: isOutline ? undefined : shapeColor,
          stroke: strokeVal,
          strokeWidth: lw,
        });
        if (rand() > 0.6) {
          prims.push({
            kind: 'circle',
            cx: x + s / 2,
            cy: y + s / 2,
            r: s * 0.18,
            fill: isOutline ? undefined : config.bgColor,
            stroke: strokeVal,
            strokeWidth: lw,
          });
        }
      }
    }
  }

  return prims;
}

// ---------------------------------------------------------------------------
// 6. HALFTONE (Dots / Crosses / Angled Dashes Matrix)
// ---------------------------------------------------------------------------
function buildHalftone(
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): Primitive[] {
  const prims: Primitive[] = [];
  const noise = new Noise2D(config.artSeed);
  const cols = Math.round(14 + (config.artDensity / 100) * 44);
  const cell = w / cols;
  const rows = Math.max(4, Math.floor(h / cell));
  const startX = ox + (w - cols * cell) / 2;
  const startY = oy + (h - rows * cell) / 2;
  const freq = 1.1 + config.artScale * 1.8;
  const contrast = 0.6 + (config.artDetail / 100) * 2.1;
  const minSize = (config.artSecondary / 100) * 0.28;
  const rotOffset = ((config.artSpacing - 50) / 50) * Math.PI * 0.5;
  const lw = Math.max(0.75, config.artLineWidth * scale);

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const cx = startX + (i + 0.5) * cell;
      const cy = startY + (j + 0.5) * cell;
      const u = (cx - ox) / w;
      const v = (cy - oy) / h;

      let val: number;
      if (config.artToggle) {
        // Radial focus
        const dx = (u - 0.5) * 2;
        const dy = (v - 0.5) * 2 * (h / w);
        const d = Math.hypot(dx, dy);
        val = clamp01(1 - d * (0.4 + config.artScale * 0.4) + noise.fbm(u * freq, v * freq, 2) * 0.45);
      } else {
        val = clamp01(0.5 + noise.fbm(u * freq * (w / h), v * freq, 3) * 0.85);
      }

      const sized = clamp01(minSize + Math.pow(val, contrast) * (1 - minSize));
      if (sized <= 0.04) continue;
      const r = cell * 0.44 * sized;
      const col = mixColor(
        config.artAccent,
        config.artColor,
        clamp01(val * 1.1),
        config.artOpacity * (0.25 + 0.75 * sized)
      );

      if (config.artVariant === 0) {
        prims.push({ kind: 'circle', cx, cy, r, fill: col });
      } else if (config.artVariant === 1) {
        // Cross (+)
        prims.push({
          kind: 'line',
          x1: cx - r,
          y1: cy,
          x2: cx + r,
          y2: cy,
          stroke: col,
          strokeWidth: lw,
        });
        prims.push({
          kind: 'line',
          x1: cx,
          y1: cy - r,
          x2: cx,
          y2: cy + r,
          stroke: col,
          strokeWidth: lw,
        });
      } else {
        // Directional dash oriented by noise angle
        const ang = noise.fbm(u * freq * 1.4, v * freq * 1.4, 2) * Math.PI + rotOffset;
        const len = r * 1.15;
        prims.push({
          kind: 'line',
          x1: cx - Math.cos(ang) * len,
          y1: cy - Math.sin(ang) * len,
          x2: cx + Math.cos(ang) * len,
          y2: cy + Math.sin(ang) * len,
          stroke: col,
          strokeWidth: lw * (0.75 + 0.65 * sized),
        });
      }
    }
  }

  return prims;
}

// ---------------------------------------------------------------------------
// 7. STAR CHART (Astronomical Polar Rings, Ticks & Constellations)
// ---------------------------------------------------------------------------
function buildStarChart(
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): Primitive[] {
  const prims: Primitive[] = [];
  const rand = mulberry32(config.artSeed);
  const cx = ox + w * 0.5;
  const cy = config.artVariant === 1 ? oy + h * 0.72 : oy + h * 0.5;
  const baseR = Math.min(w, h) * (config.artVariant === 1 ? 0.56 : 0.41) * config.artScale;
  const lw = Math.max(0.6, config.artLineWidth * 0.8 * scale);
  const rings = Math.max(2, Math.round(2 + (config.artSecondary / 100) * 6));
  const tickCount = Math.round(24 + (config.artSpacing / 100) * 96);

  if (config.artVariant !== 2) {
    // Concentric orbital rings
    for (let i = 1; i <= rings; i++) {
      const r = (baseR * i) / rings;
      prims.push({
        kind: 'circle',
        cx,
        cy,
        r,
        stroke: hexToRgba(config.artColor, config.artOpacity * (i === rings ? 0.55 : 0.2)),
        strokeWidth: i === rings ? lw * 1.25 : lw * 0.75,
      });
    }

    // Degree ticks around outer ring
    for (let t = 0; t < tickCount; t++) {
      const ang = (t / tickCount) * Math.PI * 2;
      const major = t % 6 === 0;
      const len = (major ? 14 : 6) * scale;
      prims.push({
        kind: 'line',
        x1: cx + Math.cos(ang) * baseR,
        y1: cy + Math.sin(ang) * baseR,
        x2: cx + Math.cos(ang) * (baseR + len),
        y2: cy + Math.sin(ang) * (baseR + len),
        stroke: hexToRgba(config.artColor, config.artOpacity * (major ? 0.7 : 0.35)),
        strokeWidth: major ? lw : lw * 0.7,
      });
    }

    // Subtle radial meridians
    for (let m = 0; m < 12; m++) {
      const ang = (m / 12) * Math.PI * 2;
      prims.push({
        kind: 'line',
        x1: cx + Math.cos(ang) * (baseR / rings) * 0.6,
        y1: cy + Math.sin(ang) * (baseR / rings) * 0.6,
        x2: cx + Math.cos(ang) * baseR,
        y2: cy + Math.sin(ang) * baseR,
        stroke: hexToRgba(config.artColor, config.artOpacity * 0.13),
        strokeWidth: lw * 0.65,
      });
      if (config.artToggle) {
        const deg = m * 30;
        const lr = baseR + 26 * scale;
        prims.push({
          kind: 'text',
          x: cx + Math.cos(ang - Math.PI / 2) * lr,
          y: cy + Math.sin(ang - Math.PI / 2) * lr,
          text: `${deg}°`,
          fontSize: Math.max(9, Math.round(11 * scale)),
          color: hexToRgba(config.artColor, config.artOpacity * 0.55),
          align: 'center',
        });
      }
    }
  }

  // Stars & constellation links
  const starCount = Math.round(35 + (config.artDensity / 100) * 180);
  const stars: { x: number; y: number; mag: number }[] = [];
  for (let i = 0; i < starCount; i++) {
    let sx: number;
    let sy: number;
    if (config.artVariant === 2) {
      sx = ox + rand() * w;
      sy = oy + rand() * h;
    } else {
      const rad = Math.sqrt(rand()) * baseR * 1.18;
      const ang = rand() * Math.PI * 2;
      sx = cx + Math.cos(ang) * rad;
      sy = cy + Math.sin(ang) * rad;
    }
    stars.push({ x: sx, y: sy, mag: Math.pow(rand(), 2.2) });
  }

  // Link nearby bright stars into constellations
  const linkThresh = Math.min(w, h) * (0.04 + (config.artDetail / 100) * 0.11);
  if (config.artDetail > 5) {
    const bright = stars.filter((s) => s.mag > 0.25);
    for (let i = 0; i < bright.length; i++) {
      let links = 0;
      for (let j = i + 1; j < bright.length && links < 2; j++) {
        const d = Math.hypot(bright[i].x - bright[j].x, bright[i].y - bright[j].y);
        if (d < linkThresh) {
          prims.push({
            kind: 'line',
            x1: bright[i].x,
            y1: bright[i].y,
            x2: bright[j].x,
            y2: bright[j].y,
            stroke: hexToRgba(config.artAccent, config.artOpacity * 0.42),
            strokeWidth: Math.max(0.5, lw * 0.75),
          });
          links++;
        }
      }
    }
  }

  for (const s of stars) {
    const r = Math.max(0.7, (0.9 + s.mag * 3.4) * scale);
    prims.push({
      kind: 'circle',
      cx: s.x,
      cy: s.y,
      r,
      fill: hexToRgba(config.artColor, config.artOpacity * (0.3 + 0.7 * s.mag)),
    });
    if (s.mag > 0.8) {
      prims.push({
        kind: 'circle',
        cx: s.x,
        cy: s.y,
        r: r + 3.5 * scale,
        stroke: hexToRgba(config.artColor, config.artOpacity * 0.28),
        strokeWidth: Math.max(0.5, 0.7 * scale),
      });
    }
  }

  return prims;
}

// ---------------------------------------------------------------------------
// 8. SOUNDWAVE (Harmonic Vertical Bars / Radial Spectrum / Mirror Waveform)
// ---------------------------------------------------------------------------
function buildSoundwave(
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): Primitive[] {
  const prims: Primitive[] = [];
  const noise = new Noise2D(config.artSeed);
  const bars = Math.round(24 + (config.artDensity / 100) * 110);
  const harm = 1.2 + config.artScale * 3.2;
  const maxAmp = (config.artVariant === 1 ? Math.min(w, h) * 0.26 : h * 0.36) * (0.3 + (config.artDetail / 100) * 0.8);
  const gapFrac = 0.15 + (config.artSpacing / 100) * 0.55;
  const innerR = Math.min(w, h) * (0.1 + (config.artSecondary / 100) * 0.22);
  const lw = Math.max(0.8, config.artLineWidth * scale);

  const sampleAmp = (t: number) => {
    const env = Math.sin(t * Math.PI);
    const wave =
      0.55 * Math.abs(Math.sin(t * Math.PI * harm + config.artSeed * 0.1)) +
      0.3 * Math.abs(noise.fbm(t * harm * 1.4, 0.7, 3)) +
      0.15 * Math.abs(Math.cos(t * Math.PI * harm * 2.3));
    return clamp01(wave * (0.3 + 0.85 * env));
  };

  if (config.artVariant === 1) {
    const cx = ox + w * 0.5;
    const cy = oy + h * 0.5;
    if (config.artToggle) {
      prims.push({
        kind: 'circle',
        cx,
        cy,
        r: innerR - 4 * scale,
        stroke: hexToRgba(config.artColor, config.artOpacity * 0.25),
        strokeWidth: lw * 0.8,
      });
    }
    for (let i = 0; i < bars; i++) {
      const t = i / bars;
      const ang = t * Math.PI * 2 - Math.PI / 2;
      const a = sampleAmp(t) * maxAmp + 4 * scale;
      prims.push({
        kind: 'line',
        x1: cx + Math.cos(ang) * innerR,
        y1: cy + Math.sin(ang) * innerR,
        x2: cx + Math.cos(ang) * (innerR + a),
        y2: cy + Math.sin(ang) * (innerR + a),
        stroke: mixColor(config.artAccent, config.artColor, sampleAmp(t), config.artOpacity),
        strokeWidth: Math.max(1, ((2 * Math.PI * innerR) / bars) * (1 - gapFrac)),
      });
    }
  } else if (config.artVariant === 2) {
    const midY = oy + h * 0.5;
    const xPad = w * 0.08;
    const uw = w - xPad * 2;
    const topPts: Vec2[] = [];
    const botPts: Vec2[] = [];
    for (let i = 0; i <= bars; i++) {
      const t = i / bars;
      const x = ox + xPad + t * uw;
      const a = sampleAmp(t) * maxAmp;
      topPts.push({ x, y: midY - a });
      botPts.push({ x, y: midY + a });
    }
    prims.push({
      kind: 'path',
      d: [...topPts, ...botPts.reverse()],
      closed: true,
      fill: hexToRgba(config.artAccent, config.artOpacity * 0.22),
      stroke: hexToRgba(config.artColor, config.artOpacity),
      strokeWidth: lw,
    });
    if (config.artToggle) {
      prims.push({
        kind: 'line',
        x1: ox + xPad,
        y1: midY,
        x2: ox + xPad + uw,
        y2: midY,
        stroke: hexToRgba(config.artColor, config.artOpacity * 0.45),
        strokeWidth: Math.max(0.6, 0.8 * scale),
      });
    }
  } else {
    const midY = oy + h * 0.5;
    const xPad = w * 0.08;
    const uw = w - xPad * 2;
    const slot = uw / bars;
    const barW = Math.max(1, slot * (1 - gapFrac));
    if (config.artToggle) {
      prims.push({
        kind: 'line',
        x1: ox + xPad,
        y1: midY,
        x2: ox + xPad + uw,
        y2: midY,
        stroke: hexToRgba(config.artColor, config.artOpacity * 0.3),
        strokeWidth: Math.max(0.6, 0.8 * scale),
      });
    }
    for (let i = 0; i < bars; i++) {
      const t = i / Math.max(1, bars - 1);
      const a = Math.max(2 * scale, sampleAmp(t) * maxAmp);
      const x = ox + xPad + i * slot + (slot - barW) / 2;
      prims.push({
        kind: 'rect',
        x,
        y: midY - a,
        w: barW,
        h: a * 2,
        fill: mixColor(config.artAccent, config.artColor, sampleAmp(t), config.artOpacity),
      });
    }
  }

  return prims;
}

// ---------------------------------------------------------------------------
// 9. GUILLOCHÉ (Hypotrochoid / Banknote Rosette Engraving)
// ---------------------------------------------------------------------------
function buildGuilloche(
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): Primitive[] {
  const prims: Primitive[] = [];
  const cx = ox + w * 0.5;
  const cy = oy + h * 0.5;
  const loops = Math.round(6 + (config.artDensity / 100) * 34);
  const baseR = Math.min(w, h) * 0.34 * config.artScale;
  const lw = Math.max(0.45, config.artLineWidth * 0.72 * scale);
  const petals = Math.max(3, Math.round(3 + (config.artDetail / 100) * 18));
  const phaseDrift = (config.artSpacing / 100) * 0.14;
  const inner = 0.25 + (config.artSecondary / 100) * 0.65;

  if (config.artVariant === 1) {
    // Banknote horizontal wave ribbon
    const ribbonH = h * 0.26 * config.artScale;
    const steps = 180;
    for (let l = 0; l < loops; l++) {
      const lt = l / Math.max(1, loops - 1);
      const pts: Vec2[] = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = ox + u * w;
        const y =
          cy +
          Math.sin(u * Math.PI * 2 * (petals * 0.5) + l * phaseDrift * 4) * ribbonH * (0.4 + 0.6 * inner) +
          Math.cos(u * Math.PI * 2 * 2 - l * phaseDrift * 2) * ribbonH * 0.35;
        pts.push({ x, y });
      }
      prims.push({
        kind: 'path',
        d: pts,
        stroke: mixColor(config.artAccent, config.artColor, lt, config.artOpacity * (0.35 + 0.55 * (1 - Math.abs(lt - 0.5) * 1.4))),
        strokeWidth: lw,
      });
    }
  } else {
    const segs = 220;
    for (let l = 0; l < loops; l++) {
      const lt = l / Math.max(1, loops - 1);
      const rot = l * phaseDrift;
      const rMod = baseR * (0.55 + lt * 0.45);
      const pts: Vec2[] = [];

      for (let i = 0; i <= segs; i++) {
        const theta = (i / segs) * Math.PI * 2;
        const r =
          rMod +
          Math.sin(theta * petals + rot * 6) * baseR * 0.14 * inner +
          (config.artVariant === 2 ? Math.cos(theta * (petals - 2) - rot * 4) * baseR * 0.08 : 0);
        pts.push({
          x: cx + Math.cos(theta + rot) * r,
          y: cy + Math.sin(theta + rot) * r * (config.artVariant === 2 ? 0.72 : 1),
        });
      }

      prims.push({
        kind: 'path',
        d: pts,
        closed: true,
        stroke: mixColor(config.artAccent, config.artColor, lt, config.artOpacity * (0.28 + 0.62 * lt)),
        strokeWidth: lw,
      });
    }

    if (config.artToggle) {
      prims.push({
        kind: 'circle',
        cx,
        cy,
        r: baseR * 1.18,
        stroke: hexToRgba(config.artColor, config.artOpacity * 0.45),
        strokeWidth: Math.max(0.75, 1.1 * scale),
      });
      prims.push({
        kind: 'circle',
        cx,
        cy,
        r: baseR * 0.35 * inner,
        stroke: hexToRgba(config.artColor, config.artOpacity * 0.35),
        strokeWidth: Math.max(0.6, 0.85 * scale),
      });
    }
  }

  return prims;
}

// ---------------------------------------------------------------------------
// 10. ISOMETRIC BLOCKS (Brutalist 3-Tone Architectural Columns)
// ---------------------------------------------------------------------------
function buildBlocks(
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): Primitive[] {
  const prims: Primitive[] = [];
  const rand = mulberry32(config.artSeed);
  const noise = new Noise2D(config.artSeed + 91);
  const gridN = Math.round(5 + (config.artDensity / 100) * 14);
  const tileW = Math.min(w, h) * 0.14 * config.artScale * (10 / gridN);
  const tileH = tileW * 0.5;
  const gap = 1 - (config.artSpacing / 100) * 0.42;
  const maxElev = tileW * (0.8 + (config.artDetail / 100) * 3.8);
  const contrast = 0.2 + (config.artSecondary / 100) * 0.7;
  const lw = Math.max(0.5, config.artLineWidth * 0.65 * scale);
  const cx = ox + w * 0.5;
  const cy = oy + h * 0.58;

  const topCol = mixColor(config.bgColor, config.artColor, clamp01(0.5 + contrast * 0.48), config.artOpacity);
  const leftCol = mixColor(config.bgColor, config.artAccent, clamp01(0.32 + contrast * 0.2), config.artOpacity);
  const rightCol = mixColor(config.bgColor, config.bgColor, 0, config.artOpacity);
  const rightShade = mixColor('#000000', config.artAccent, 0.16, config.artOpacity);
  const wire = config.artToggle ? hexToRgba(config.artColor, config.artOpacity * 0.5) : undefined;

  // Painter's algorithm back-to-front
  for (let gx = 0; gx < gridN; gx++) {
    for (let gy = 0; gy < gridN; gy++) {
      const i = gx - gridN / 2 + 0.5;
      const j = gy - gridN / 2 + 0.5;
      let elev: number;

      if (config.artVariant === 1) {
        // Stepped pyramid
        const dist = Math.max(Math.abs(i), Math.abs(j)) / (gridN * 0.5);
        elev = maxElev * Math.max(0.08, 1 - dist * 0.92);
      } else if (config.artVariant === 2) {
        // Skyline silhouette clusters
        const n = Math.max(0, 0.4 + noise.fbm(gx * 0.42, gy * 0.42, 3));
        elev = Math.pow(n, 1.8) * maxElev * 1.4;
        if (rand() > 0.85) elev *= 0.25;
      } else {
        // Organic monolith field
        const n = 0.5 + noise.fbm(gx * 0.35, gy * 0.35, 3) * 0.9;
        elev = Math.max(tileW * 0.12, clamp01(n) * maxElev);
      }

      const sx = cx + (i - j) * tileW;
      const sy = cy + (i + j) * tileH;
      const hw = tileW * gap;
      const hh = tileH * gap;

      // Top face
      const topPts: Vec2[] = [
        { x: sx, y: sy - hh - elev },
        { x: sx + hw, y: sy - elev },
        { x: sx, y: sy + hh - elev },
        { x: sx - hw, y: sy - elev },
      ];
      // Left face
      const leftPts: Vec2[] = [
        { x: sx - hw, y: sy - elev },
        { x: sx, y: sy + hh - elev },
        { x: sx, y: sy + hh + elev * 0.45 },
        { x: sx - hw, y: sy + elev * 0.45 },
      ];
      // Right face
      const rightPts: Vec2[] = [
        { x: sx + hw, y: sy - elev },
        { x: sx, y: sy + hh - elev },
        { x: sx, y: sy + hh + elev * 0.45 },
        { x: sx + hw, y: sy + elev * 0.45 },
      ];

      prims.push({ kind: 'path', d: leftPts, closed: true, fill: leftCol, stroke: wire, strokeWidth: lw });
      prims.push({
        kind: 'path',
        d: rightPts,
        closed: true,
        fill: hexLuminance(config.bgColor) > 0.45 ? mixColor(config.bgColor, config.artAccent, 0.5, config.artOpacity) : rightShade || rightCol,
        stroke: wire,
        strokeWidth: lw,
      });
      prims.push({ kind: 'path', d: topPts, closed: true, fill: topCol, stroke: wire, strokeWidth: lw });
    }
  }

  return prims;
}

// ---------------------------------------------------------------------------
// Unified dispatcher + cache
// ---------------------------------------------------------------------------
const artCache = new Map<string, Primitive[]>();
const MAX_ART_CACHE = 12;

export function getArtPrimitives(
  mode: ArtMode,
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): Primitive[] {
  const key = [
    mode,
    Math.round(ox),
    Math.round(oy),
    Math.round(w),
    Math.round(h),
    scale.toFixed(3),
    config.artSeed,
    config.artColor,
    config.artAccent,
    config.bgColor,
    config.artOpacity.toFixed(2),
    config.artLineWidth.toFixed(2),
    config.artDensity,
    config.artScale.toFixed(2),
    config.artDetail,
    config.artVariant,
    config.artSpacing,
    config.artSecondary,
    config.artToggle ? 1 : 0,
  ].join('|');

  const cached = artCache.get(key);
  if (cached) return cached;

  let result: Primitive[];
  switch (mode) {
    case 'ridgeline':
      result = buildRidgeline(config, ox, oy, w, h, scale);
      break;
    case 'flow':
      result = buildFlowField(config, ox, oy, w, h, scale);
      break;
    case 'mesh':
      result = buildMesh(config, ox, oy, w, h, scale);
      break;
    case 'moire':
      result = buildMoire(config, ox, oy, w, h, scale);
      break;
    case 'bauhaus':
      result = buildBauhaus(config, ox, oy, w, h, scale);
      break;
    case 'halftone':
      result = buildHalftone(config, ox, oy, w, h, scale);
      break;
    case 'starchart':
      result = buildStarChart(config, ox, oy, w, h, scale);
      break;
    case 'soundwave':
      result = buildSoundwave(config, ox, oy, w, h, scale);
      break;
    case 'guilloche':
      result = buildGuilloche(config, ox, oy, w, h, scale);
      break;
    case 'blocks':
      result = buildBlocks(config, ox, oy, w, h, scale);
      break;
  }

  if (artCache.size >= MAX_ART_CACHE) {
    const firstKey = artCache.keys().next().value;
    if (firstKey !== undefined) artCache.delete(firstKey);
  }
  artCache.set(key, result);
  return result;
}

export function renderArtToCanvas(
  ctx: CanvasRenderingContext2D,
  mode: ArtMode,
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): void {
  const prims = getArtPrimitives(mode, config, ox, oy, w, h, scale);

  ctx.save();
  ctx.beginPath();
  ctx.rect(ox, oy, w, h);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const p of prims) {
    switch (p.kind) {
      case 'path': {
        if (p.d.length < 2) break;
        ctx.beginPath();
        ctx.moveTo(p.d[0].x, p.d[0].y);
        for (let i = 1; i < p.d.length; i++) {
          ctx.lineTo(p.d[i].x, p.d[i].y);
        }
        if (p.closed) ctx.closePath();
        if (p.fill) {
          ctx.fillStyle = p.fill;
          ctx.fill();
        }
        if (p.stroke) {
          ctx.strokeStyle = p.stroke;
          ctx.lineWidth = p.strokeWidth ?? 1;
          ctx.setLineDash(p.dash ?? []);
          ctx.stroke();
          if (p.dash) ctx.setLineDash([]);
        }
        break;
      }
      case 'line': {
        ctx.beginPath();
        ctx.moveTo(p.x1, p.y1);
        ctx.lineTo(p.x2, p.y2);
        ctx.strokeStyle = p.stroke;
        ctx.lineWidth = p.strokeWidth;
        ctx.setLineDash(p.dash ?? []);
        ctx.stroke();
        if (p.dash) ctx.setLineDash([]);
        break;
      }
      case 'circle': {
        ctx.beginPath();
        ctx.arc(p.cx, p.cy, Math.max(0.1, p.r), 0, Math.PI * 2);
        if (p.fill) {
          ctx.fillStyle = p.fill;
          ctx.fill();
        }
        if (p.stroke) {
          ctx.strokeStyle = p.stroke;
          ctx.lineWidth = p.strokeWidth ?? 1;
          ctx.setLineDash(p.dash ?? []);
          ctx.stroke();
          if (p.dash) ctx.setLineDash([]);
        }
        break;
      }
      case 'arc': {
        ctx.beginPath();
        if (p.closeToCenter) ctx.moveTo(p.cx, p.cy);
        ctx.arc(p.cx, p.cy, Math.max(0.1, p.r), p.startAngle, p.endAngle);
        if (p.closeToCenter) ctx.closePath();
        if (p.fill) {
          ctx.fillStyle = p.fill;
          ctx.fill();
        }
        if (p.stroke) {
          ctx.strokeStyle = p.stroke;
          ctx.lineWidth = p.strokeWidth ?? 1;
          ctx.stroke();
        }
        break;
      }
      case 'rect': {
        if (p.fill) {
          ctx.fillStyle = p.fill;
          ctx.fillRect(p.x, p.y, p.w, p.h);
        }
        if (p.stroke) {
          ctx.strokeStyle = p.stroke;
          ctx.lineWidth = p.strokeWidth ?? 1;
          ctx.strokeRect(p.x, p.y, p.w, p.h);
        }
        break;
      }
      case 'text': {
        ctx.font = `400 ${p.fontSize}px "JetBrains Mono", monospace`;
        ctx.fillStyle = p.color;
        ctx.textAlign = p.align ?? 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.text, p.x, p.y);
        break;
      }
    }
  }

  ctx.restore();

  if (config.artFramed) {
    ctx.save();
    ctx.lineWidth = Math.max(0.75, 1.15 * scale);
    ctx.strokeStyle = hexToRgba(config.artColor, Math.min(1, config.artOpacity * 0.65));
    ctx.strokeRect(ox, oy, w, h);
    ctx.restore();
  }
}

export function renderArtToSvg(
  mode: ArtMode,
  config: WallpaperConfig,
  ox: number,
  oy: number,
  w: number,
  h: number,
  scale: number
): string {
  const prims = getArtPrimitives(mode, config, ox, oy, w, h, scale);
  const els: string[] = [];

  for (const p of prims) {
    switch (p.kind) {
      case 'path': {
        if (p.d.length < 2) break;
        const d =
          p.d
            .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
            .join(' ') + (p.closed ? ' Z' : '');
        const fill = p.fill ? escapeXml(p.fill) : 'none';
        const stroke = p.stroke
          ? ` stroke="${escapeXml(p.stroke)}" stroke-width="${(p.strokeWidth ?? 1).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"` +
            (p.dash ? ` stroke-dasharray="${p.dash.map((v) => v.toFixed(1)).join(' ')}"` : '')
          : ' stroke="none"';
        els.push(`<path d="${d}" fill="${fill}"${stroke} />`);
        break;
      }
      case 'line': {
        const dash = p.dash ? ` stroke-dasharray="${p.dash.map((v) => v.toFixed(1)).join(' ')}"` : '';
        els.push(
          `<line x1="${p.x1.toFixed(2)}" y1="${p.y1.toFixed(2)}" x2="${p.x2.toFixed(2)}" y2="${p.y2.toFixed(2)}" stroke="${escapeXml(p.stroke)}" stroke-width="${p.strokeWidth.toFixed(2)}" stroke-linecap="round"${dash} />`
        );
        break;
      }
      case 'circle': {
        const fill = p.fill ? escapeXml(p.fill) : 'none';
        const stroke = p.stroke
          ? ` stroke="${escapeXml(p.stroke)}" stroke-width="${(p.strokeWidth ?? 1).toFixed(2)}"`
          : ' stroke="none"';
        els.push(`<circle cx="${p.cx.toFixed(2)}" cy="${p.cy.toFixed(2)}" r="${Math.max(0.1, p.r).toFixed(2)}" fill="${fill}"${stroke} />`);
        break;
      }
      case 'arc': {
        const x1 = p.cx + Math.cos(p.startAngle) * p.r;
        const y1 = p.cy + Math.sin(p.startAngle) * p.r;
        const x2 = p.cx + Math.cos(p.endAngle) * p.r;
        const y2 = p.cy + Math.sin(p.endAngle) * p.r;
        const large = Math.abs(p.endAngle - p.startAngle) > Math.PI ? 1 : 0;
        const d = p.closeToCenter
          ? `M ${p.cx.toFixed(2)} ${p.cy.toFixed(2)} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${p.r.toFixed(2)} ${p.r.toFixed(2)} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`
          : `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${p.r.toFixed(2)} ${p.r.toFixed(2)} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
        const fill = p.fill ? escapeXml(p.fill) : 'none';
        const stroke = p.stroke
          ? ` stroke="${escapeXml(p.stroke)}" stroke-width="${(p.strokeWidth ?? 1).toFixed(2)}"`
          : ' stroke="none"';
        els.push(`<path d="${d}" fill="${fill}"${stroke} />`);
        break;
      }
      case 'rect': {
        const fill = p.fill ? escapeXml(p.fill) : 'none';
        const stroke = p.stroke
          ? ` stroke="${escapeXml(p.stroke)}" stroke-width="${(p.strokeWidth ?? 1).toFixed(2)}"`
          : ' stroke="none"';
        els.push(`<rect x="${p.x.toFixed(2)}" y="${p.y.toFixed(2)}" width="${p.w.toFixed(2)}" height="${p.h.toFixed(2)}" fill="${fill}"${stroke} />`);
        break;
      }
      case 'text': {
        const anchor = p.align === 'left' ? 'start' : p.align === 'right' ? 'end' : 'middle';
        els.push(
          `<text x="${p.x.toFixed(2)}" y="${p.y.toFixed(2)}" text-anchor="${anchor}" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-size="${p.fontSize}" fill="${escapeXml(p.color)}">${escapeXml(p.text)}</text>`
        );
        break;
      }
    }
  }

  const clipAttr = config.artFramed ? ` clip-path="url(#grid-clip)"` : '';
  const frameRect = config.artFramed
    ? `<rect x="${ox.toFixed(2)}" y="${oy.toFixed(2)}" width="${w.toFixed(2)}" height="${h.toFixed(2)}" fill="none" stroke="${hexToRgba(config.artColor, Math.min(1, config.artOpacity * 0.65))}" stroke-width="${Math.max(0.75, 1.15 * scale).toFixed(2)}" />`
    : '';

  return `<g${clipAttr}>${els.join('')}</g>${frameRect}`;
}
