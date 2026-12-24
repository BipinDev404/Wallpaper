export interface Point2D {
  x: number;
  y: number;
}

export interface TopoPolyline {
  points: Point2D[];
  closed: boolean;
}

export interface TopoLevelContours {
  levelIndex: number;
  threshold: number; // normalized 0..1
  polylines: TopoPolyline[];
  fillPolys: Point2D[][]; // crisp marching-squares cell polygons >= threshold
}

export interface TopoGeometryResult {
  nx: number;
  ny: number;
  levels: TopoLevelContours[];
}

export interface TopoParams {
  seed: number;
  levels: number;
  scale: number;
  octaves: number;
  warp: number;
  smoothness: number;
  aspect: number; // width / height
  includeFill: boolean;
}

// Fast deterministic PRNG (Mulberry32)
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

// Seeded 2D Perlin gradient noise (smooth, organic, isotropic)
class Perlin2D {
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
      const angle = rand() * Math.PI * 2;
      this.gx[i] = Math.cos(angle);
      this.gy[i] = Math.sin(angle);
    }
  }

  private fade(t: number): number {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  private dot(hash: number, x: number, y: number): number {
    const idx = hash & 255;
    return this.gx[idx] * x + this.gy[idx] * y;
  }

  noise(x: number, y: number): number {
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

  fbm(x: number, y: number, octaves: number): number {
    let value = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      // Slight rotation between octaves eliminates axial bias
      const rx = freq * (x * 0.8 - y * 0.6);
      const ry = freq * (x * 0.6 + y * 0.8);
      value += amp * this.noise(rx + i * 17.3, ry + i * 31.7);
      norm += amp;
      amp *= 0.48;
      freq *= 2.02;
    }
    return value / norm;
  }
}

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function interp(a: number, b: number, t: number): number {
  const denom = b - a;
  if (Math.abs(denom) < 1e-9) return 0.5;
  return Math.max(0, Math.min(1, (t - a) / denom));
}

function ptKey(x: number, y: number): string {
  return `${Math.round(x * 10000)},${Math.round(y * 10000)}`;
}

/**
 * Chain unordered marching-squares line segments into continuous smooth polylines.
 */
function chainSegments(segments: Segment[]): TopoPolyline[] {
  const adj = new Map<string, number[]>();
  const addAdj = (k: string, idx: number) => {
    const list = adj.get(k);
    if (list) list.push(idx);
    else adj.set(k, [idx]);
  };

  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    addAdj(ptKey(s.x1, s.y1), i);
    addAdj(ptKey(s.x2, s.y2), i);
  }

  const used = new Uint8Array(segments.length);
  const polylines: TopoPolyline[] = [];

  for (let i = 0; i < segments.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const s = segments[i];
    const chain: Point2D[] = [
      { x: s.x1, y: s.y1 },
      { x: s.x2, y: s.y2 },
    ];

    // Extend forward from tail
    while (true) {
      const tail = chain[chain.length - 1];
      const tk = ptKey(tail.x, tail.y);
      const neighbors = adj.get(tk);
      if (!neighbors) break;
      let nextIdx = -1;
      for (const ni of neighbors) {
        if (!used[ni]) {
          nextIdx = ni;
          break;
        }
      }
      if (nextIdx === -1) break;
      used[nextIdx] = 1;
      const ns = segments[nextIdx];
      if (ptKey(ns.x1, ns.y1) === tk) {
        chain.push({ x: ns.x2, y: ns.y2 });
      } else {
        chain.push({ x: ns.x1, y: ns.y1 });
      }
    }

    // Extend backward from head
    while (true) {
      const head = chain[0];
      const hk = ptKey(head.x, head.y);
      const neighbors = adj.get(hk);
      if (!neighbors) break;
      let prevIdx = -1;
      for (const ni of neighbors) {
        if (!used[ni]) {
          prevIdx = ni;
          break;
        }
      }
      if (prevIdx === -1) break;
      used[prevIdx] = 1;
      const ps = segments[prevIdx];
      if (ptKey(ps.x1, ps.y1) === hk) {
        chain.unshift({ x: ps.x2, y: ps.y2 });
      } else {
        chain.unshift({ x: ps.x1, y: ps.y1 });
      }
    }

    const first = chain[0];
    const last = chain[chain.length - 1];
    const closed =
      chain.length > 3 &&
      Math.hypot(first.x - last.x, first.y - last.y) < 0.002;
    if (closed) {
      chain.pop();
    }
    if (chain.length >= 2) {
      polylines.push({ points: chain, closed });
    }
  }

  return polylines;
}

