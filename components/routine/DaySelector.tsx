"use client";

import { DAYS_OF_WEEK, DAY_LABELS, type DayOfWeek } from "@/lib/schedules/types";

interface DaySelectorProps {
  selectedDay: DayOfWeek;
  todayDay: DayOfWeek;
  onSelect: (day: DayOfWeek) => void;
}

export default function DaySelector({ selectedDay, todayDay, onSelect }: DaySelectorProps) {
  return (
    <div
      role="tablist"
      aria-label="Day of week"
      className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1"
    >
      {DAYS_OF_WEEK.map((day) => {
        const isSelected = day === selectedDay;
        const isToday = day === todayDay;
        return (
          <button
            key={day}
            role="tab"
            aria-selected={isSelected}
            onClick={() => onSelect(day)}
            className={[
              "relative shrink-0 rounded-full border px-4 py-2 font-mono text-xs tracking-[0.15em] transition-colors",
              isSelected
                ? "border-acid bg-acid text-ink"
                : "border-line text-mute hover:border-acid/60 hover:text-bone",
            ].join(" ")}
          >
            {DAY_LABELS[day]}
            {isToday && (
              <span
                aria-hidden
                className={[
                  "absolute -top-1 -right-1 h-1.5 w-1.5 rounded-full",
                  isSelected ? "bg-ink" : "bg-acid",
                ].join(" ")}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
