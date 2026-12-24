import { isArtMode, QUOTE_FONTS, WallpaperConfig } from '../types/wallpaper';
import {
  computeAngleLines,
  computeGoldenSpiral,
  computeGridMetrics,
  computeIsometricLines,
  computeQuarterCircles,
  getGradientEndpoints,
  hexLuminance,
  hexToRgba,
} from './wallpaperMath';
import {
  generateTopoContours,
  traceSmoothPolylineCanvas,
} from './topoEngine';
import { renderArtToCanvas } from './artEngines';

let cachedGrainCanvas: HTMLCanvasElement | null = null;

function getGrainTile(): HTMLCanvasElement {
  if (cachedGrainCanvas) return cachedGrainCanvas;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const img = ctx.createImageData(size, size);
  const data = img.data;
  // Deterministic PRNG for consistent, pleasing analog grain
  let seed = 42197;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < data.length; i += 4) {
    const v = Math.floor(rand() * 255);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  cachedGrainCanvas = canvas;
  return canvas;
}

export function getFontStack(fontId: WallpaperConfig['quoteFont']): string {
  return QUOTE_FONTS.find((f) => f.id === fontId)?.stack ?? '"Lora", Georgia, serif';
}

export async function ensureQuoteFontLoaded(config: WallpaperConfig): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    const style = config.quoteItalic ? 'italic' : 'normal';
    const tasks: Promise<unknown>[] = [
      document.fonts.ready,
      document.fonts.load(`400 16px "JetBrains Mono"`),
    ];
    if (config.quoteEnabled) {
      tasks.push(document.fonts.load(`${style} 400 48px "${config.quoteFont}"`));
      tasks.push(document.fonts.load(`400 48px "${config.quoteFont}"`));
    }
    await Promise.allSettled(tasks);
  } catch {
    // Graceful fallback if browser restricts font loading API
  }
}

