import { WALLPAPER_PRESETS } from '../data/presets';
import { WallpaperConfig } from '../types/wallpaper';
import { WallpaperCanvas } from './WallpaperCanvas';

interface GalleryViewProps {
  onSelectPreset: (config: WallpaperConfig) => void;
}

export function GalleryView({ onSelectPreset }: GalleryViewProps) {
  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-5 py-8 sm:px-7 sm:py-10 lg:px-10 lg:py-12">
      <div className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {WALLPAPER_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onSelectPreset({ ...preset.config })}
            className="group flex flex-col text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-current rounded-md"
          >
            <div className="relative w-full overflow-hidden rounded-[6px] ring-1 ring-black/10 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-0.5 group-hover:shadow-[0_18px_40px_-16px_rgba(0,0,0,0.4)] group-hover:ring-black/25 dark:ring-white/10 dark:group-hover:shadow-[0_18px_40px_-16px_rgba(0,0,0,0.75)] dark:group-hover:ring-white/25">
              <WallpaperCanvas
                config={preset.config}
                maxRenderWidth={720}
                className="w-full transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.015]"
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between px-0.5">
              <span className="text-[13px] font-medium text-[#27272a] transition-colors group-hover:text-[#09090b] dark:text-[#d4d4d8] dark:group-hover:text-[#ffffff]">
                {preset.name}
              </span>
              <span className="font-mono tabular-nums text-[11px] text-[#71717a] dark:text-[#7a7f8c]">
                {preset.config.geometry === 'none'
                  ? 'Grid'
                  : preset.config.geometry === 'quarter-circles'
                    ? 'Arcs'
                    : preset.config.geometry === 'golden-spiral'
                      ? 'Spiral'
                      : preset.config.geometry.charAt(0).toUpperCase() +
                        preset.config.geometry.slice(1)}
              </span>
            </div>
          </button>
        ))}
      </div>
    </main>
  );
}
