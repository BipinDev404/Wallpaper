import { isArtMode, WallpaperConfig } from '../types/wallpaper';
import {
  computeAngleLines,
  computeGoldenSpiral,
  computeGridMetrics,
  computeIsometricLines,
  computeQuarterCircles,
  escapeXml,
  getGradientEndpoints,
  hexLuminance,
  hexToRgba,
} from './wallpaperMath';
import { getFontStack } from './renderCanvas';
import { generateTopoContours, polyToSvgPath } from './topoEngine';
import { renderArtToSvg } from './artEngines';

function arcPathSvg(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const x1 = cx + Math.cos(startAngle) * r;
  const y1 = cy + Math.sin(startAngle) * r;
  const x2 = cx + Math.cos(endAngle) * r;
  const y2 = cy + Math.sin(endAngle) * r;
  const largeArc = Math.abs(endAngle - startAngle) > Math.PI ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function generateWallpaperSvg(config: WallpaperConfig): string {
  const m = computeGridMetrics(config);
  const { width, height, left, top, right, bottom, cell, cols, rows, gridW, gridH, scale, thickness } = m;
  const isLightBg = hexLuminance(config.bgColor) > 0.45;
  const inkBase = config.gridColor;

  const defs: string[] = [];
  const body: string[] = [];

  // Clip path for inner grid geometry
  defs.push(
    `<clipPath id="grid-clip"><rect x="${left.toFixed(2)}" y="${top.toFixed(2)}" width="${gridW.toFixed(2)}" height="${gridH.toFixed(2)}" /></clipPath>`
  );

  // Background gradient
  if (config.bgMode === 'gradient') {
    const pts = getGradientEndpoints(width, height, config.bgGradientAngle);
    defs.push(
      `<linearGradient id="bg-grad" gradientUnits="userSpaceOnUse" x1="${pts.x1.toFixed(2)}" y1="${pts.y1.toFixed(2)}" x2="${pts.x2.toFixed(2)}" y2="${pts.y2.toFixed(2)}">` +
        `<stop offset="0%" stop-color="${escapeXml(config.bgColor)}" />` +
        `<stop offset="100%" stop-color="${escapeXml(config.bgGradientColor)}" />` +
        `</linearGradient>`
    );
    body.push(`<rect width="${width}" height="${height}" fill="url(#bg-grad)" />`);
  } else {
    body.push(`<rect width="${width}" height="${height}" fill="${escapeXml(config.bgColor)}" />`);
  }

  // Soft vignette / ambient shading
  if (config.vignetteStrength > 0) {
    const outerR = Math.max(width, height) * 0.72;
    const innerColor = isLightBg
      ? `rgba(255,255,255,${(0.18 * config.vignetteStrength).toFixed(3)})`
      : `rgba(255,255,255,${(0.06 * config.vignetteStrength).toFixed(3)})`;
    const outerColor = isLightBg
      ? `rgba(40,32,22,${(0.28 * config.vignetteStrength).toFixed(3)})`
      : `rgba(0,0,0,${(0.55 * config.vignetteStrength).toFixed(3)})`;

    defs.push(
      `<radialGradient id="vig-grad" gradientUnits="userSpaceOnUse" cx="${(width * 0.5).toFixed(1)}" cy="${(height * 0.42).toFixed(1)}" r="${outerR.toFixed(1)}">` +
        `<stop offset="10%" stop-color="${innerColor}" />` +
        `<stop offset="100%" stop-color="${outerColor}" />` +
        `</radialGradient>`
    );
    body.push(`<rect width="${width}" height="${height}" fill="url(#vig-grad)" />`);
  }

  const showMat = config.mode === 'mat' || config.mode === 'both';
  const showTopo = config.mode === 'topo' || config.mode === 'both';

  // Procedural art engines (vector SVG output)
  if (isArtMode(config.mode) && config.artOpacity > 0) {
    const ox = config.artFramed ? left : 0;
    const oy = config.artFramed ? top : 0;
    const aw = config.artFramed ? gridW : width;
    const ah = config.artFramed ? gridH : height;
    body.push(renderArtToSvg(config.mode, config, ox, oy, aw, ah, scale));
  }

  // Topographic contours (smooth Bézier vector SVG paths + optional filled isobands)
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

    const topoEls: string[] = [];
    const totalLevels = Math.max(1, topo.levels.length);

    if (includeFill) {
      for (const lvl of topo.levels) {
        if (lvl.fillPolys.length === 0) continue;
        const elev = lvl.levelIndex / Math.max(1, totalLevels - 1);
        const alpha =
          config.topoOpacity * (0.04 + elev * 0.16 * (0.4 + 0.6 * config.topoElevationShading));
        const d = lvl.fillPolys
          .map((poly) => {
            const pts = poly
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${(ox + p.x * tw).toFixed(2)} ${(oy + p.y * th).toFixed(2)}`)
              .join(' ');
            return `${pts} Z`;
          })
          .join(' ');
        topoEls.push(`<path d="${d}" fill="${hexToRgba(config.topoColor, alpha)}" stroke="none" />`);
      }
    }

    if (drawLines) {
      const baseLw = Math.max(0.5, config.topoLineWidth * scale);
      const dash = `${Math.max(4, 7 * scale).toFixed(1)} ${Math.max(3, 6 * scale).toFixed(1)}`;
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
        const lw = isIndex ? baseLw * config.topoIndexMultiplier : baseLw;
        const d = lvl.polylines
          .map((poly) => polyToSvgPath(poly, ox, oy, tw, th))
          .filter(Boolean)
          .join(' ');
        if (!d) continue;
        const dashAttr = config.topoDash === 'dashed' && !isIndex ? ` stroke-dasharray="${dash}"` : '';
        topoEls.push(
          `<path d="${d}" fill="none" stroke="${hexToRgba(config.topoColor, alpha)}" stroke-width="${lw.toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"${dashAttr} />`
        );
      }
    }

    if (config.topoEdgeFade > 0) {
      const outerR = Math.max(tw, th) * 0.65;
      defs.push(
        `<radialGradient id="topo-fade" gradientUnits="userSpaceOnUse" cx="${(ox + tw * 0.5).toFixed(1)}" cy="${(oy + th * 0.5).toFixed(1)}" r="${outerR.toFixed(1)}">` +
          `<stop offset="25%" stop-color="${hexToRgba(config.bgColor, 0)}" />` +
          `<stop offset="100%" stop-color="${hexToRgba(config.bgColor, Math.min(1, config.topoEdgeFade * 0.96))}" />` +
          `</radialGradient>`
      );
      topoEls.push(`<rect x="${ox.toFixed(2)}" y="${oy.toFixed(2)}" width="${tw.toFixed(2)}" height="${th.toFixed(2)}" fill="url(#topo-fade)" />`);
    }

    const clipAttr = framed ? ` clip-path="url(#grid-clip)"` : '';
    body.push(`<g${clipAttr}>${topoEls.join('')}</g>`);

    if (framed && !showMat) {
      body.push(
        `<rect x="${ox.toFixed(2)}" y="${oy.toFixed(2)}" width="${tw.toFixed(2)}" height="${th.toFixed(2)}" fill="none" stroke="${hexToRgba(config.topoColor, Math.min(1, config.topoOpacity * 0.65))}" stroke-width="${Math.max(0.75, 1.15 * scale).toFixed(2)}" />`
      );
    }
  }

  // Grid lines
  if (showMat && config.gridEnabled && config.gridOpacity > 0) {
    const minorPaths: string[] = [];
    const majorPaths: string[] = [];

    for (let i = 1; i < cols; i++) {
      const x = (left + i * cell).toFixed(2);
      const d = `M ${x} ${top.toFixed(2)} L ${x} ${bottom.toFixed(2)}`;
      if (i % 5 === 0) majorPaths.push(d);
      else minorPaths.push(d);
    }
    for (let j = 1; j < rows; j++) {
      const y = (top + j * cell).toFixed(2);
      const d = `M ${left.toFixed(2)} ${y} L ${right.toFixed(2)} ${y}`;
      if (j % 5 === 0) majorPaths.push(d);
      else minorPaths.push(d);
    }

    if (minorPaths.length > 0) {
      body.push(
        `<path d="${minorPaths.join(' ')}" fill="none" stroke="${hexToRgba(inkBase, config.gridOpacity * 0.65)}" stroke-width="${thickness.toFixed(2)}" />`
      );
    }
    if (majorPaths.length > 0) {
      body.push(
        `<path d="${majorPaths.join(' ')}" fill="none" stroke="${hexToRgba(inkBase, Math.min(1, config.gridOpacity * 1.15))}" stroke-width="${(thickness * 1.15).toFixed(2)}" />`
      );
    }
    body.push(
      `<rect x="${left.toFixed(2)}" y="${top.toFixed(2)}" width="${gridW.toFixed(2)}" height="${gridH.toFixed(2)}" fill="none" stroke="${hexToRgba(inkBase, Math.min(1, config.gridOpacity * 1.45))}" stroke-width="${Math.max(thickness, 1.25 * scale).toFixed(2)}" />`
    );
  } else if (showMat && config.rulerStyle !== 'none') {
    body.push(
      `<rect x="${left.toFixed(2)}" y="${top.toFixed(2)}" width="${gridW.toFixed(2)}" height="${gridH.toFixed(2)}" fill="none" stroke="${hexToRgba(inkBase, Math.min(1, Math.max(0.18, config.gridOpacity)))}" stroke-width="${Math.max(0.75 * scale, 0.75).toFixed(2)}" />`
    );
  }

  // Geometry overlays
  if (showMat && config.geometry !== 'none' && config.geometryOpacity > 0) {
    const geoColor = hexToRgba(inkBase, config.geometryOpacity);
    const geoStrong = hexToRgba(inkBase, Math.min(1, config.geometryOpacity * 1.55));
    const geoSoft = hexToRgba(inkBase, config.geometryOpacity * 0.6);
    const geoEls: string[] = [];

    if (config.geometry === 'angles') {
      const segs = computeAngleLines(m);
      const labelFs = Math.max(8, Math.round(11 * scale));
      const dash = `${(6 * scale).toFixed(1)} ${(6 * scale).toFixed(1)}`;
      for (const s of segs) {
        geoEls.push(
          `<line x1="${s.x1.toFixed(2)}" y1="${s.y1.toFixed(2)}" x2="${s.x2.toFixed(2)}" y2="${s.y2.toFixed(2)}" stroke="${s.major ? geoStrong : geoColor}" stroke-width="${(s.major ? Math.max(1, 1.25 * scale) : Math.max(0.75, 0.9 * scale)).toFixed(2)}" ${s.major ? '' : `stroke-dasharray="${dash}"`} />`
        );
        if (s.label) {
          const dist = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
          const lx = s.x1 + ((s.x2 - s.x1) / dist) * (dist * 0.16) + 4 * scale;
          const ly = s.y1 + ((s.y2 - s.y1) / dist) * (dist * 0.16) - 3 * scale;
          geoEls.push(
            `<text x="${lx.toFixed(2)}" y="${ly.toFixed(2)}" font-family="JetBrains Mono, monospace" font-size="${labelFs}" fill="${hexToRgba(inkBase, Math.min(1, config.geometryOpacity * 2.1))}">${escapeXml(s.label)}</text>`
          );
        }
      }
      geoEls.push(
        `<path d="${arcPathSvg(left, bottom, cell * 1.4, -Math.PI / 2, 0)}" fill="none" stroke="${geoStrong}" stroke-width="${Math.max(0.75, 1 * scale).toFixed(2)}" />`
      );
    } else if (config.geometry === 'quarter-circles') {
      const arcs = computeQuarterCircles(m);
      const dash = `${(5 * scale).toFixed(1)} ${(5 * scale).toFixed(1)}`;
      for (const a of arcs) {
        geoEls.push(
          `<path d="${arcPathSvg(a.cx, a.cy, a.r, a.startAngle, a.endAngle)}" fill="none" stroke="${a.major ? geoStrong : geoColor}" stroke-width="${(a.major ? Math.max(1, 1.2 * scale) : Math.max(0.75, 0.85 * scale)).toFixed(2)}" ${a.major ? '' : `stroke-dasharray="${dash}"`} />`
        );
      }
    } else if (config.geometry === 'golden-spiral') {
      const gs = computeGoldenSpiral(m);
      for (const r of gs.rectangles) {
        geoEls.push(
          `<rect x="${r.x.toFixed(2)}" y="${r.y.toFixed(2)}" width="${r.w.toFixed(2)}" height="${r.h.toFixed(2)}" fill="none" stroke="${geoSoft}" stroke-width="${Math.max(0.75, 0.9 * scale).toFixed(2)}" />`
        );
      }
      const totalW = Math.max(...gs.rectangles.map((r) => r.x + r.w)) - Math.min(...gs.rectangles.map((r) => r.x));
      const totalH = Math.max(...gs.rectangles.map((r) => r.y + r.h)) - Math.min(...gs.rectangles.map((r) => r.y));
      geoEls.push(
        `<rect x="${gs.originX.toFixed(2)}" y="${gs.originY.toFixed(2)}" width="${totalW.toFixed(2)}" height="${totalH.toFixed(2)}" fill="none" stroke="${geoColor}" stroke-width="${Math.max(1, 1.15 * scale).toFixed(2)}" />`
      );
      const spiralPath = gs.arcs.map((a) => arcPathSvg(a.cx, a.cy, a.r, a.startAngle, a.endAngle)).join(' ');
      geoEls.push(
        `<path d="${spiralPath}" fill="none" stroke="${geoStrong}" stroke-width="${Math.max(1.2, 1.6 * scale).toFixed(2)}" />`
      );
    } else if (config.geometry === 'isometric') {
      const iso = computeIsometricLines(m);
      const d = iso
        .map((s) => `M ${s.x1.toFixed(2)} ${s.y1.toFixed(2)} L ${s.x2.toFixed(2)} ${s.y2.toFixed(2)}`)
        .join(' ');
      geoEls.push(
        `<path d="${d}" fill="none" stroke="${geoColor}" stroke-width="${Math.max(0.7, 0.85 * scale).toFixed(2)}" />`
      );
    } else if (config.geometry === 'dots') {
      const dotR = Math.max(1.2, 2.2 * scale);
      const majorR = Math.max(1.8, 3.2 * scale);
      for (let i = 1; i < cols; i++) {
        for (let j = 1; j < rows; j++) {
          const isMajor = i % 5 === 0 && j % 5 === 0;
          geoEls.push(
            `<circle cx="${(left + i * cell).toFixed(2)}" cy="${(top + j * cell).toFixed(2)}" r="${(isMajor ? majorR : dotR).toFixed(2)}" fill="${isMajor ? geoStrong : geoColor}" />`
          );
        }
      }
    }

    body.push(`<g clip-path="url(#grid-clip)">${geoEls.join('')}</g>`);
  }

  // Rulers
  if (showMat && config.rulerStyle !== 'none') {
    const rulerInk = hexToRgba(inkBase, Math.min(1, Math.max(0.45, config.gridOpacity * 2.1)));
    const rulerSubInk = hexToRgba(inkBase, Math.min(1, Math.max(0.28, config.gridOpacity * 1.35)));
    const tickThick = Math.max(0.75, 1.05 * scale);
    const els: string[] = [];

    if (config.rulerStyle === 'ticks') {
      const minorTicks: string[] = [];
      const majorTicks: string[] = [];

      for (let i = 0; i <= cols; i++) {
        const x = (left + i * cell).toFixed(2);
        const isMajor = i % 5 === 0;
        const len = isMajor ? m.tickMajor : m.tickMinor;
        const target = isMajor ? majorTicks : minorTicks;
        target.push(`M ${x} ${(top - m.tickGap).toFixed(2)} L ${x} ${(top - m.tickGap - len).toFixed(2)}`);
        target.push(`M ${x} ${(bottom + m.tickGap).toFixed(2)} L ${x} ${(bottom + m.tickGap + len).toFixed(2)}`);
        if (config.rulerNumbers && isMajor) {
          els.push(
            `<text x="${x}" y="${(top - m.tickGap - m.tickMajor - 5 * scale).toFixed(2)}" text-anchor="middle" dominant-baseline="auto" font-family="JetBrains Mono, monospace" font-size="${m.rulerFontSize}" fill="${rulerInk}">${i}</text>`
          );
          els.push(
            `<text x="${x}" y="${(bottom + m.tickGap + m.tickMajor + 5 * scale).toFixed(2)}" text-anchor="middle" dominant-baseline="hanging" font-family="JetBrains Mono, monospace" font-size="${m.rulerFontSize}" fill="${rulerInk}">${i}</text>`
          );
        }
      }
      for (let j = 0; j <= rows; j++) {
        const y = (top + j * cell).toFixed(2);
        const isMajor = j % 5 === 0;
        const len = isMajor ? m.tickMajor : m.tickMinor;
        const target = isMajor ? majorTicks : minorTicks;
        target.push(`M ${(left - m.tickGap).toFixed(2)} ${y} L ${(left - m.tickGap - len).toFixed(2)} ${y}`);
        target.push(`M ${(right + m.tickGap).toFixed(2)} ${y} L ${(right + m.tickGap + len).toFixed(2)} ${y}`);
        if (config.rulerNumbers && isMajor) {
          els.push(
            `<text x="${(left - m.tickGap - m.tickMajor - 6 * scale).toFixed(2)}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-size="${m.rulerFontSize}" fill="${rulerInk}">${j}</text>`
          );
          els.push(
            `<text x="${(right + m.tickGap + m.tickMajor + 6 * scale).toFixed(2)}" y="${y}" text-anchor="start" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-size="${m.rulerFontSize}" fill="${rulerInk}">${j}</text>`
          );
        }
      }
      if (minorTicks.length) {
        els.unshift(`<path d="${minorTicks.join(' ')}" fill="none" stroke="${rulerSubInk}" stroke-width="${tickThick.toFixed(2)}" />`);
      }
      if (majorTicks.length) {
        els.unshift(`<path d="${majorTicks.join(' ')}" fill="none" stroke="${rulerInk}" stroke-width="${tickThick.toFixed(2)}" />`);
      }
    } else if (config.rulerStyle === 'dots') {
      const rMajor = Math.max(1.6, 2.8 * scale);
      const rMinor = Math.max(0.9, 1.5 * scale);
      const offset = m.tickGap + m.tickMinor;

      for (let i = 0; i <= cols; i++) {
        const x = (left + i * cell).toFixed(2);
        const isMajor = i % 5 === 0;
        const r = (isMajor ? rMajor : rMinor).toFixed(2);
        const fill = isMajor ? rulerInk : rulerSubInk;
        els.push(`<circle cx="${x}" cy="${(top - offset).toFixed(2)}" r="${r}" fill="${fill}" />`);
        els.push(`<circle cx="${x}" cy="${(bottom + offset).toFixed(2)}" r="${r}" fill="${fill}" />`);
        if (config.rulerNumbers && isMajor) {
          els.push(
            `<text x="${x}" y="${(top - offset - rMajor - 7 * scale).toFixed(2)}" text-anchor="middle" dominant-baseline="auto" font-family="JetBrains Mono, monospace" font-size="${m.rulerFontSize}" fill="${rulerInk}">${i}</text>`
          );
          els.push(
            `<text x="${x}" y="${(bottom + offset + rMajor + 7 * scale).toFixed(2)}" text-anchor="middle" dominant-baseline="hanging" font-family="JetBrains Mono, monospace" font-size="${m.rulerFontSize}" fill="${rulerInk}">${i}</text>`
          );
        }
      }
      for (let j = 0; j <= rows; j++) {
        const y = (top + j * cell).toFixed(2);
        const isMajor = j % 5 === 0;
        const r = (isMajor ? rMajor : rMinor).toFixed(2);
        const fill = isMajor ? rulerInk : rulerSubInk;
        els.push(`<circle cx="${(left - offset).toFixed(2)}" cy="${y}" r="${r}" fill="${fill}" />`);
        els.push(`<circle cx="${(right + offset).toFixed(2)}" cy="${y}" r="${r}" fill="${fill}" />`);
        if (config.rulerNumbers && isMajor) {
          els.push(
            `<text x="${(left - offset - rMajor - 8 * scale).toFixed(2)}" y="${y}" text-anchor="end" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-size="${m.rulerFontSize}" fill="${rulerInk}">${j}</text>`
          );
          els.push(
            `<text x="${(right + offset + rMajor + 8 * scale).toFixed(2)}" y="${y}" text-anchor="start" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-size="${m.rulerFontSize}" fill="${rulerInk}">${j}</text>`
          );
        }
      }
    }

    // Corner registration crosshairs
    const ch = 6 * scale;
    const chPaths = [
      [left, top],
      [right, top],
      [left, bottom],
      [right, bottom],
    ].map(
      ([cx, cy]) =>
        `M ${(cx - ch).toFixed(2)} ${cy.toFixed(2)} L ${(cx + ch).toFixed(2)} ${cy.toFixed(2)} ` +
        `M ${cx.toFixed(2)} ${(cy - ch).toFixed(2)} L ${cx.toFixed(2)} ${(cy + ch).toFixed(2)}`
    );
    els.push(`<path d="${chPaths.join(' ')}" fill="none" stroke="${rulerInk}" stroke-width="${tickThick.toFixed(2)}" />`);
    body.push(`<g>${els.join('')}</g>`);
  }

  // Optional vertical edge label
  if (config.edgeLabelEnabled && config.edgeLabelText.trim().length > 0) {
    const labelFontSize = Math.max(8, Math.round(11.5 * scale));
    const labelX = Math.min(
      width - 18 * scale,
      Math.max(18 * scale, (right + width) / 2 + (config.rulerStyle === 'none' ? 0 : 14 * scale))
    );
    const labelY = top + gridH / 2;
    body.push(
      `<text transform="translate(${labelX.toFixed(2)}, ${labelY.toFixed(2)}) rotate(-90)" ` +
        `text-anchor="middle" dominant-baseline="central" ` +
        `font-family="JetBrains Mono, monospace" font-size="${labelFontSize}" letter-spacing="${(labelFontSize * 0.24).toFixed(2)}" ` +
        `fill="${hexToRgba(inkBase, Math.min(1, Math.max(0.42, config.gridOpacity * 1.9)))}">${escapeXml(config.edgeLabelText.trim())}</text>`
    );
  }

  // Quote
  if (config.quoteEnabled) {
    const lines = [config.quoteLine1, config.quoteLine2].filter((l) => l.trim().length > 0);
    if (lines.length > 0) {
      const fontStack = getFontStack(config.quoteFont).replace(/"/g, "'");
      const weight = config.quoteFont === 'Inter' ? 300 : 400;
      const fontStyle = config.quoteItalic ? 'italic' : 'normal';
      const anchor = m.quoteAlign === 'center' ? 'middle' : 'start';
      const lineHeight = m.quoteFontSize * 1.42;
      const startY = m.quoteY - ((lines.length - 1) * lineHeight) / 2;

      const textEls = lines.map(
        (line, idx) =>
          `<text x="${m.quoteX.toFixed(2)}" y="${(startY + idx * lineHeight).toFixed(2)}" ` +
          `text-anchor="${anchor}" dominant-baseline="central" ` +
          `font-family="${escapeXml(fontStack)}" font-size="${m.quoteFontSize.toFixed(2)}" ` +
          `font-weight="${weight}" font-style="${fontStyle}" fill="${escapeXml(config.quoteColor)}">${escapeXml(line)}</text>`
      );
      body.push(`<g>${textEls.join('')}</g>`);
    }
  }

  // Film grain via SVG turbulence filter
  if (config.grainStrength > 0) {
    const grainOpacity = Math.min(0.45, config.grainStrength * (isLightBg ? 0.16 : 0.22));
    defs.push(
      `<filter id="film-grain" x="0%" y="0%" width="100%" height="100%">` +
        `<feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" stitchTiles="stitch" />` +
        `<feColorMatrix type="saturate" values="0" />` +
        `</filter>`
    );
    body.push(
      `<rect width="${width}" height="${height}" filter="url(#film-grain)" opacity="${grainOpacity.toFixed(3)}" style="mix-blend-mode:${isLightBg ? 'multiply' : 'overlay'}" />`
    );
  }

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<defs>${defs.join('')}</defs>`,
    body.join(''),
    `</svg>`,
  ].join('\n');
}

export function exportWallpaperSvg(config: WallpaperConfig): void {
  const svg = generateWallpaperSvg(config);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `wallpaper-${config.width}x${config.height}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
