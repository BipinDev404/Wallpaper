import { useState } from 'react';
import { WALLPAPER_PRESETS } from '../data/presets';
import {
  ART_ENGINES,
  isArtMode,
  PresetCategory,
  WallpaperConfig,
} from '../types/wallpaper';
import { WallpaperCanvas } from './WallpaperCanvas';

type Filter = 'all' | PresetCategory;

interface GalleryViewProps {
  onSelectPreset: (config: WallpaperConfig) => void;
}

export function GalleryView({ onSelectPreset }: GalleryViewProps) {
  const [filter, setFilter] = useState<Filter>('all');

  const visible =
    filter === 'all'
      ? WALLPAPER_PRESETS
      : WALLPAPER_PRESETS.filter((p) => p.category === filter);

  const filters: { value: Filter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'generative', label: 'Generative' },
    { value: 'topo', label: 'Topographic' },
    { value: 'mat', label: 'Cutting Mat' },
  ];

  const getTagLabel = (cfg: WallpaperConfig, cat: PresetCategory) => {
    if (isArtMode(cfg.mode)) return ART_ENGINES[cfg.mode].shortLabel;
    if (cat === 'topo') return cfg.mode === 'both' ? 'Survey' : 'Topo';
    if (cfg.geometry === 'none') return 'Grid';
    if (cfg.geometry === 'quarter-circles') return 'Arcs';
    if (cfg.geometry === 'golden-spiral') return 'Spiral';
    return cfg.geometry;
  };

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 bg-white px-5 py-7 dark:bg-black sm:px-7 sm:py-9 lg:px-10 lg:py-10">
      {/* Minimal sharp filter tabs */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-black/12 pb-4 dark:border-white/12">
        <div className="inline-flex gap-px border border-black/25 bg-black/25 dark:border-white/25 dark:bg-white/25 overflow-x-auto max-w-full">
          {filters.map((f) => {
            const active = filter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                onClick={() => setFilter(f.value)}
                className={`whitespace-nowrap px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.05em] transition-colors focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:focus-visible:outline-white ${
                  active
                    ? 'bg-black text-white dark:bg-white dark:text-black'
                    : 'bg-white text-black/65 hover:bg-black/[0.04] hover:text-black dark:bg-black dark:text-white/65 dark:hover:bg-white/[0.06] dark:hover:text-white'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
        <span className="font-mono tabular-nums text-[11px] text-black/45 dark:text-white/45">
          {String(visible.length).padStart(2, '0')}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((preset, index) => (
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
                {getTagLabel(preset.config, preset.category)}
              </span>
            </div>
          </button>
        ))}
      </div>
    </main>
  );
}
