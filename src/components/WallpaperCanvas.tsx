import { useEffect, useRef } from 'react';
import { WallpaperConfig } from '../types/wallpaper';
import { drawWallpaperToCanvas, ensureQuoteFontLoaded } from '../lib/renderCanvas';

interface WallpaperCanvasProps {
  config: WallpaperConfig;
  className?: string;
  /** Optional explicit max display pixel width hint for sharper thumbnail rendering */
  maxRenderWidth?: number;
  /** When true, avoids waiting for fonts on every tiny slider tick while still redrawing once fonts finish loading */
  eager?: boolean;
}

export function WallpaperCanvas({
  config,
  className = '',
  maxRenderWidth,
  eager = true,
}: WallpaperCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<number | null>(null);

  const renderNow = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssWidth = rect.width > 0 ? rect.width : maxRenderWidth ?? 800;
    const desiredPxW = Math.min(
      config.width,
      Math.max(240, maxRenderWidth ?? Math.round(cssWidth * dpr))
    );
    const scale = desiredPxW / config.width;
    drawWallpaperToCanvas(canvas, config, scale);
  };

  // Draw on config change via animation frame for silky slider updates
  useEffect(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(renderNow);
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, maxRenderWidth]);

  // Redraw once selected fonts are fully loaded
  useEffect(() => {
    let active = true;
    ensureQuoteFontLoaded(config).then(() => {
      if (active) renderNow();
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.quoteFont, config.quoteItalic, config.quoteEnabled, eager]);

  // Crisp redraw on container resize
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(() => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = requestAnimationFrame(renderNow);
    });
    obs.observe(canvas);
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, maxRenderWidth]);

  return (
    <canvas
      ref={canvasRef}
      style={{ aspectRatio: `${config.width} / ${config.height}` }}
      className={`block select-none ${className}`}
      aria-label={`Wallpaper preview ${config.width} by ${config.height}`}
    />
  );
}
