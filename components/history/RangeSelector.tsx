"use client";

import type { TrendRangeDays } from "@/lib/progress/actions";

interface RangeSelectorProps {
  value: TrendRangeDays;
  onChange: (range: TrendRangeDays) => void;
  disabled?: boolean;
}

const OPTIONS: TrendRangeDays[] = [7, 30, 90];

export default function RangeSelector({ value, onChange, disabled }: RangeSelectorProps) {
  return (
    <div className="inline-flex rounded-full border border-line p-1 gap-1">
      {OPTIONS.map((option) => {
        const active = option === value;
        return (
          <button
            key={option}
            type="button"
            disabled={disabled}
            onClick={() => onChange(option)}
            className={`px-3 py-1.5 rounded-full font-mono text-[11px] tracking-[0.1em] transition-colors disabled:opacity-50 ${
              active ? "bg-acid text-ink" : "text-mute hover:text-bone"
            }`}
          >
            {option} DAYS
          </button>
        );
      })}
    </div>
  );
}
