import { useState } from 'react';
import { Download, SlidersHorizontal, Smartphone, X } from 'lucide-react';
import { WallpaperConfig } from '../types/wallpaper';
import { isPhoneAspect } from '../lib/wallpaperMath';
import { exportWallpaperPng } from '../lib/renderCanvas';
import { exportWallpaperSvg } from '../lib/renderSvg';
import { WallpaperCanvas } from './WallpaperCanvas';
import { EditorSidebar } from './EditorSidebar';

interface EditorViewProps {
  config: WallpaperConfig;
  onChange: (patch: Partial<WallpaperConfig>) => void;
  onRandomise: () => void;
  onReset: () => void;
}

export function EditorView({
  config,
  onChange,
  onRandomise,
  onReset,
}: EditorViewProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showClockGuide, setShowClockGuide] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const isPhone = isPhoneAspect(config.width, config.height);

  const handleExportPng = async () => {
    setExportError(null);
    setIsExporting(true);
    try {
      await exportWallpaperPng(config);
    } catch {
      setExportError('Could not export PNG.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSvg = () => {
    setExportError(null);
    try {
      exportWallpaperSvg(config);
    } catch {
      setExportError('Could not export SVG.');
    }
  };

  const isPortrait = config.height > config.width;

  return (
    <div className="relative flex flex-1 min-h-0 flex-col lg:flex-row">
      {/* Live preview stage */}
      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden p-5 sm:p-8 lg:p-10">
        <div
          className="relative flex min-h-0 w-full flex-1 items-center justify-center"
          style={{ maxHeight: 'calc(100dvh - 180px)' }}
        >
          <div
            className="relative overflow-hidden rounded-[6px] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)] ring-1 ring-black/10 transition-transform duration-200 dark:ring-white/10"
            style={{
              aspectRatio: `${config.width} / ${config.height}`,
              height: isPortrait ? '100%' : 'auto',
              width: isPortrait ? 'auto' : '100%',
              maxWidth: '100%',
              maxHeight: '100%',
            }}
          >
            <WallpaperCanvas
              config={config}
              className="h-full w-full"
            />

            {/* Optional non-exported phone lock screen clock guide */}
            {isPhone && showClockGuide && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-[9%] flex flex-col items-center text-white/45"
              >
                <span className="text-[11px] font-medium tracking-wide">
                  Thursday, 24 December
                </span>
                <span className="mt-0.5 text-[42px] font-light leading-none tracking-tight sm:text-[52px]">
                  09:41
                </span>
                <div className="mt-4 h-px w-24 border-t border-dashed border-white/35" />
              </div>
            )}
          </div>
        </div>

        {/* Quiet dimension readout below preview */}
        <div className="mt-4 flex items-center gap-3 text-[12px] text-[#68686f] dark:text-[#8f94a0]">
          <span className="font-mono tabular-nums">
            {config.width} × {config.height}
          </span>
          {isPhone && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setShowClockGuide((v) => !v)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded px-1.5 py-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current ${
                  showClockGuide
                    ? 'text-[#18181b] dark:text-[#f4f4f5]'
                    : 'hover:text-[#18181b] dark:hover:text-[#e4e4e7]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>{showClockGuide ? 'Hide clock guide' : 'Clock guide'}</span>
              </button>
            </>
          )}
          {exportError && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-red-600 dark:text-red-400">{exportError}</span>
            </>
          )}
        </div>
      </main>

      {/* Desktop right sidebar */}
      <aside className="hidden h-full w-[340px] shrink-0 border-l border-[#e2e2de] bg-white transition-colors duration-200 dark:border-[#202228] dark:bg-[#131418] lg:flex lg:flex-col">
        <EditorSidebar
          config={config}
          isExporting={isExporting}
          onChange={onChange}
          onRandomise={onRandomise}
          onReset={onReset}
          onExportPng={handleExportPng}
          onExportSvg={handleExportSvg}
        />
      </aside>

      {/* Mobile compact bottom action bar (keeps persistent chrome well under 15% height) */}
      <div className="sticky bottom-0 z-20 flex items-center gap-2 border-t border-[#e2e2de] bg-white/95 px-4 py-3 backdrop-blur-md dark:border-[#202228] dark:bg-[#131418]/95 lg:hidden">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md border border-[#d6d6d0] bg-transparent px-4 text-[13px] font-medium text-[#18181b] transition-colors hover:bg-black/[0.04] dark:border-[#2a2d35] dark:text-[#eceef2] dark:hover:bg-white/[0.05]"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Controls
        </button>
        <button
          type="button"
          onClick={handleExportPng}
          disabled={isExporting}
          className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-[#18181b] px-4 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60 dark:bg-[#f4f4f5] dark:text-[#111214]"
        >
          <Download className="h-4 w-4" />
          {isExporting ? 'Saving…' : 'PNG'}
        </button>
      </div>

      {/* Mobile bottom sheet */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-40 flex flex-col justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Wallpaper controls"
        >
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity"
            onClick={() => setSheetOpen(false)}
          />
          <div className="relative flex max-h-[82dvh] flex-col rounded-t-2xl border-t border-[#e2e2de] bg-white shadow-2xl dark:border-[#262932] dark:bg-[#131418]">
            <div className="flex shrink-0 items-center justify-between border-b border-[#e5e5e0] px-5 py-3 dark:border-[#202228]">
              <div className="flex items-center gap-3">
                <span className="h-1 w-8 rounded-full bg-[#d4d4ce] dark:bg-[#32353f]" />
                <span className="text-[13px] font-medium text-[#18181b] dark:text-[#eceef2]">
                  Controls
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close controls"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#52525b] hover:bg-black/5 dark:text-[#a1a1aa] dark:hover:bg-white/6"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden">
              <EditorSidebar
                config={config}
                isExporting={isExporting}
                onChange={onChange}
                onRandomise={onRandomise}
                onReset={onReset}
                onExportPng={handleExportPng}
                onExportSvg={handleExportSvg}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
