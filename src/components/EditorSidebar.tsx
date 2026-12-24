import { Download, RotateCcw, Shuffle } from 'lucide-react';
import {
  BACKGROUND_PRESETS,
  GeometryType,
  QUOTE_FONTS,
  QuoteFont,
  QuotePosition,
  RulerStyle,
  SIZE_PRESETS,
  WallpaperConfig,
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
  onChange: (patch: Partial<WallpaperConfig>) => void;
  onRandomise: () => void;
  onReset: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
}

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
  onChange,
  onRandomise,
  onReset,
  onExportPng,
  onExportSvg,
}: EditorSidebarProps) {
  const isPhone = isPhoneAspect(config.width, config.height);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="subtle-scroll flex-1 overflow-y-auto px-5 pb-6">
        {/* Size */}
        <Section title="Size">
          <div className="grid grid-cols-2 gap-1.5">
            {SIZE_PRESETS.map((preset) => {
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
                  className={`flex items-center justify-between rounded-md border px-2.5 py-2 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current ${
                    active
                      ? 'border-[#18181b] bg-[#18181b] text-white dark:border-[#f4f4f5] dark:bg-[#f4f4f5] dark:text-[#111214]'
                      : 'border-[#e2e2dc] bg-transparent text-[#3f3f46] hover:border-[#c8c8c0] hover:bg-black/[0.02] dark:border-[#262932] dark:text-[#b4b8c2] dark:hover:border-[#393d49] dark:hover:bg-white/[0.02]'
                  }`}
                >
                  <span className="text-[11px] font-medium opacity-70">{preset.category}</span>
                  <span className="font-mono tabular-nums text-[11px]">
                    {preset.width}×{preset.height}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <label className="space-y-1">
              <span className="block text-[11px] text-[#68686f] dark:text-[#8f94a0]">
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
                className="w-full rounded-md border border-[#dcdcd6] bg-[#fafaf8] px-2.5 py-1.5 font-mono tabular-nums text-[12px] text-[#18181b] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current dark:border-[#2a2d35] dark:bg-[#191b21] dark:text-[#eceef2]"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] text-[#68686f] dark:text-[#8f94a0]">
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
                className="w-full rounded-md border border-[#dcdcd6] bg-[#fafaf8] px-2.5 py-1.5 font-mono tabular-nums text-[12px] text-[#18181b] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current dark:border-[#2a2d35] dark:bg-[#191b21] dark:text-[#eceef2]"
              />
            </label>
          </div>
          {isPhone && (
            <p className="text-[11px] leading-snug text-[#68686f] dark:text-[#8f94a0]">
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

          <div className="grid grid-cols-3 gap-2 pt-0.5">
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
                      quoteColor: preset.defaultQuoteColor,
                    })
                  }
                  className={`group flex flex-col items-center gap-1.5 rounded-md p-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current ${
                    active
                      ? 'bg-[#eaeae5] dark:bg-[#22252d]'
                      : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span
                    className={`h-6 w-full rounded border transition-transform group-hover:scale-[1.03] ${
                      active
                        ? 'border-[#18181b] dark:border-[#f4f4f5]'
                        : 'border-black/15 dark:border-white/15'
                    }`}
                    style={{
                      background:
                        preset.mode === 'gradient'
                          ? `linear-gradient(${preset.gradientAngle}deg, ${preset.color}, ${preset.gradientColor})`
                          : preset.color,
                    }}
                  />
                  <span className="truncate text-[11px] text-[#52525b] dark:text-[#a1a1aa]">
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

        {/* Geometry */}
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

        {/* Grid */}
        <Section
          title="Grid"
          action={
            <Toggle
              label=""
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

        {/* Ruler */}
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

        {/* Quote */}
        <Section
          title="Quote"
          action={
            <Toggle
              label=""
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
                  className="w-full rounded-md border border-[#dcdcd6] bg-[#fafaf8] px-2.5 py-2 text-[13px] text-[#18181b] placeholder:text-[#9c9ca3] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current dark:border-[#2a2d35] dark:bg-[#191b21] dark:text-[#eceef2] dark:placeholder:text-[#636773]"
                />
                <input
                  type="text"
                  value={config.quoteLine2}
                  placeholder="Line 2"
                  maxLength={60}
                  onChange={(e) => onChange({ quoteLine2: e.target.value })}
                  className="w-full rounded-md border border-[#dcdcd6] bg-[#fafaf8] px-2.5 py-2 text-[13px] text-[#18181b] placeholder:text-[#9c9ca3] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current dark:border-[#2a2d35] dark:bg-[#191b21] dark:text-[#eceef2] dark:placeholder:text-[#636773]"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {QUOTE_FONTS.map((f) => {
                  const active = config.quoteFont === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => onChange({ quoteFont: f.id as QuoteFont })}
                      style={{ fontFamily: f.stack }}
                      className={`truncate rounded-md border px-2.5 py-2 text-[12px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current ${
                        active
                          ? 'border-[#18181b] bg-[#18181b] text-white dark:border-[#f4f4f5] dark:bg-[#f4f4f5] dark:text-[#111214]'
                          : 'border-[#e2e2dc] text-[#3f3f46] hover:border-[#c8c8c0] dark:border-[#262932] dark:text-[#b4b8c2] dark:hover:border-[#393d49]'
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
                <span className="block text-[12px] text-[#52525b] dark:text-[#a1a1aa]">
                  Position
                </span>
                <div className="grid grid-cols-3 gap-1">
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
                        className={`whitespace-nowrap rounded-md border px-2 py-1.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current ${
                          active
                            ? 'border-[#18181b] bg-[#18181b] text-white dark:border-[#f4f4f5] dark:bg-[#f4f4f5] dark:text-[#111214]'
                            : 'border-[#e2e2dc] text-[#52525b] hover:border-[#c8c8c0] dark:border-[#262932] dark:text-[#a1a1aa] dark:hover:border-[#393d49]'
                        }`}
                      >
                        {pos.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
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
              className="w-full rounded-md border border-[#dcdcd6] bg-[#fafaf8] px-2.5 py-2 font-mono text-[12px] text-[#18181b] placeholder:text-[#9c9ca3] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current dark:border-[#2a2d35] dark:bg-[#191b21] dark:text-[#eceef2] dark:placeholder:text-[#636773]"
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

      {/* Pinned action footer */}
      <div className="shrink-0 space-y-2.5 border-t border-[#e2e2de] bg-[#ffffff] px-5 py-4 dark:border-[#202228] dark:bg-[#131418]">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onRandomise}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#dcdcd6] bg-transparent px-3 py-2 text-[12px] font-medium text-[#18181b] transition-colors hover:bg-black/[0.04] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current dark:border-[#2a2d35] dark:text-[#e4e4e7] dark:hover:bg-white/[0.05]"
          >
            <Shuffle className="h-3.5 w-3.5" />
            Randomise
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#dcdcd6] bg-transparent px-3 py-2 text-[12px] font-medium text-[#18181b] transition-colors hover:bg-black/[0.04] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current dark:border-[#2a2d35] dark:text-[#e4e4e7] dark:hover:bg-white/[0.05]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            onClick={onExportPng}
            disabled={isExporting}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#18181b] px-4 py-2.5 text-[13px] font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current dark:bg-[#f4f4f5] dark:text-[#111214]"
          >
            <Download className="h-4 w-4" />
            {isExporting ? 'Exporting…' : 'Download PNG'}
          </button>
          <button
            type="button"
            onClick={onExportSvg}
            className="inline-flex items-center justify-center rounded-md border border-[#dcdcd6] bg-transparent px-3.5 py-2.5 text-[13px] font-medium text-[#18181b] transition-colors hover:bg-black/[0.04] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current dark:border-[#2a2d35] dark:text-[#eceef2] dark:hover:bg-white/[0.05]"
          >
            SVG
          </button>
        </div>
      </div>
    </div>
  );
}
