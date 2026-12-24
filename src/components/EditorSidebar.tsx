import { Dices, Download, RotateCcw, Shuffle } from 'lucide-react';
import {
  ART_ENGINES,
  BACKGROUND_PRESETS,
  GeometryType,
  isArtMode,
  QUOTE_FONTS,
  QuoteFont,
  QuotePosition,
  RulerStyle,
  SIZE_PRESETS,
  TopoDash,
  TopoFrame,
  TopoStyle,
  WallpaperConfig,
  WallpaperMode,
} from '../types/wallpaper';
import { clamp, isPhoneAspect } from '../lib/wallpaperMath';
import {
  ColorRow,
  Section,
  SegmentedControl,
  SliderRow,
  Toggle,
} from './ControlPrimitives';

interface EditorSidebarProps {
  config: WallpaperConfig;
  isExporting: boolean;
  exportScale: 1 | 2;
  onChangeExportScale: (scale: 1 | 2) => void;
  onChange: (patch: Partial<WallpaperConfig>) => void;
  onRandomise: () => void;
  onReset: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
}

const ALL_MODES: { value: WallpaperMode; label: string }[] = [
  { value: 'mat', label: 'Mat' },
  { value: 'topo', label: 'Topo' },
  { value: 'both', label: 'Survey' },
  { value: 'ridgeline', label: 'Ridge' },
  { value: 'flow', label: 'Flow' },
  { value: 'mesh', label: 'Mesh' },
  { value: 'moire', label: 'Moiré' },
  { value: 'bauhaus', label: 'Bauhaus' },
  { value: 'halftone', label: 'Matrix' },
  { value: 'starchart', label: 'Stars' },
  { value: 'soundwave', label: 'Wave' },
  { value: 'guilloche', label: 'Rosette' },
  { value: 'blocks', label: 'Blocks' },
];

const TOPO_STYLE_OPTIONS: { value: TopoStyle; label: string }[] = [
  { value: 'lines', label: 'Lines' },
  { value: 'filled', label: 'Filled' },
  { value: 'both', label: 'Both' },
];

const TOPO_DASH_OPTIONS: { value: TopoDash; label: string }[] = [
  { value: 'solid', label: 'Solid' },
  { value: 'dashed', label: 'Dashed' },
];

const TOPO_FRAME_OPTIONS: { value: TopoFrame; label: string }[] = [
  { value: 'full', label: 'Full bleed' },
  { value: 'framed', label: 'Framed' },
];

const INDEX_INTERVALS = [0, 2, 3, 4, 5];

const GEOMETRY_OPTIONS: { value: GeometryType; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'angles', label: 'Angles' },
  { value: 'quarter-circles', label: 'Arcs' },
  { value: 'golden-spiral', label: 'Spiral' },
  { value: 'isometric', label: 'Isometric' },
  { value: 'dots', label: 'Dots' },
];

const RULER_OPTIONS: { value: RulerStyle; label: string }[] = [
  { value: 'ticks', label: 'Ticks' },
  { value: 'dots', label: 'Dots' },
  { value: 'none', label: 'None' },
];

const QUOTE_POSITIONS: { value: QuotePosition; label: string }[] = [
  { value: 'center', label: 'Center' },
  { value: 'upper', label: 'Upper' },
  { value: 'lower', label: 'Lower' },
  { value: 'bottom-left', label: 'Bottom left' },
  { value: 'top-left', label: 'Top left' },
];

