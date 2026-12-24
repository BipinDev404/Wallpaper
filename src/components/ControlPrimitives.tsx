import React from 'react';

interface SectionProps {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function Section({ title, action, children }: SectionProps) {
  return (
    <section className="border-b border-[#e5e5e0] py-5 first:pt-4 last:border-b-0 dark:border-[#202228]">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <h3 className="text-[12px] font-medium tracking-[0.01em] text-[#18181b] dark:text-[#eceef2]">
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
}

export function Toggle({ label, checked, onChange }: ToggleProps) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-0.5 select-none">
      <span className="text-[13px] text-[#52525b] dark:text-[#a1a1aa]">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${
          checked
            ? 'bg-[#18181b] dark:bg-[#f4f4f5]'
            : 'bg-[#d4d4ce] dark:bg-[#2c2f37]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform duration-150 dark:bg-[#141518] ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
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
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-[#52525b] dark:text-[#a1a1aa]">{label}</span>
        <span className="font-mono tabular-nums text-[11px] text-[#18181b] dark:text-[#d4d4d8]">
          {displayValue ?? value}
        </span>
      </div>
      <input
        type="range"
        className="draft-slider"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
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
      <span className="text-[12px] text-[#52525b] dark:text-[#a1a1aa]">{label}</span>
      <div className="flex items-center gap-2">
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
          className="w-[74px] rounded-md border border-[#dcdcd6] bg-[#fafaf8] px-2 py-1 font-mono text-[11px] text-[#18181b] uppercase focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current dark:border-[#2a2d35] dark:bg-[#191b21] dark:text-[#eceef2]"
        />
        <label className="relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border border-[#d4d4ce] dark:border-[#32353f]">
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
      className={`${gridClass} gap-1 rounded-lg bg-[#eaeae5] p-1 dark:bg-[#191b21]`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`flex-1 whitespace-nowrap rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-current ${
              active
                ? 'bg-white text-[#18181b] shadow-xs dark:bg-[#272a33] dark:text-[#f4f4f5]'
                : 'text-[#62626b] hover:text-[#18181b] dark:text-[#8f94a0] dark:hover:text-[#e4e4e7]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
