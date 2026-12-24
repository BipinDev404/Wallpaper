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
  const [exportScale, setExportScale] = useState<1 | 2>(1);
  const [showClockGuide, setShowClockGuide] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const isPhone = isPhoneAspect(config.width, config.height);
  const isPortrait = config.height > config.width;

  const handleExportPng = async () => {
    setExportError(null);
    setIsExporting(true);
    try {
      await exportWallpaperPng(config, exportScale);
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

  return (
    <div className="relative flex flex-1 min-h-0 flex-col bg-white dark:bg-black lg:flex-row">
      {/* Live preview stage */}
      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden bg-[#f7f7f7] p-5 dark:bg-[#050505] sm:p-8 lg:p-10">
        <div
          className="relative flex min-h-0 w-full flex-1 items-center justify-center"
          style={{ maxHeight: 'calc(100dvh - 220px)' }}
        >
          <div
            className="relative overflow-hidden border border-black/20 dark:border-white/20"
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
        <div className="mt-4 flex items-center gap-3 text-[11px] text-black/55 dark:text-white/55">
          <span className="font-mono tabular-nums tracking-[0.04em]">
            {config.width} × {config.height}
          </span>
          {isPhone && (
            <>
              <span aria-hidden="true">/</span>
              <button
                type="button"
                onClick={() => setShowClockGuide((v) => !v)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap px-1.5 py-0.5 transition-colors focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-black dark:focus-visible:outline-white ${
                  showClockGuide
                    ? 'text-black underline underline-offset-4 dark:text-white'
                    : 'hover:text-black dark:hover:text-white'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{showClockGuide ? 'Hide clock guide' : 'Clock guide'}</span>
              </button>
            </>
          )}
          {exportError && (
            <>
              <span aria-hidden="true">/</span>
              <span className="text-black underline dark:text-white">{exportError}</span>
            </>
          )}
        </div>
      </main>

      {/* Desktop right sidebar */}
      <aside className="hidden h-full w-[340px] shrink-0 border-l border-black/15 bg-white dark:border-white/15 dark:bg-black lg:flex lg:flex-col">
        <EditorSidebar
          config={config}
          isExporting={isExporting}
          exportScale={exportScale}
          onChangeExportScale={setExportScale}
          onChange={onChange}
          onRandomise={onRandomise}
          onReset={onReset}
          onExportPng={handleExportPng}
          onExportSvg={handleExportSvg}
        />
      </aside>

      {/* Mobile compact bottom action bar */}
      <div className="sticky bottom-0 z-20 grid grid-cols-2 gap-px border-t border-black/15 bg-black/15 dark:border-white/15 dark:bg-white/15 lg:hidden">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="inline-flex h-12 items-center justify-center gap-2 bg-white px-4 text-[12px] font-medium uppercase tracking-[0.05em] text-black transition-colors hover:bg-black hover:text-white dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.75} />
          Controls
        </button>
        <button
          type="button"
          onClick={handleExportPng}
          disabled={isExporting}
          className="inline-flex h-12 items-center justify-center gap-2 bg-black px-4 text-[12px] font-medium uppercase tracking-[0.05em] text-white transition-opacity hover:opacity-85 disabled:opacity-50 dark:bg-white dark:text-black"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
          {isExporting ? 'Saving…' : 'PNG'}
        </button>
      </div>

      {/* Mobile sharp bottom sheet */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-40 flex flex-col justify-end lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Wallpaper controls"
        >
          <div
            className="absolute inset-0 bg-black/65"
            onClick={() => setSheetOpen(false)}
          />
          <div className="relative flex max-h-[82dvh] flex-col border-t border-black/25 bg-white dark:border-white/25 dark:bg-black">
            <div className="flex shrink-0 items-center justify-between border-b border-black/15 px-5 py-3 dark:border-white/15">
              <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-black dark:text-white">
                Controls
              </span>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close controls"
                className="inline-flex h-8 w-8 items-center justify-center border border-black/25 text-black transition-colors hover:bg-black hover:text-white dark:border-white/25 dark:text-white dark:hover:bg-white dark:hover:text-black"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden">
              <EditorSidebar
                config={config}
                isExporting={isExporting}
                exportScale={exportScale}
                onChangeExportScale={setExportScale}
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
