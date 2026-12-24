import { WALLPAPER_PRESETS } from '../data/presets';
import { WallpaperConfig } from '../types/wallpaper';
import { WallpaperCanvas } from './WallpaperCanvas';

interface GalleryViewProps {
  onSelectPreset: (config: WallpaperConfig) => void;
}

export function GalleryView({ onSelectPreset }: GalleryViewProps) {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 bg-white px-5 py-8 dark:bg-black sm:px-7 sm:py-10 lg:px-10 lg:py-12">
      <div className="grid grid-cols-1 gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
        {WALLPAPER_PRESETS.map((preset, index) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelectPreset({ ...preset.config })}
            className="group flex flex-col text-left focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-black dark:focus-visible:outline-white"
          >
            <div className="relative w-full overflow-hidden border border-black/15 transition-colors duration-150 group-hover:border-black dark:border-white/15 dark:group-hover:border-white">
              <WallpaperCanvas
                config={preset.config}
                maxRenderWidth={720}
                className="w-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.015]"
              />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between border-b border-black/10 pb-2 transition-colors group-hover:border-black dark:border-white/10 dark:group-hover:border-white">
              <span className="flex items-baseline gap-2.5">
                <span className="font-mono tabular-nums text-[10px] text-black/40 dark:text-white/40">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="text-[12px] font-medium tracking-[0.01em] text-black dark:text-white">
                  {preset.name}
                </span>
              </span>
              <span className="font-mono tabular-nums text-[10px] uppercase tracking-[0.05em] text-black/50 dark:text-white/50">
                {preset.config.geometry === 'none'
                  ? 'Grid'
                  : preset.config.geometry === 'quarter-circles'
                    ? 'Arcs'
                    : preset.config.geometry === 'golden-spiral'
                      ? 'Spiral'
                      : preset.config.geometry}
              </span>
            </div>
          </button>
        ))}
      </div>
    </main>
  );
}