/**
 * Marching-squares cell polygon builder returning filled polygons where field >= threshold.
 */
function buildFillPolygons(
  field: Float32Array,
  nx: number,
  ny: number,
  t: number
): Point2D[][] {
  const polys: Point2D[][] = [];
  const stride = nx + 1;

  for (let j = 0; j < ny; j++) {
    const y0 = j / ny;
    const y1 = (j + 1) / ny;
    for (let i = 0; i < nx; i++) {
      const x0 = i / nx;
      const x1 = (i + 1) / nx;

      const v0 = field[j * stride + i]; // TL
      const v1 = field[j * stride + i + 1]; // TR
      const v2 = field[(j + 1) * stride + i + 1]; // BR
      const v3 = field[(j + 1) * stride + i]; // BL

      const b0 = v0 >= t ? 8 : 0;
      const b1 = v1 >= t ? 4 : 0;
      const b2 = v2 >= t ? 2 : 0;
      const b3 = v3 >= t ? 1 : 0;
      const mask = b0 | b1 | b2 | b3;

      if (mask === 0) continue;
      if (mask === 15) {
        polys.push([
          { x: x0, y: y0 },
          { x: x1, y: y0 },
          { x: x1, y: y1 },
          { x: x0, y: y1 },
        ]);
        continue;
      }

      const tl: Point2D = { x: x0, y: y0 };
      const tr: Point2D = { x: x1, y: y0 };
      const br: Point2D = { x: x1, y: y1 };
      const bl: Point2D = { x: x0, y: y1 };

      const top: Point2D = { x: x0 + interp(v0, v1, t) * (x1 - x0), y: y0 };
      const right: Point2D = { x: x1, y: y0 + interp(v1, v2, t) * (y1 - y0) };
      const bottom: Point2D = { x: x0 + interp(v3, v2, t) * (x1 - x0), y: y1 };
      const left: Point2D = { x: x0, y: y0 + interp(v0, v3, t) * (y1 - y0) };

      const center = (v0 + v1 + v2 + v3) * 0.25;

      switch (mask) {
        case 1:
          polys.push([left, bottom, bl]);
          break;
        case 2:
          polys.push([right, br, bottom]);
          break;
        case 3:
          polys.push([left, right, br, bl]);
          break;
        case 4:
          polys.push([top, tr, right]);
          break;
        case 5:
          if (center >= t) {
            polys.push([top, tr, right, bottom, bl, left]);
          } else {
            polys.push([top, tr, right]);
            polys.push([left, bottom, bl]);
          }
          break;
        case 6:
          polys.push([top, tr, br, bottom]);
          break;
        case 7:
          polys.push([top, tr, br, bl, left]);
          break;
        case 8:
          polys.push([tl, top, left]);
          break;
        case 9:
          polys.push([tl, top, bottom, bl]);
          break;
        case 10:
          if (center >= t) {
            polys.push([tl, top, right, br, bottom, left]);
          } else {
            polys.push([tl, top, left]);
            polys.push([right, br, bottom]);
          }
          break;
        case 11:
          polys.push([tl, top, right, br, bl]);
          break;
        case 12:
          polys.push([tl, tr, right, left]);
          break;
        case 13:
          polys.push([tl, tr, right, bottom, bl]);
          break;
        case 14:
          polys.push([tl, tr, br, bottom, left]);
          break;
      }
    }
  }
  return polys;
}

// Small bounded LRU cache so live styling edits (color/opacity/quote/width) re-render instantly
const topoCache = new Map<string, TopoGeometryResult>();
const MAX_CACHE = 8;

