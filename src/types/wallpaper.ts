export type BackgroundMode = 'solid' | 'gradient';

export type GeometryType =
  | 'none'
  | 'angles'
  | 'quarter-circles'
  | 'golden-spiral'
  | 'isometric'
  | 'dots';

export type RulerStyle = 'ticks' | 'dots' | 'none';

export type QuoteFont = 'Lora' | 'Playfair Display' | 'Inter' | 'JetBrains Mono';

export type QuotePosition =
  | 'center'
  | 'upper'
  | 'lower'
  | 'bottom-left'
  | 'top-left'
  | 'custom';

export type WallpaperMode = 'mat' | 'topo' | 'both';

export type TopoStyle = 'lines' | 'filled' | 'both';

export type TopoDash = 'solid' | 'dashed';

export type TopoFrame = 'full' | 'framed';

export type SizeCategory = 'Desktop' | 'Phone' | 'Tablet' | 'Custom';

export interface SizePreset {
  id: string;
  label: string;
  category: Exclude<SizeCategory, 'Custom'>;
  width: number;
  height: number;
}

export interface BackgroundPreset {
  id: string;
  name: string;
  mode: BackgroundMode;
  color: string;
  gradientColor: string;
  gradientAngle: number;
  defaultInk: string;
  defaultQuoteColor: string;
}

export interface WallpaperConfig {
  // Primary style mode
  mode: WallpaperMode;

  // Canvas dimensions
  width: number;
  height: number;

  // Background
  bgMode: BackgroundMode;
  bgColor: string;
  bgGradientColor: string;
  bgGradientAngle: number; // degrees, 0 = left-to-right, 135 = top-left to bottom-right

  // Cutting mat grid
  gridEnabled: boolean;
  gridCellSize: number; // px at 1920x1080 base scale
  gridThickness: number; // px at 1920x1080 base scale
  gridOpacity: number; // 0..1
  gridColor: string;

  // Ruler
  rulerStyle: RulerStyle;
  rulerNumbers: boolean;

  // Geometry overlay
  geometry: GeometryType;
  geometryOpacity: number; // 0..1

  // Topographic contours
  topoSeed: number;
  topoLevels: number; // 4..24 contour thresholds
  topoScale: number; // 0.4..3.0 noise zoom
  topoOctaves: number; // 1..5 detail octaves
  topoWarp: number; // 0..2.0 domain warping strength
  topoLineWidth: number; // 0.5..4.0 px at 1920x1080 base scale
  topoIndexEvery: number; // 0 (off) or 2..6 major index contour interval
  topoIndexMultiplier: number; // 1.2..3.5 thickness multiplier for index contours
  topoOpacity: number; // 0..1
  topoColor: string;
  topoStyle: TopoStyle; // lines | filled | both
  topoDash: TopoDash; // solid | dashed (minor lines dashed, major solid)
  topoElevationShading: number; // 0..1 opacity/brightness ramp from valley to peak
  topoFrame: TopoFrame; // full bleed | framed inside mat margins
  topoEdgeFade: number; // 0..1 radial edge fade strength
  topoSmoothness: number; // 40..120 grid density for contour sampling

  // Quote
  quoteEnabled: boolean;
  quoteLine1: string;
  quoteLine2: string;
  quoteFont: QuoteFont;
  quoteItalic: boolean;
  quoteSize: number; // px at 1920x1080 base scale
  quoteColor: string;
  quotePosition: QuotePosition;
  quoteOffsetX: number; // -40..40 percent of inner width
  quoteOffsetY: number; // -40..40 percent of inner height

  // Vertical edge label (off by default)
  edgeLabelEnabled: boolean;
  edgeLabelText: string;

  // Finishing
  grainStrength: number; // 0..1
  vignetteStrength: number; // 0..1
}

export interface WallpaperPreset {
  id: string;
  name: string;
  category: 'mat' | 'topo';
  config: WallpaperConfig;
}