export function EditorSidebar({
  config,
  isExporting,
  exportScale,
  onChangeExportScale,
  onChange,
  onRandomise,
  onReset,
  onExportPng,
  onExportSvg,
}: EditorSidebarProps) {
  const isPhone = isPhoneAspect(config.width, config.height);
  const showTopo = config.mode === 'topo' || config.mode === 'both';
  const showMat = config.mode === 'mat' || config.mode === 'both';
  const activeArt = isArtMode(config.mode) ? ART_ENGINES[config.mode] : null;
  const macbookPresets = SIZE_PRESETS.filter((p) => p.category === 'MacBook');
  const otherPresets = SIZE_PRESETS.filter((p) => p.category !== 'MacBook');

  return (
    <div className="flex h-full min-h-0 flex-col bg-white dark:bg-black">
      <div className="subtle-scroll flex-1 overflow-y-auto px-5 pb-6">
        {/* Style Mode Selector (All 13 modes in crisp sharp grid) */}
        <Section title="Style">
          <div className="grid grid-cols-3 gap-px border border-black/20 bg-black/20 dark:border-white/20 dark:bg-white/20">
            {ALL_MODES.map((m, idx) => {
              const active = config.mode === m.value;
              const isLastSolo = idx === ALL_MODES.length - 1 && ALL_MODES.length % 3 === 1;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => {
                    if (m.value === 'mat' || m.value === 'both') {
                      onChange({ mode: m.value });
                    } else if (config.mode === 'mat') {
                      onChange({ mode: m.value, quoteEnabled: false });
                    } else {
                      onChange({ mode: m.value });
                    }
                  }}
                  className={`whitespace-nowrap px-2 py-1.5 text-[11px] font-medium tracking-[0.02em] transition-colors focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:focus-visible:outline-white ${
                    isLastSolo ? 'col-span-3' : ''
                  } ${
                    active
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'bg-white text-black/65 hover:bg-black/[0.04] hover:text-black dark:bg-black dark:text-white/65 dark:hover:bg-white/[0.06] dark:hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </Section>

        {/* Size */}
        <Section title="Size">
          <div className="space-y-1.5">
            <span className="block text-[10px] font-medium uppercase tracking-[0.06em] text-black/50 dark:text-white/50">
              MacBook
            </span>
            <div className="grid grid-cols-2 gap-px border border-black/20 bg-black/20 dark:border-white/20 dark:bg-white/20">
              {macbookPresets.map((preset, idx) => {
                const active =
                  config.width === preset.width && config.height === preset.height;
                const isLastOdd =
                  idx === macbookPresets.length - 1 && macbookPresets.length % 2 === 1;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        width: preset.width,
                        height: preset.height,
                        quoteOffsetX: 0,
                        quoteOffsetY: 0,
                      })
                    }
                    className={`flex ${isLastOdd ? 'flex-row items-center justify-between col-span-2' : 'flex-col items-start gap-0.5'} px-2.5 py-2 text-left transition-colors duration-120 focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:focus-visible:outline-white ${
                      active
                        ? 'bg-black text-white dark:bg-white dark:text-black'
                        : 'bg-white text-black/75 hover:bg-black/[0.04] hover:text-black dark:bg-black dark:text-white/75 dark:hover:bg-white/[0.06] dark:hover:text-white'
                    }`}
                  >
                    <span className="text-[11px] font-medium tracking-[0.01em] whitespace-nowrap">
                      {preset.name}
                    </span>
                    <span className="font-mono tabular-nums text-[10px] opacity-65 whitespace-nowrap">
                      {preset.width}×{preset.height}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <span className="block text-[10px] font-medium uppercase tracking-[0.06em] text-black/50 dark:text-white/50">
              Other
            </span>
            <div className="grid grid-cols-2 gap-px border border-black/20 bg-black/20 dark:border-white/20 dark:bg-white/20">
              {otherPresets.map((preset) => {
                const active =
                  config.width === preset.width && config.height === preset.height;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        width: preset.width,
                        height: preset.height,
                        quoteOffsetX: 0,
                        quoteOffsetY: 0,
                      })
                    }
                    className={`flex items-center justify-between px-2.5 py-2 text-left transition-colors duration-120 focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:focus-visible:outline-white ${
                      active
                        ? 'bg-black text-white dark:bg-white dark:text-black'
                        : 'bg-white text-black/70 hover:bg-black/[0.04] hover:text-black dark:bg-black dark:text-white/70 dark:hover:bg-white/[0.06] dark:hover:text-white'
                    }`}
                  >
                    <span className="text-[10px] font-medium uppercase tracking-[0.04em] opacity-65">
                      {preset.category}
                    </span>
                    <span className="font-mono tabular-nums text-[10px]">
                      {preset.width}×{preset.height}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <label className="space-y-1">
              <span className="block text-[11px] text-black/55 dark:text-white/55">
                Width
              </span>
              <input
                type="number"
                min={320}
                max={8000}
                value={config.width}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!Number.isNaN(v)) onChange({ width: clamp(v, 320, 8000) });
                }}
                className="w-full border border-black/25 bg-white px-2.5 py-1.5 font-mono tabular-nums text-[12px] text-black focus-visible:border-black focus-visible:outline-none dark:border-white/25 dark:bg-black dark:text-white dark:focus-visible:border-white"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-black/55 dark:text-white/55">
                Height
              </span>
              <input
                type="number"
                min={320}
                max={8000}
                value={config.height}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!Number.isNaN(v)) onChange({ height: clamp(v, 320, 8000) });
                }}
                className="w-full border border-black/25 bg-white px-2.5 py-1.5 font-mono tabular-nums text-[12px] text-black focus-visible:border-black focus-visible:outline-none dark:border-white/25 dark:bg-black dark:text-white dark:focus-visible:border-white"
              />
            </label>
          </div>
          {isPhone && (
            <p className="text-[11px] leading-snug text-black/55 dark:text-white/55">
              Quote clears the lock screen clock.
            </p>
          )}
        </Section>

        {/* Background */}
        <Section title="Background">
          <SegmentedControl
            options={[
              { value: 'solid', label: 'Solid' },
              { value: 'gradient', label: 'Gradient' },
            ]}
            value={config.bgMode}
            onChange={(bgMode) => onChange({ bgMode })}
            columns={2}
          />

          <div className="grid grid-cols-3 gap-px border border-black/20 bg-black/20 dark:border-white/20 dark:bg-white/20">
            {BACKGROUND_PRESETS.map((preset) => {
              const active =
                config.bgColor.toLowerCase() === preset.color.toLowerCase() &&
                config.bgMode === preset.mode;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      bgMode: preset.mode,
                      bgColor: preset.color,
                      bgGradientColor: preset.gradientColor,
                      bgGradientAngle: preset.gradientAngle,
                      gridColor: preset.defaultInk,
                      topoColor: preset.defaultInk,
                      artColor: preset.defaultInk,
                      artAccent: preset.id === 'sand' ? '#737373' : '#7a7a7a',
                      quoteColor: preset.defaultQuoteColor,
                    })
                  }
                  className={`group flex flex-col items-start gap-1.5 p-2 transition-colors focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:focus-visible:outline-white ${
                    active
                      ? 'bg-black text-white dark:bg-white dark:text-black'
                      : 'bg-white text-black/70 hover:bg-black/[0.04] hover:text-black dark:bg-black dark:text-white/70 dark:hover:bg-white/[0.06] dark:hover:text-white'
                  }`}
                >
                  <span
                    className={`h-5 w-full border ${
                      active
                        ? 'border-white/40 dark:border-black/30'
                        : 'border-black/15 dark:border-white/15'
                    }`}
                    style={{
                      background:
                        preset.mode === 'gradient'
                          ? `linear-gradient(${preset.gradientAngle}deg, ${preset.color}, ${preset.gradientColor})`
                          : preset.color,
                    }}
                  />
                  <span className="w-full truncate text-left text-[10px] font-medium tracking-[0.02em]">
                    {preset.name}
                  </span>
                </button>
              );
            })}
          </div>

          <ColorRow
            label={config.bgMode === 'gradient' ? 'Start color' : 'Color'}
            value={config.bgColor}
            onChange={(bgColor) => onChange({ bgColor })}
          />

          {config.bgMode === 'gradient' && (
            <>
              <ColorRow
                label="End color"
                value={config.bgGradientColor}
                onChange={(bgGradientColor) => onChange({ bgGradientColor })}
              />
              <SliderRow
                label="Angle"
                value={config.bgGradientAngle}
                min={0}
                max={360}
                step={5}
                displayValue={`${config.bgGradientAngle}°`}
                onChange={(bgGradientAngle) => onChange({ bgGradientAngle })}
              />
            </>
          )}
        </Section>

        {/* Dynamic Controls for the 10 Generative Art Engines */}
        {activeArt && (
          <Section
            title={activeArt.label}
            action={
              <button
                type="button"
                onClick={() =>
                  onChange({ artSeed: Math.floor(1 + Math.random() * 9998) })
                }
                className="inline-flex items-center gap-1 border border-black/25 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] text-black transition-colors hover:border-black hover:bg-black hover:text-white dark:border-white/25 dark:text-white dark:hover:border-white dark:hover:bg-white dark:hover:text-black"
                aria-label="New seed"
              >
                <Dices className="h-3 w-3" strokeWidth={1.75} />
                Seed
              </button>
            }
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-black/65 dark:text-white/65">
                Pattern seed
              </span>
              <input
                type="number"
                min={1}
                max={99999}
                value={config.artSeed}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!Number.isNaN(v)) onChange({ artSeed: clamp(v, 1, 99999) });
                }}
                aria-label="Pattern seed"
                className="w-[88px] border border-black/25 bg-white px-2 py-1 font-mono tabular-nums text-[11px] text-black focus-visible:border-black focus-visible:outline-none dark:border-white/25 dark:bg-black dark:text-white dark:focus-visible:border-white"
              />
            </div>

            <SegmentedControl
              options={[
                { value: '0', label: activeArt.variants[0] },
                { value: '1', label: activeArt.variants[1] },
                { value: '2', label: activeArt.variants[2] },
              ]}
              value={String(config.artVariant)}
              onChange={(v) => onChange({ artVariant: Number(v) })}
              columns={3}
            />

            <SliderRow
              label={activeArt.densityLabel}
              value={config.artDensity}
              min={10}
              max={100}
              step={1}
              displayValue={`${config.artDensity}`}
              onChange={(artDensity) => onChange({ artDensity })}
            />

            <SliderRow
              label={activeArt.scaleLabel}
              value={config.artScale}
              min={0.4}
              max={2.4}
              step={0.05}
              displayValue={config.artScale.toFixed(2)}
              onChange={(artScale) => onChange({ artScale })}
            />

            <SliderRow
              label={activeArt.detailLabel}
              value={config.artDetail}
              min={0}
              max={100}
              step={1}
              displayValue={`${config.artDetail}%`}
              onChange={(artDetail) => onChange({ artDetail })}
            />

            <SliderRow
              label={activeArt.spacingLabel}
              value={config.artSpacing}
              min={0}
              max={100}
              step={1}
              displayValue={`${config.artSpacing}%`}
              onChange={(artSpacing) => onChange({ artSpacing })}
            />

            <SliderRow
              label={activeArt.secondaryLabel}
              value={config.artSecondary}
              min={0}
              max={100}
              step={1}
              displayValue={`${config.artSecondary}%`}
              onChange={(artSecondary) => onChange({ artSecondary })}
            />

            <SliderRow
              label="Line weight"
              value={config.artLineWidth}
              min={0.5}
              max={4}
              step={0.1}
              displayValue={`${config.artLineWidth.toFixed(1)}px`}
              onChange={(artLineWidth) => onChange({ artLineWidth })}
            />

            <SliderRow
              label="Opacity"
              value={Math.round(config.artOpacity * 100)}
              min={10}
              max={100}
              step={1}
              displayValue={`${Math.round(config.artOpacity * 100)}%`}
              onChange={(v) => onChange({ artOpacity: v / 100 })}
            />

            <ColorRow
              label="Primary color"
              value={config.artColor}
              onChange={(artColor) => onChange({ artColor })}
            />

            {activeArt.usesAccent && (
              <ColorRow
                label="Secondary color"
                value={config.artAccent}
                onChange={(artAccent) => onChange({ artAccent })}
              />
            )}

            <Toggle
              label={activeArt.toggleLabel}
              checked={config.artToggle}
              onChange={(artToggle) => onChange({ artToggle })}
            />

            <SegmentedControl
              options={[
                { value: 'full', label: 'Full bleed' },
                { value: 'framed', label: 'Framed' },
              ]}
              value={config.artFramed ? 'framed' : 'full'}
              onChange={(v) => onChange({ artFramed: v === 'framed' })}
              columns={2}
            />
          </Section>
        )}

        {/* Topographic Contour Controls */}
        {showTopo && (
          <Section
            title="Topography"
            action={
              <button
                type="button"
                onClick={() =>
                  onChange({ topoSeed: Math.floor(1 + Math.random() * 9998) })
                }
                className="inline-flex items-center gap-1 border border-black/25 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.04em] text-black transition-colors hover:border-black hover:bg-black hover:text-white dark:border-white/25 dark:text-white dark:hover:border-white dark:hover:bg-white dark:hover:text-black"
                aria-label="New terrain seed"
              >
                <Dices className="h-3 w-3" strokeWidth={1.75} />
                Seed
              </button>
            }
          >
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-black/65 dark:text-white/65">
                Terrain seed
              </span>
              <input
                type="number"
                min={1}
                max={99999}
                value={config.topoSeed}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  if (!Number.isNaN(v)) onChange({ topoSeed: clamp(v, 1, 99999) });
                }}
                aria-label="Terrain seed"
                className="w-[88px] border border-black/25 bg-white px-2 py-1 font-mono tabular-nums text-[11px] text-black focus-visible:border-black focus-visible:outline-none dark:border-white/25 dark:bg-black dark:text-white dark:focus-visible:border-white"
              />
            </div>

            <SegmentedControl
              options={TOPO_STYLE_OPTIONS}
              value={config.topoStyle}
              onChange={(topoStyle) => onChange({ topoStyle })}
              columns={3}
            />

            <SliderRow
              label="Contour levels"
              value={config.topoLevels}
              min={4}
              max={24}
              step={1}
              onChange={(topoLevels) => onChange({ topoLevels })}
            />

            <SliderRow
              label="Scale / Zoom"
              value={config.topoScale}
              min={0.4}
              max={3.0}
              step={0.05}
              displayValue={config.topoScale.toFixed(2)}
              onChange={(topoScale) => onChange({ topoScale })}
            />

            <SliderRow
              label="Warp / Flow"
              value={config.topoWarp}
              min={0}
              max={2.0}
              step={0.05}
              displayValue={config.topoWarp.toFixed(2)}
              onChange={(topoWarp) => onChange({ topoWarp })}
            />

            <SliderRow
              label="Complexity"
              value={config.topoOctaves}
              min={1}
              max={5}
              step={1}
              displayValue={`${config.topoOctaves}`}
              onChange={(topoOctaves) => onChange({ topoOctaves })}
            />

            <SliderRow
              label="Detail resolution"
              value={config.topoSmoothness}
              min={40}
              max={120}
              step={4}
              displayValue={`${config.topoSmoothness}`}
              onChange={(topoSmoothness) => onChange({ topoSmoothness })}
            />

            {config.topoStyle !== 'filled' && (
              <>
                <SliderRow
                  label="Line weight"
                  value={config.topoLineWidth}
                  min={0.5}
                  max={4}
                  step={0.1}
                  displayValue={`${config.topoLineWidth.toFixed(1)}px`}
                  onChange={(topoLineWidth) => onChange({ topoLineWidth })}
                />

                <div className="space-y-1.5">
                  <span className="block text-[12px] text-black/65 dark:text-white/65">
                    Bold index line
                  </span>
                  <div className="grid grid-cols-5 gap-px border border-black/20 bg-black/20 dark:border-white/20 dark:bg-white/20">
                    {INDEX_INTERVALS.map((interval) => {
                      const active = config.topoIndexEvery === interval;
                      return (
                        <button
                          key={interval}
                          type="button"
                          onClick={() => onChange({ topoIndexEvery: interval })}
                          className={`py-1.5 font-mono text-[11px] transition-colors focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:focus-visible:outline-white ${
                            active
                              ? 'bg-black text-white dark:bg-white dark:text-black'
                              : 'bg-white text-black/65 hover:bg-black/[0.04] hover:text-black dark:bg-black dark:text-white/65 dark:hover:bg-white/[0.06] dark:hover:text-white'
                          }`}
                        >
                          {interval === 0 ? 'Off' : `×${interval}`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {config.topoIndexEvery > 0 && (
                  <SliderRow
                    label="Index weight"
                    value={config.topoIndexMultiplier}
                    min={1.2}
                    max={3.5}
                    step={0.1}
                    displayValue={`${config.topoIndexMultiplier.toFixed(1)}×`}
                    onChange={(topoIndexMultiplier) =>
                      onChange({ topoIndexMultiplier })
                    }
                  />
                )}

                <SegmentedControl
                  options={TOPO_DASH_OPTIONS}
                  value={config.topoDash}
                  onChange={(topoDash) => onChange({ topoDash })}
                  columns={2}
                />
              </>
            )}

            <SliderRow
              label="Opacity"
              value={Math.round(config.topoOpacity * 100)}
              min={10}
              max={100}
              step={1}
              displayValue={`${Math.round(config.topoOpacity * 100)}%`}
              onChange={(v) => onChange({ topoOpacity: v / 100 })}
            />

            <SliderRow
              label="Elevation shading"
              value={Math.round(config.topoElevationShading * 100)}
              min={0}
              max={100}
              step={1}
              displayValue={`${Math.round(config.topoElevationShading * 100)}%`}
              onChange={(v) => onChange({ topoElevationShading: v / 100 })}
            />

            <ColorRow
              label="Contour color"
              value={config.topoColor}
              onChange={(topoColor) => onChange({ topoColor })}
            />

            <SegmentedControl
              options={TOPO_FRAME_OPTIONS}
              value={config.topoFrame}
              onChange={(topoFrame) => onChange({ topoFrame })}
              columns={2}
            />

            <SliderRow
              label="Edge fade"
              value={Math.round(config.topoEdgeFade * 100)}
              min={0}
              max={100}
              step={1}
              displayValue={`${Math.round(config.topoEdgeFade * 100)}%`}
              onChange={(v) => onChange({ topoEdgeFade: v / 100 })}
            />
          </Section>
        )}

        {/* Cutting Mat Sections */}
        {showMat && (
          <>
            <Section title="Geometry">
              <SegmentedControl
                options={GEOMETRY_OPTIONS}
                value={config.geometry}
                onChange={(geometry) => onChange({ geometry })}
                columns={3}
              />
              {config.geometry !== 'none' && (
                <SliderRow
                  label="Opacity"
                  value={Math.round(config.geometryOpacity * 100)}
                  min={5}
                  max={80}
                  step={1}
                  displayValue={`${Math.round(config.geometryOpacity * 100)}%`}
                  onChange={(v) => onChange({ geometryOpacity: v / 100 })}
                />
              )}
            </Section>

            <Section
              title="Grid"
              action={
                <Toggle
                  label=""
                  ariaLabel="Toggle grid"
                  checked={config.gridEnabled}
                  onChange={(gridEnabled) => onChange({ gridEnabled })}
                />
              }
            >
              {config.gridEnabled && (
                <>
                  <SliderRow
                    label="Cell size"
                    value={config.gridCellSize}
                    min={25}
                    max={120}
                    step={5}
                    displayValue={`${config.gridCellSize}px`}
                    onChange={(gridCellSize) => onChange({ gridCellSize })}
                  />
                  <SliderRow
                    label="Thickness"
                    value={config.gridThickness}
                    min={0.5}
                    max={3}
                    step={0.25}
                    displayValue={`${config.gridThickness}px`}
                    onChange={(gridThickness) => onChange({ gridThickness })}
                  />
                  <SliderRow
                    label="Opacity"
                    value={Math.round(config.gridOpacity * 100)}
                    min={5}
                    max={100}
                    step={1}
                    displayValue={`${Math.round(config.gridOpacity * 100)}%`}
                    onChange={(v) => onChange({ gridOpacity: v / 100 })}
                  />
                  <ColorRow
                    label="Line color"
                    value={config.gridColor}
                    onChange={(gridColor) => onChange({ gridColor })}
                  />
                </>
              )}
            </Section>

            <Section title="Ruler">
              <SegmentedControl
                options={RULER_OPTIONS}
                value={config.rulerStyle}
                onChange={(rulerStyle) => onChange({ rulerStyle })}
                columns={3}
              />
              {config.rulerStyle !== 'none' && (
                <Toggle
                  label="Numbers every 5 units"
                  checked={config.rulerNumbers}
                  onChange={(rulerNumbers) => onChange({ rulerNumbers })}
                />
              )}
            </Section>
          </>
        )}

        {/* Quote */}
        <Section
          title="Quote"
          action={
            <Toggle
              label=""
              ariaLabel="Toggle quote"
              checked={config.quoteEnabled}
              onChange={(quoteEnabled) => onChange({ quoteEnabled })}
            />
          }
        >
          {config.quoteEnabled && (
            <>
              <div className="space-y-2">
                <input
                  type="text"
                  value={config.quoteLine1}
                  placeholder="Line 1"
                  maxLength={60}
                  onChange={(e) => onChange({ quoteLine1: e.target.value })}
                  className="w-full border border-black/25 bg-white px-2.5 py-2 text-[13px] text-black placeholder:text-black/35 focus-visible:border-black focus-visible:outline-none dark:border-white/25 dark:bg-black dark:text-white dark:placeholder:text-white/35 dark:focus-visible:border-white"
                />
                <input
                  type="text"
                  value={config.quoteLine2}
                  placeholder="Line 2"
                  maxLength={60}
                  onChange={(e) => onChange({ quoteLine2: e.target.value })}
                  className="w-full border border-black/25 bg-white px-2.5 py-2 text-[13px] text-black placeholder:text-black/35 focus-visible:border-black focus-visible:outline-none dark:border-white/25 dark:bg-black dark:text-white dark:placeholder:text-white/35 dark:focus-visible:border-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-px border border-black/20 bg-black/20 dark:border-white/20 dark:bg-white/20">
                {QUOTE_FONTS.map((f) => {
                  const active = config.quoteFont === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onChange({ quoteFont: f.id as QuoteFont })}
                      style={{ fontFamily: f.stack }}
                      className={`truncate px-2.5 py-2 text-[12px] transition-colors focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:focus-visible:outline-white ${
                        active
                          ? 'bg-black text-white dark:bg-white dark:text-black'
                          : 'bg-white text-black/75 hover:bg-black/[0.04] hover:text-black dark:bg-black dark:text-white/75 dark:hover:bg-white/[0.06] dark:hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <Toggle
                label="Italic"
                checked={config.quoteItalic}
                onChange={(quoteItalic) => onChange({ quoteItalic })}
              />

              <SliderRow
                label="Size"
                value={config.quoteSize}
                min={18}
                max={96}
                step={1}
                displayValue={`${config.quoteSize}px`}
                onChange={(quoteSize) => onChange({ quoteSize })}
              />

              <ColorRow
                label="Text color"
                value={config.quoteColor}
                onChange={(quoteColor) => onChange({ quoteColor })}
              />

              <div className="space-y-1.5">
                <span className="block text-[12px] text-black/65 dark:text-white/65">
                  Position
                </span>
                <div className="grid grid-cols-3 gap-px border border-black/20 bg-black/20 dark:border-white/20 dark:bg-white/20">
                  {QUOTE_POSITIONS.map((pos) => {
                    const active = config.quotePosition === pos.value;
                    return (
                      <button
                        key={pos.value}
                        type="button"
                        onClick={() =>
                          onChange({
                            quotePosition: pos.value,
                            quoteOffsetX: 0,
                            quoteOffsetY: 0,
                          })
                        }
                        className={`whitespace-nowrap px-2 py-2 text-[11px] font-medium transition-colors focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:focus-visible:outline-white ${
                          active
                            ? 'bg-black text-white dark:bg-white dark:text-black'
                            : 'bg-white text-black/65 hover:bg-black/[0.04] hover:text-black dark:bg-black dark:text-white/65 dark:hover:bg-white/[0.06] dark:hover:text-white'
                        }`}
                      >
                        {pos.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1">
                <SliderRow
                  label="Offset X"
                  value={config.quoteOffsetX}
                  min={-35}
                  max={35}
                  step={1}
                  displayValue={`${config.quoteOffsetX}%`}
                  onChange={(quoteOffsetX) => onChange({ quoteOffsetX })}
                />
                <SliderRow
                  label="Offset Y"
                  value={config.quoteOffsetY}
                  min={-35}
                  max={35}
                  step={1}
                  displayValue={`${config.quoteOffsetY}%`}
                  onChange={(quoteOffsetY) => onChange({ quoteOffsetY })}
                />
              </div>
            </>
          )}
        </Section>

        {/* Vertical Edge Label */}
        <Section
          title="Edge label"
          action={
            <Toggle
              label=""
              ariaLabel="Toggle edge label"
              checked={config.edgeLabelEnabled}
              onChange={(edgeLabelEnabled) => onChange({ edgeLabelEnabled })}
            />
          }
        >
          {config.edgeLabelEnabled && (
            <input
              type="text"
              value={config.edgeLabelText}
              placeholder="Vertical edge label"
              maxLength={40}
              onChange={(e) => onChange({ edgeLabelText: e.target.value })}
              className="w-full border border-black/25 bg-white px-2.5 py-2 font-mono text-[12px] text-black placeholder:text-black/35 focus-visible:border-black focus-visible:outline-none dark:border-white/25 dark:bg-black dark:text-white dark:placeholder:text-white/35 dark:focus-visible:border-white"
            />
          )}
        </Section>

        {/* Texture & Shading */}
        <Section title="Finishing">
          <SliderRow
            label="Grain"
            value={Math.round(config.grainStrength * 100)}
            min={0}
            max={100}
            step={1}
            displayValue={`${Math.round(config.grainStrength * 100)}%`}
            onChange={(v) => onChange({ grainStrength: v / 100 })}
          />
          <SliderRow
            label="Vignette"
            value={Math.round(config.vignetteStrength * 100)}
            min={0}
            max={100}
            step={1}
            displayValue={`${Math.round(config.vignetteStrength * 100)}%`}
            onChange={(v) => onChange({ vignetteStrength: v / 100 })}
          />
        </Section>
      </div>

      {/* Pinned razor-sharp action footer */}
      <div className="shrink-0 space-y-2 border-t border-black/15 bg-white px-5 py-4 dark:border-white/15 dark:bg-black">
        <div className="grid grid-cols-2 gap-px border border-black/25 bg-black/25 dark:border-white/25 dark:bg-white/25">
          <button
            type="button"
            onClick={onRandomise}
            className="inline-flex h-9 items-center justify-center gap-1.5 bg-white px-3 text-[11px] font-medium uppercase tracking-[0.05em] text-black transition-colors hover:bg-black hover:text-white focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black dark:focus-visible:outline-white"
          >
            <Shuffle className="h-3.5 w-3.5" strokeWidth={1.75} />
            Randomise
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-9 items-center justify-center gap-1.5 bg-white px-3 text-[11px] font-medium uppercase tracking-[0.05em] text-black transition-colors hover:bg-black hover:text-white focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:bg-black dark:text-white dark:hover:bg-white dark:hover:text-black dark:focus-visible:outline-white"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-2 gap-px border border-black/20 bg-black/20 dark:border-white/20 dark:bg-white/20">
          <button
            type="button"
            onClick={() => onChangeExportScale(1)}
            className={`py-1.5 font-mono text-[10px] uppercase tracking-[0.05em] transition-colors focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:focus-visible:outline-white ${
              exportScale === 1
                ? 'bg-black text-white dark:bg-white dark:text-black'
                : 'bg-white text-black/60 hover:text-black dark:bg-black dark:text-white/60 dark:hover:text-white'
            }`}
          >
            1× Native
          </button>
          <button
            type="button"
            onClick={() => onChangeExportScale(2)}
            className={`py-1.5 font-mono text-[10px] uppercase tracking-[0.05em] transition-colors focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:focus-visible:outline-white ${
              exportScale === 2
                ? 'bg-black text-white dark:bg-white dark:text-black'
                : 'bg-white text-black/60 hover:text-black dark:bg-black dark:text-white/60 dark:hover:text-white'
            }`}
          >
            2× Max
          </button>
        </div>

        <div className="grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            onClick={onExportPng}
            disabled={isExporting}
            className="inline-flex h-10 items-center justify-center gap-2 border border-black bg-black px-4 text-[12px] font-medium uppercase tracking-[0.05em] text-white transition-colors hover:bg-white hover:text-black disabled:opacity-50 focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-black dark:border-white dark:bg-white dark:text-black dark:hover:bg-black dark:hover:text-white dark:focus-visible:outline-white"
          >
            <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
            {isExporting ? 'Exporting…' : exportScale === 2 ? 'Download 2× PNG' : 'Download PNG'}
          </button>
          <button
            type="button"
            onClick={onExportSvg}
            className="inline-flex h-10 items-center justify-center border border-black/30 bg-white px-4 text-[12px] font-medium uppercase tracking-[0.05em] text-black transition-colors hover:border-black hover:bg-black hover:text-white focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-black dark:border-white/30 dark:bg-black dark:text-white dark:hover:border-white dark:hover:bg-white dark:hover:text-black dark:focus-visible:outline-white"
          >
            SVG
          </button>
        </div>
      </div>
    </div>
  );
}