export function generateTopoContours(params: TopoParams): TopoGeometryResult {
  const aspectBucket = Math.round(params.aspect * 100) / 100;
  const key = [
    params.seed,
    params.levels,
    params.scale.toFixed(2),
    params.octaves,
    params.warp.toFixed(2),
    params.smoothness,
    aspectBucket,
    params.includeFill ? 1 : 0,
  ].join('|');

  const cached = topoCache.get(key);
  if (cached) return cached;

  const base = Math.max(36, Math.min(130, Math.round(params.smoothness)));
  const nx = params.aspect >= 1 ? base : Math.max(28, Math.round(base * params.aspect));
  const ny = params.aspect >= 1 ? Math.max(28, Math.round(base / params.aspect)) : base;

  const perlin = new Perlin2D(params.seed);
  const stride = nx + 1;
  const field = new Float32Array((nx + 1) * (ny + 1));

  // Normalize domain scale by short edge so shapes never stretch across desktop/phone/tablet
  const scaleX = params.aspect >= 1 ? params.scale * 2.15 * params.aspect : params.scale * 2.15;
  const scaleY = params.aspect >= 1 ? params.scale * 2.15 : (params.scale * 2.15) / params.aspect;

  let minV = Infinity;
  let maxV = -Infinity;

  for (let j = 0; j <= ny; j++) {
    const v = j / ny;
    for (let i = 0; i <= nx; i++) {
      const u = i / nx;
      const sx = u * scaleX;
      const sy = v * scaleY;

      let val: number;
      if (params.warp > 0.01) {
        const wx = perlin.fbm(sx + 5.2, sy + 1.3, Math.min(2, params.octaves));
        const wy = perlin.fbm(sx + 1.7 + 4.3, sy + 9.2 + 2.8, Math.min(2, params.octaves));
        val = perlin.fbm(sx + params.warp * wx, sy + params.warp * wy, params.octaves);
      } else {
        val = perlin.fbm(sx, sy, params.octaves);
      }

      field[j * stride + i] = val;
      if (val < minV) minV = val;
      if (val > maxV) maxV = val;
    }
  }

  const range = Math.max(1e-5, maxV - minV);
  for (let k = 0; k < field.length; k++) {
    field[k] = (field[k] - minV) / range;
  }

  // Extract contours across evenly spaced elevation thresholds
  const count = Math.max(3, Math.min(28, Math.round(params.levels)));
  const levels: TopoLevelContours[] = [];

  for (let li = 0; li < count; li++) {
    const t = (li + 0.5) / count;
    const segments: Segment[] = [];

    for (let j = 0; j < ny; j++) {
      const y0 = j / ny;
      const y1 = (j + 1) / ny;
      for (let i = 0; i < nx; i++) {
        const x0 = i / nx;
        const x1 = (i + 1) / nx;

        const v0 = field[j * stride + i];
        const v1 = field[j * stride + i + 1];
        const v2 = field[(j + 1) * stride + i + 1];
        const v3 = field[(j + 1) * stride + i];

        const mask =
          (v0 >= t ? 8 : 0) |
          (v1 >= t ? 4 : 0) |
          (v2 >= t ? 2 : 0) |
          (v3 >= t ? 1 : 0);

        if (mask === 0 || mask === 15) continue;

        const top = () => ({ x: x0 + interp(v0, v1, t) * (x1 - x0), y: y0 });
        const right = () => ({ x: x1, y: y0 + interp(v1, v2, t) * (y1 - y0) });
        const bottom = () => ({ x: x0 + interp(v3, v2, t) * (x1 - x0), y: y1 });
        const left = () => ({ x: x0, y: y0 + interp(v0, v3, t) * (y1 - y0) });

        const add = (a: Point2D, b: Point2D) => {
          segments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
        };

        const center = (v0 + v1 + v2 + v3) * 0.25;

        switch (mask) {
          case 1:
          case 14:
            add(left(), bottom());
            break;
          case 2:
          case 13:
            add(bottom(), right());
            break;
          case 3:
          case 12:
            add(left(), right());
            break;
          case 4:
          case 11:
            add(top(), right());
            break;
          case 5:
            if (center >= t) {
              add(top(), left());
              add(bottom(), right());
            } else {
              add(top(), right());
              add(left(), bottom());
            }
            break;
          case 6:
          case 9:
            add(top(), bottom());
            break;
          case 7:
          case 8:
            add(top(), left());
            break;
          case 10:
            if (center >= t) {
              add(top(), right());
              add(left(), bottom());
            } else {
              add(top(), left());
              add(bottom(), right());
            }
            break;
        }
      }
    }

    levels.push({
      levelIndex: li,
      threshold: t,
      polylines: chainSegments(segments),
      fillPolys: params.includeFill ? buildFillPolygons(field, nx, ny, t) : [],
    });
  }

  const result: TopoGeometryResult = { nx, ny, levels };
  if (topoCache.size >= MAX_CACHE) {
    const oldest = topoCache.keys().next().value;
    if (oldest !== undefined) topoCache.delete(oldest);
  }
  topoCache.set(key, result);
  return result;
}