export const SIZE_PRESETS: SizePreset[] = [
  { id: 'fhd', label: '1920 × 1080', category: 'Desktop', width: 1920, height: 1080 },
  { id: 'qhd', label: '2560 × 1440', category: 'Desktop', width: 2560, height: 1440 },
  { id: 'uhd', label: '3840 × 2160', category: 'Desktop', width: 3840, height: 2160 },
  { id: 'phone-tall', label: '1080 × 2400', category: 'Phone', width: 1080, height: 2400 },
  { id: 'phone-pro', label: '1170 × 2532', category: 'Phone', width: 1170, height: 2532 },
  { id: 'tablet', label: '2048 × 2732', category: 'Tablet', width: 2048, height: 2732 },
];

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: 'charcoal',
    name: 'Charcoal',
    mode: 'gradient',
    color: '#1b1d21',
    gradientColor: '#121316',
    gradientAngle: 140,
    defaultInk: '#ffffff',
    defaultQuoteColor: '#f1f2f4',
  },
  {
    id: 'royal-blue',
    name: 'Royal Blue',
    mode: 'gradient',
    color: '#19356e',
    gradientColor: '#0e1f45',
    gradientAngle: 135,
    defaultInk: '#ffffff',
    defaultQuoteColor: '#f4f7fc',
  },
  {
    id: 'forest',
    name: 'Forest',
    mode: 'gradient',
    color: '#1d3a2f',
    gradientColor: '#10211a',
    gradientAngle: 145,
    defaultInk: '#e8f0ec',
    defaultQuoteColor: '#f0f5f2',
  },
  {
    id: 'burgundy',
    name: 'Burgundy',
    mode: 'gradient',
    color: '#4a1d28',
    gradientColor: '#290e15',
    gradientAngle: 135,
    defaultInk: '#f4e6e9',
    defaultQuoteColor: '#f7ecee',
  },
  {
    id: 'sand',
    name: 'Sand',
    mode: 'gradient',
    color: '#e6dfd3',
    gradientColor: '#d3cab9',
    gradientAngle: 140,
    defaultInk: '#26231d',
    defaultQuoteColor: '#1f1c17',
  },
  {
    id: 'pure-black',
    name: 'Pure Black',
    mode: 'solid',
    color: '#000000',
    gradientColor: '#0a0a0c',
    gradientAngle: 135,
    defaultInk: '#ffffff',
    defaultQuoteColor: '#f4f4f5',
  },
];

export const QUOTE_FONTS: { id: QuoteFont; label: string; stack: string }[] = [
  { id: 'Lora', label: 'Lora', stack: '"Lora", Georgia, serif' },
  { id: 'Playfair Display', label: 'Playfair Display', stack: '"Playfair Display", Georgia, serif' },
  { id: 'Inter', label: 'Inter', stack: '"Inter", system-ui, sans-serif' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono', stack: '"JetBrains Mono", monospace' },
];

export const DEFAULT_CONFIG: WallpaperConfig = {
  mode: 'mat',
  width: 1920,
  height: 1080,
  bgMode: 'gradient',
  bgColor: '#1b1d21',
  bgGradientColor: '#121316',
  bgGradientAngle: 140,
  gridEnabled: true,
  gridCellSize: 50,
  gridThickness: 1,
  gridOpacity: 0.25,
  gridColor: '#ffffff',
  rulerStyle: 'ticks',
  rulerNumbers: true,
  geometry: 'angles',
  geometryOpacity: 0.22,
  topoSeed: 1042,
  topoLevels: 12,
  topoScale: 1.25,
  topoOctaves: 3,
  topoWarp: 0.65,
  topoLineWidth: 1.2,
  topoIndexEvery: 4,
  topoIndexMultiplier: 2.2,
  topoOpacity: 0.72,
  topoColor: '#ffffff',
  topoStyle: 'lines',
  topoDash: 'solid',
  topoElevationShading: 0.35,
  topoFrame: 'full',
  topoEdgeFade: 0,
  topoSmoothness: 88,
  quoteEnabled: true,
  quoteLine1: 'Measure twice.',
  quoteLine2: 'Build what lasts.',
  quoteFont: 'Lora',
  quoteItalic: true,
  quoteSize: 42,
  quoteColor: '#f1f2f4',
  quotePosition: 'center',
  quoteOffsetX: 0,
  quoteOffsetY: 0,
  edgeLabelEnabled: false,
  edgeLabelText: 'CUTTING MAT · 01',
  grainStrength: 0.08,
  vignetteStrength: 0.35,
};