export function drawWallpaperToCanvas(
  canvas: HTMLCanvasElement,
  config: WallpaperConfig,
  renderScale = 1
): void {
  const targetW = Math.max(1, Math.round(config.width * renderScale));
  const targetH = Math.max(1, Math.round(config.height * renderScale));
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(renderScale, renderScale);

  const m = computeGridMetrics(config);
  const { width, height, left, top, right, bottom, cell, cols, rows, gridW, gridH, scale, thickness } = m;
  const isLightBg = hexLuminance(config.bgColor) > 0.45;

  // 1. Background fill (solid or linear gradient)
  if (config.bgMode === 'gradient') {
    const pts = getGradientEndpoints(width, height, config.bgGradientAngle);
    const grad = ctx.createLinearGradient(pts.x1, pts.y1, pts.x2, pts.y2);
    grad.addColorStop(0, config.bgColor);
    grad.addColorStop(1, config.bgGradientColor);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = config.bgColor;
  }
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient center illumination for tactile surface depth
  if (config.vignetteStrength > 0) {
    const glowGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      Math.min(width, height) * 0.05,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    if (isLightBg) {
      glowGrad.addColorStop(0, `rgba(255,255,255,${(0.18 * config.vignetteStrength).toFixed(3)})`);
      glowGrad.addColorStop(1, `rgba(40,32,22,${(0.28 * config.vignetteStrength).toFixed(3)})`);
    } else {
      glowGrad.addColorStop(0, `rgba(255,255,255,${(0.06 * config.vignetteStrength).toFixed(3)})`);
      glowGrad.addColorStop(1, `rgba(0,0,0,${(0.55 * config.vignetteStrength).toFixed(3)})`);
    }
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, width, height);
  }

  const showMat = config.mode === 'mat' || config.mode === 'both';
  const showTopo = config.mode === 'topo' || config.mode === 'both';

  // 1a. Unified procedural art engines (Ridgeline, Flow, Mesh, Moiré, Bauhaus, Halftone, Star Chart, Soundwave, Guilloché, Blocks)
  if (isArtMode(config.mode) && config.artOpacity > 0) {
    const ox = config.artFramed ? left : 0;
    const oy = config.artFramed ? top : 0;
    const aw = config.artFramed ? gridW : width;
    const ah = config.artFramed ? gridH : height;
    renderArtToCanvas(ctx, config.mode, config, ox, oy, aw, ah, scale);
  }

  // 1b. Procedural topographic contour lines / isobands
  if (showTopo && config.topoOpacity > 0) {
    const framed = config.topoFrame === 'framed';
    const ox = framed ? left : 0;
    const oy = framed ? top : 0;
    const tw = framed ? gridW : width;
    const th = framed ? gridH : height;
    const includeFill = config.topoStyle === 'filled' || config.topoStyle === 'both';
    const drawLines = config.topoStyle === 'lines' || config.topoStyle === 'both';

    const topo = generateTopoContours({
      seed: config.topoSeed,
      levels: config.topoLevels,
      scale: config.topoScale,
      octaves: config.topoOctaves,
      warp: config.topoWarp,
      smoothness: config.topoSmoothness,
      aspect: tw / Math.max(1, th),
      includeFill,
    });

    ctx.save();
    if (framed) {
      ctx.beginPath();
      ctx.rect(ox, oy, tw, th);
      ctx.clip();
    }

    const totalLevels = Math.max(1, topo.levels.length);

    // Optional filled elevation terraces
    if (includeFill) {
      for (const lvl of topo.levels) {
        if (lvl.fillPolys.length === 0) continue;
        const elev = lvl.levelIndex / Math.max(1, totalLevels - 1);
        const alpha =
          config.topoOpacity * (0.04 + elev * 0.16 * (0.4 + 0.6 * config.topoElevationShading));
        const fillCol = hexToRgba(config.topoColor, alpha);
        ctx.beginPath();
        for (const poly of lvl.fillPolys) {
          ctx.moveTo(ox + poly[0].x * tw, oy + poly[0].y * th);
          for (let p = 1; p < poly.length; p++) {
            ctx.lineTo(ox + poly[p].x * tw, oy + poly[p].y * th);
          }
          ctx.closePath();
        }
        ctx.fillStyle = fillCol;
        ctx.fill();
      }
    }

    // Smooth contour strokes with optional major index emphasis & elevation shading
    if (drawLines) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const baseLw = Math.max(0.5, config.topoLineWidth * scale);
      const dashPat = [Math.max(4, 7 * scale), Math.max(3, 6 * scale)];

      for (const lvl of topo.levels) {
        if (lvl.polylines.length === 0) continue;
        const isIndex =
          config.topoIndexEvery > 0 && (lvl.levelIndex + 1) % config.topoIndexEvery === 0;
        const elev = lvl.levelIndex / Math.max(1, totalLevels - 1);
        const shadeFactor =
          1 - config.topoElevationShading + config.topoElevationShading * (0.42 + 0.58 * elev);

        const alpha = Math.min(
          1,
          config.topoOpacity * shadeFactor * (isIndex ? 1.0 : config.topoIndexEvery > 0 ? 0.58 : 0.85)
        );

        ctx.save();
        ctx.strokeStyle = hexToRgba(config.topoColor, alpha);
        ctx.lineWidth = isIndex ? baseLw * config.topoIndexMultiplier : baseLw;
        if (config.topoDash === 'dashed' && !isIndex) {
          ctx.setLineDash(dashPat);
        }
        ctx.beginPath();
        for (const poly of lvl.polylines) {
          traceSmoothPolylineCanvas(ctx, poly, ox, oy, tw, th);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // Soft radial edge fade over contours
    if (config.topoEdgeFade > 0) {
      const fadeGrad = ctx.createRadialGradient(
        ox + tw * 0.5,
        oy + th * 0.5,
        Math.min(tw, th) * (0.45 - 0.25 * config.topoEdgeFade),
        ox + tw * 0.5,
        oy + th * 0.5,
        Math.max(tw, th) * 0.65
      );
      fadeGrad.addColorStop(0, hexToRgba(config.bgColor, 0));
      fadeGrad.addColorStop(1, hexToRgba(config.bgColor, Math.min(1, config.topoEdgeFade * 0.96)));
      ctx.fillStyle = fadeGrad;
      ctx.fillRect(ox, oy, tw, th);
    }

    ctx.restore();

    // Crisp frame border when in framed topo-only mode
    if (framed && !showMat) {
      ctx.save();
      ctx.lineWidth = Math.max(0.75, 1.15 * scale);
      ctx.strokeStyle = hexToRgba(config.topoColor, Math.min(1, config.topoOpacity * 0.65));
      ctx.strokeRect(ox, oy, tw, th);
      ctx.restore();
    }
  }

  // 2. Cutting mat grid (clipped strictly to grid bounds)
  const inkBase = config.gridColor;
  if (showMat && config.gridEnabled && config.gridOpacity > 0) {
    ctx.save();
    // Minor lines
    const minorColor = hexToRgba(inkBase, config.gridOpacity * 0.65);
    const majorColor = hexToRgba(inkBase, Math.min(1, config.gridOpacity * 1.15));

    ctx.lineWidth = thickness;
    ctx.beginPath();
    for (let i = 1; i < cols; i++) {
      if (i % 5 === 0) continue;
      const x = left + i * cell;
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
    for (let j = 1; j < rows; j++) {
      if (j % 5 === 0) continue;
      const y = top + j * cell;
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.strokeStyle = minorColor;
    ctx.stroke();

    // Major lines every 5 units
    ctx.lineWidth = thickness * 1.15;
    ctx.beginPath();
    for (let i = 5; i < cols; i += 5) {
      const x = left + i * cell;
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
    }
    for (let j = 5; j < rows; j += 5) {
      const y = top + j * cell;
      ctx.moveTo(left, y);
      ctx.lineTo(right, y);
    }
    ctx.strokeStyle = majorColor;
    ctx.stroke();

    // Outer frame border
    ctx.lineWidth = Math.max(thickness, 1.25 * scale);
    ctx.strokeStyle = hexToRgba(inkBase, Math.min(1, config.gridOpacity * 1.45));
    ctx.strokeRect(left, top, gridW, gridH);
    ctx.restore();
  } else if (showMat && config.rulerStyle !== 'none') {
    // Still render a whisper-thin mat frame so rulers align to a crisp perimeter
    ctx.save();
    ctx.lineWidth = Math.max(0.75 * scale, 0.75);
    ctx.strokeStyle = hexToRgba(inkBase, Math.min(1, Math.max(0.18, config.gridOpacity)));
    ctx.strokeRect(left, top, gridW, gridH);
    ctx.restore();
  }

  // 3. Geometry overlay (clipped to inner grid bounds)
  if (showMat && config.geometry !== 'none' && config.geometryOpacity > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, gridW, gridH);
    ctx.clip();

    const geoColor = hexToRgba(inkBase, config.geometryOpacity);
    const geoStrong = hexToRgba(inkBase, Math.min(1, config.geometryOpacity * 1.55));
    const geoSoft = hexToRgba(inkBase, config.geometryOpacity * 0.6);

    if (config.geometry === 'angles') {
      const segs = computeAngleLines(m);
      ctx.font = `400 ${Math.max(8, Math.round(11 * scale))}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'bottom';

      for (const s of segs) {
        ctx.save();
        ctx.strokeStyle = s.major ? geoStrong : geoColor;
        ctx.lineWidth = s.major ? Math.max(1, 1.25 * scale) : Math.max(0.75, 0.9 * scale);
        if (!s.major) {
          ctx.setLineDash([6 * scale, 6 * scale]);
        }
        ctx.beginPath();
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
        ctx.stroke();
        ctx.restore();

        if (s.label && renderScale >= 0.35) {
          const dist = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
          const lx = s.x1 + ((s.x2 - s.x1) / dist) * (dist * 0.16);
          const ly = s.y1 + ((s.y2 - s.y1) / dist) * (dist * 0.16);
          ctx.fillStyle = hexToRgba(inkBase, Math.min(1, config.geometryOpacity * 2.1));
          ctx.textAlign = 'left';
          ctx.fillText(s.label, lx + 4 * scale, ly - 3 * scale);
        }
      }
      // Small origin protractor arc
      ctx.strokeStyle = geoStrong;
      ctx.lineWidth = Math.max(0.75, 1 * scale);
      ctx.beginPath();
      ctx.arc(left, bottom, cell * 1.4, -Math.PI / 2, 0);
      ctx.stroke();
    } else if (config.geometry === 'quarter-circles') {
      const arcs = computeQuarterCircles(m);
      for (const a of arcs) {
        ctx.save();
        ctx.strokeStyle = a.major ? geoStrong : geoColor;
        ctx.lineWidth = a.major ? Math.max(1, 1.2 * scale) : Math.max(0.75, 0.85 * scale);
        if (!a.major) {
          ctx.setLineDash([5 * scale, 5 * scale]);
        }
        ctx.beginPath();
        ctx.arc(a.cx, a.cy, a.r, a.startAngle, a.endAngle);
        ctx.stroke();
        ctx.restore();
      }
    } else if (config.geometry === 'golden-spiral') {
      const gs = computeGoldenSpiral(m);
      // Rectangles
      ctx.strokeStyle = geoSoft;
      ctx.lineWidth = Math.max(0.75, 0.9 * scale);
      for (const r of gs.rectangles) {
        ctx.strokeRect(r.x, r.y, r.w, r.h);
      }
      // Outer golden frame slightly emphasized
      const first = gs.rectangles[0];
      if (first) {
        ctx.strokeStyle = geoColor;
        ctx.lineWidth = Math.max(1, 1.15 * scale);
        const totalW = Math.max(...gs.rectangles.map((r) => r.x + r.w)) - Math.min(...gs.rectangles.map((r) => r.x));
        const totalH = Math.max(...gs.rectangles.map((r) => r.y + r.h)) - Math.min(...gs.rectangles.map((r) => r.y));
        ctx.strokeRect(gs.originX, gs.originY, totalW, totalH);
      }
      // Spiral curve
      ctx.strokeStyle = geoStrong;
      ctx.lineWidth = Math.max(1.2, 1.6 * scale);
      ctx.beginPath();
      for (const a of gs.arcs) {
        ctx.moveTo(
          a.cx + Math.cos(a.startAngle) * a.r,
          a.cy + Math.sin(a.startAngle) * a.r
        );
        ctx.arc(a.cx, a.cy, a.r, a.startAngle, a.endAngle);
      }
      ctx.stroke();
    } else if (config.geometry === 'isometric') {
      const iso = computeIsometricLines(m);
      ctx.strokeStyle = geoColor;
      ctx.lineWidth = Math.max(0.7, 0.85 * scale);
      ctx.beginPath();
      for (const s of iso) {
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();
    } else if (config.geometry === 'dots') {
      const dotR = Math.max(1.2, 2.2 * scale);
      const majorR = Math.max(1.8, 3.2 * scale);
      for (let i = 1; i < cols; i++) {
        for (let j = 1; j < rows; j++) {
          const isMajor = i % 5 === 0 && j % 5 === 0;
          ctx.fillStyle = isMajor ? geoStrong : geoColor;
          ctx.beginPath();
          ctx.arc(left + i * cell, top + j * cell, isMajor ? majorR : dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  // 4. Rulers on all four sides
  if (showMat && config.rulerStyle !== 'none') {
    const rulerInk = hexToRgba(inkBase, Math.min(1, Math.max(0.45, config.gridOpacity * 2.1)));
    const rulerSubInk = hexToRgba(inkBase, Math.min(1, Math.max(0.28, config.gridOpacity * 1.35)));
    const tickThick = Math.max(0.75, 1.05 * scale);

    ctx.save();
    ctx.font = `400 ${m.rulerFontSize}px "JetBrains Mono", monospace`;

    if (config.rulerStyle === 'ticks') {
      ctx.lineWidth = tickThick;

      // Top & Bottom horizontal ticks
      for (let i = 0; i <= cols; i++) {
        const x = left + i * cell;
        const isMajor = i % 5 === 0;
        const len = isMajor ? m.tickMajor : m.tickMinor;
        ctx.strokeStyle = isMajor ? rulerInk : rulerSubInk;

        ctx.beginPath();
        // Top
        ctx.moveTo(x, top - m.tickGap);
        ctx.lineTo(x, top - m.tickGap - len);
        // Bottom
        ctx.moveTo(x, bottom + m.tickGap);
        ctx.lineTo(x, bottom + m.tickGap + len);
        ctx.stroke();

        if (config.rulerNumbers && isMajor) {
          ctx.fillStyle = rulerInk;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(String(i), x, top - m.tickGap - m.tickMajor - 5 * scale);
          ctx.textBaseline = 'top';
          ctx.fillText(String(i), x, bottom + m.tickGap + m.tickMajor + 5 * scale);
        }
      }

      // Left & Right vertical ticks
      for (let j = 0; j <= rows; j++) {
        const y = top + j * cell;
        const isMajor = j % 5 === 0;
        const len = isMajor ? m.tickMajor : m.tickMinor;
        ctx.strokeStyle = isMajor ? rulerInk : rulerSubInk;

        ctx.beginPath();
        // Left
        ctx.moveTo(left - m.tickGap, y);
        ctx.lineTo(left - m.tickGap - len, y);
        // Right
        ctx.moveTo(right + m.tickGap, y);
        ctx.lineTo(right + m.tickGap + len, y);
        ctx.stroke();

        if (config.rulerNumbers && isMajor) {
          ctx.fillStyle = rulerInk;
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'right';
          ctx.fillText(String(j), left - m.tickGap - m.tickMajor - 6 * scale, y);
          ctx.textAlign = 'left';
          ctx.fillText(String(j), right + m.tickGap + m.tickMajor + 6 * scale, y);
        }
      }
    } else if (config.rulerStyle === 'dots') {
      const rMajor = Math.max(1.6, 2.8 * scale);
      const rMinor = Math.max(0.9, 1.5 * scale);
      const offset = m.tickGap + m.tickMinor;

      for (let i = 0; i <= cols; i++) {
        const x = left + i * cell;
        const isMajor = i % 5 === 0;
        ctx.fillStyle = isMajor ? rulerInk : rulerSubInk;

        ctx.beginPath();
        ctx.arc(x, top - offset, isMajor ? rMajor : rMinor, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, bottom + offset, isMajor ? rMajor : rMinor, 0, Math.PI * 2);
        ctx.fill();

        if (config.rulerNumbers && isMajor) {
          ctx.fillStyle = rulerInk;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(String(i), x, top - offset - rMajor - 7 * scale);
          ctx.textBaseline = 'top';
          ctx.fillText(String(i), x, bottom + offset + rMajor + 7 * scale);
        }
      }

      for (let j = 0; j <= rows; j++) {
        const y = top + j * cell;
        const isMajor = j % 5 === 0;
        ctx.fillStyle = isMajor ? rulerInk : rulerSubInk;

        ctx.beginPath();
        ctx.arc(left - offset, y, isMajor ? rMajor : rMinor, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(right + offset, y, isMajor ? rMajor : rMinor, 0, Math.PI * 2);
        ctx.fill();

        if (config.rulerNumbers && isMajor) {
          ctx.fillStyle = rulerInk;
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'right';
          ctx.fillText(String(j), left - offset - rMajor - 8 * scale, y);
          ctx.textAlign = 'left';
          ctx.fillText(String(j), right + offset + rMajor + 8 * scale, y);
        }
      }
    }

    // Small corner registration crosshairs
    const ch = 6 * scale;
    ctx.strokeStyle = rulerInk;
    ctx.lineWidth = tickThick;
    const corners = [
      [left, top],
      [right, top],
      [left, bottom],
      [right, bottom],
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx - ch, cy);
      ctx.lineTo(cx + ch, cy);
      ctx.moveTo(cx, cy - ch);
      ctx.lineTo(cx, cy + ch);
      ctx.stroke();
    }

    ctx.restore();
  }

  // 5. Optional vertical edge label (off by default)
  if (config.edgeLabelEnabled && config.edgeLabelText.trim().length > 0) {
    ctx.save();
    const labelFontSize = Math.max(8, Math.round(11.5 * scale));
    ctx.font = `400 ${labelFontSize}px "JetBrains Mono", monospace`;
    ctx.fillStyle = hexToRgba(inkBase, Math.min(1, Math.max(0.42, config.gridOpacity * 1.9)));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const labelX = Math.max(18 * scale, (right + width) / 2 + (config.rulerStyle === 'none' ? 0 : 14 * scale));
    const clampedX = Math.min(width - 18 * scale, labelX);
    ctx.translate(clampedX, top + gridH / 2);
    ctx.rotate(-Math.PI / 2);

    // Draw spaced characters cleanly without relying on experimental letterSpacing
    const text = config.edgeLabelText.trim();
    const tracking = labelFontSize * 0.24;
    const widths = Array.from(text).map((ch) => ctx.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + tracking * Math.max(0, widths.length - 1);
    let cursor = -totalW / 2;
    Array.from(text).forEach((ch, idx) => {
      ctx.fillText(ch, cursor + widths[idx] / 2, 0);
      cursor += widths[idx] + tracking;
    });
    ctx.restore();
  }

  // 6. Centred 2-line quote
  if (config.quoteEnabled) {
    const lines = [config.quoteLine1, config.quoteLine2].filter((l) => l.trim().length > 0);
    if (lines.length > 0) {
      ctx.save();
      const fontStack = getFontStack(config.quoteFont);
      const italic = config.quoteItalic ? 'italic ' : '';
      const weight = config.quoteFont === 'Inter' ? '300' : '400';
      ctx.font = `${italic}${weight} ${m.quoteFontSize}px ${fontStack}`;
      ctx.textAlign = m.quoteAlign;
      ctx.textBaseline = 'middle';

      const lineHeight = m.quoteFontSize * 1.42;
      const totalH = (lines.length - 1) * lineHeight;
      const startY = m.quoteY - totalH / 2;

      // Soft ambient matte halo behind quote so thin grid lines never visually clash with serif strokes
      const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width));
      const haloCx = m.quoteAlign === 'center' ? m.quoteX : m.quoteX + maxLineW / 2;
      const haloRx = Math.max(maxLineW * 0.78, m.quoteFontSize * 2);
      const haloRy = Math.max(lineHeight * lines.length * 0.85, m.quoteFontSize * 1.4);

      ctx.save();
      ctx.translate(haloCx, m.quoteY);
      ctx.scale(1, haloRy / haloRx);
      const halo = ctx.createRadialGradient(0, 0, haloRx * 0.1, 0, 0, haloRx);
      const baseColor = config.bgMode === 'gradient' ? config.bgColor : config.bgColor;
      halo.addColorStop(0, hexToRgba(baseColor, 0.58));
      halo.addColorStop(1, hexToRgba(baseColor, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, haloRx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = config.quoteColor;
      lines.forEach((line, idx) => {
        ctx.fillText(line, m.quoteX, startY + idx * lineHeight);
      });

      ctx.restore();
    }
  }

  // 7. Film grain overlay (subtle, analog, cached tile)
  if (config.grainStrength > 0) {
    ctx.save();
    const tile = getGrainTile();
    const pattern = ctx.createPattern(tile, 'repeat');
    if (pattern) {
      ctx.globalCompositeOperation = isLightBg ? 'multiply' : 'overlay';
      ctx.globalAlpha = Math.min(0.45, config.grainStrength * (isLightBg ? 0.28 : 0.42));
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }

  ctx.restore();
}

export async function exportWallpaperPng(
  config: WallpaperConfig,
  scaleFactor = 1
): Promise<void> {
  await ensureQuoteFontLoaded(config);
  const maxDim = 9600;
  const safeScale = Math.min(
    scaleFactor,
    maxDim / Math.max(config.width, config.height)
  );
  const effectiveScale = Math.max(1, safeScale);
  const offscreen = document.createElement('canvas');
  drawWallpaperToCanvas(offscreen, config, effectiveScale);

  const suffix = effectiveScale > 1.05 ? `@${Math.round(effectiveScale)}x` : '';
  await new Promise<void>((resolve, reject) => {
    offscreen.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to generate PNG'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wallpaper-${config.width}x${config.height}${suffix}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}
