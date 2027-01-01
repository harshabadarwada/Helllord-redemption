import React from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  dotColor?: string;
}

interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
  className?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  fullWidth = false,
  className = '',
}: SegmentedProps<T>) {
  return (
    <div
      role="tablist"
      className={`inline-flex items-center rounded-xl border border-white/8 bg-[#111114] p-1 ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-all duration-200 ${
              fullWidth ? 'flex-1' : ''
            } ${size === 'sm' ? 'px-2.5 py-1.5 text-[12px]' : 'px-3.5 py-1.5 text-[13px]'} ${
              active
                ? 'bg-[#222228] text-[#F4F4F5]'
                : 'text-[#71717A] hover:text-[#D4D4D8]'
            }`}
          >
            {opt.dotColor && (
              <span
                className="h-1.5 w-1.5 rounded-full transition-opacity"
                style={{
                  backgroundColor: opt.dotColor,
                  opacity: active ? 1 : 0.45,
                }}
              />
            )}
            <span className="truncate">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