/**
 * Trace a polyline using smooth quadratic midpoint Bézier curves onto a Canvas 2D context.
 */
export function traceSmoothPolylineCanvas(
  ctx: CanvasRenderingContext2D,
  poly: TopoPolyline,
  ox: number,
  oy: number,
  w: number,
  h: number
): void {
  const pts = poly.points;
  const n = pts.length;
  if (n < 2) return;

  if (n === 2) {
    ctx.moveTo(ox + pts[0].x * w, oy + pts[0].y * h);
    ctx.lineTo(ox + pts[1].x * w, oy + pts[1].y * h);
    return;
  }

  if (poly.closed) {
    const last = pts[n - 1];
    const first = pts[0];
    ctx.moveTo(ox + ((last.x + first.x) * 0.5) * w, oy + ((last.y + first.y) * 0.5) * h);
    for (let i = 0; i < n; i++) {
      const curr = pts[i];
      const next = pts[(i + 1) % n];
      ctx.quadraticCurveTo(
        ox + curr.x * w,
        oy + curr.y * h,
        ox + ((curr.x + next.x) * 0.5) * w,
        oy + ((curr.y + next.y) * 0.5) * h
      );
    }
    ctx.closePath();
  } else {
    ctx.moveTo(ox + pts[0].x * w, oy + pts[0].y * h);
    for (let i = 1; i < n - 1; i++) {
      const curr = pts[i];
      const next = pts[i + 1];
      ctx.quadraticCurveTo(
        ox + curr.x * w,
        oy + curr.y * h,
        ox + ((curr.x + next.x) * 0.5) * w,
        oy + ((curr.y + next.y) * 0.5) * h
      );
    }
    const end = pts[n - 1];
    ctx.lineTo(ox + end.x * w, oy + end.y * h);
  }
}

/**
 * Convert a polyline to a smooth quadratic Bézier SVG path `d` string.
 */
export function polyToSvgPath(
  poly: TopoPolyline,
  ox: number,
  oy: number,
  w: number,
  h: number
): string {
  const pts = poly.points;
  const n = pts.length;
  if (n < 2) return '';

  const fx = (x: number) => (ox + x * w).toFixed(2);
  const fy = (y: number) => (oy + y * h).toFixed(2);

  if (n === 2) {
    return `M ${fx(pts[0].x)} ${fy(pts[0].y)} L ${fx(pts[1].x)} ${fy(pts[1].y)}`;
  }

  const cmds: string[] = [];
  if (poly.closed) {
    const last = pts[n - 1];
    const first = pts[0];
    cmds.push(`M ${fx((last.x + first.x) * 0.5)} ${fy((last.y + first.y) * 0.5)}`);
    for (let i = 0; i < n; i++) {
      const curr = pts[i];
      const next = pts[(i + 1) % n];
      cmds.push(
        `Q ${fx(curr.x)} ${fy(curr.y)} ${fx((curr.x + next.x) * 0.5)} ${fy((curr.y + next.y) * 0.5)}`
      );
    }
    cmds.push('Z');
  } else {
    cmds.push(`M ${fx(pts[0].x)} ${fy(pts[0].y)}`);
    for (let i = 1; i < n - 1; i++) {
      const curr = pts[i];
      const next = pts[i + 1];
      cmds.push(
        `Q ${fx(curr.x)} ${fy(curr.y)} ${fx((curr.x + next.x) * 0.5)} ${fy((curr.y + next.y) * 0.5)}`
      );
    }
    cmds.push(`L ${fx(pts[n - 1].x)} ${fy(pts[n - 1].y)}`);
  }
  return cmds.join(' ');
}
