import React from 'react';

interface SectionProps {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function Section({ title, action, children }: SectionProps) {
  return (
    <section className="border-b border-black/12 py-5 first:pt-4 last:border-b-0 dark:border-white/12">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-medium tracking-[0.06em] uppercase text-black dark:text-white">
          {title}
        </h3>
        {action}
      </div>
      <div className="space-y-3.5">{children}</div>
    </section>
  );
}

interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  ariaLabel?: string;
}

export function Toggle({ label, checked, onChange, ariaLabel }: ToggleProps) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-0.5 select-none">
      {label ? (
        <span className="text-[12px] text-black/65 dark:text-white/65">{label}</span>
      ) : null}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel ?? (label || 'Toggle')}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-[18px] w-[34px] shrink-0 items-center border transition-colors duration-120 focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-black dark:focus-visible:outline-white ${
          checked
            ? 'border-black bg-black dark:border-white dark:bg-white'
            : 'border-black/30 bg-white dark:border-white/30 dark:bg-black'
        }`}
      >
        <span
          className={`inline-block h-[12px] w-[12px] transition-transform duration-120 ${
            checked
              ? 'translate-x-[18px] bg-white dark:bg-black'
              : 'translate-x-[2px] bg-black dark:bg-white'
          }`}
        />
      </button>
    </label>
  );
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  displayValue?: string;
  onChange: (val: number) => void;
}

export function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  displayValue,
  onChange,
}: SliderRowProps) {
  const pct = Math.max(0, Math.min(100, ((value - min) / Math.max(0.0001, max - min)) * 100));

  return (
    <div className="space-y-0.5">
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-black/65 dark:text-white/65">{label}</span>
        <span className="font-mono tabular-nums text-[11px] text-black dark:text-white">
          {displayValue ?? value}
        </span>
      </div>
      <div className="relative flex items-center">
        {/* Sharp active fill bar aligned exactly along the hairline track */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-1/2 h-[2px] -translate-y-1/2 bg-black dark:bg-white"
          style={{ width: `${pct}%` }}
        />
        <input
          type="range"
          className="draft-slider relative z-10"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
        />
      </div>
    </div>
  );
}

interface ColorRowProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

export function ColorRow({ label, value, onChange }: ColorRowProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[12px] text-black/65 dark:text-white/65">{label}</span>
      <div className="flex items-center gap-0">
        <input
          type="text"
          value={value}
          onChange={(e) => {
            const v = e.target.value;
            if (/^#?[0-9a-fA-F]{0,6}$/.test(v)) {
              onChange(v.startsWith('#') ? v : `#${v}`);
            }
          }}
          aria-label={`${label} hex value`}
          className="h-7 w-[76px] border border-r-0 border-black/25 bg-white px-2 font-mono text-[11px] uppercase text-black focus-visible:z-10 focus-visible:border-black focus-visible:outline-none dark:border-white/25 dark:bg-black dark:text-white dark:focus-visible:border-white"
        />
        <label className="relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden border border-black/25 dark:border-white/25">
          <span
            className="h-full w-full"
            style={{ backgroundColor: value }}
          />
          <input
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000'}
            onChange={(e) => onChange(e.target.value)}
            aria-label={`${label} color picker`}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </div>
  );
}

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  columns?: 2 | 3;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  columns,
}: SegmentedControlProps<T>) {
  const gridClass =
    columns === 2
      ? 'grid grid-cols-2'
      : columns === 3
        ? 'grid grid-cols-3'
        : 'flex';

  return (
    <div
      className={`${gridClass} gap-px border border-black/20 bg-black/20 dark:border-white/20 dark:bg-white/20`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex-1 whitespace-nowrap px-2 py-2 text-[11px] font-medium tracking-[0.02em] transition-colors duration-120 focus-visible:z-10 focus-visible:outline-1 focus-visible:outline-offset-[-1px] focus-visible:outline-black dark:focus-visible:outline-white ${
              active
                ? 'bg-black text-white dark:bg-white dark:text-black'
                : 'bg-white text-black/65 hover:bg-black/[0.04] hover:text-black dark:bg-black dark:text-white/65 dark:hover:bg-white/[0.06] dark:hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
