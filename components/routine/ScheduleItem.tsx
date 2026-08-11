"use client";

import type { ScheduleItem as ScheduleItemType } from "@/lib/schedules/types";

const CATEGORY_LABEL: Record<string, string> = {
  routine: "ROUTINE",
  study: "STUDY",
  fitness: "FITNESS",
  personal: "PERSONAL",
  meal: "MEAL",
  sleep: "SLEEP",
  break: "BREAK",
};

function formatTime(value: string): string {
  // "HH:MM:SS" or "HH:MM" -> "HH:MM"
  return value.slice(0, 5);
}

interface ScheduleItemProps {
  item: ScheduleItemType;
  editMode: boolean;
  isFirst: boolean;
  isLast: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

export default function ScheduleItem({
  item,
  editMode,
  isFirst,
  isLast,
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
}: ScheduleItemProps) {
  return (
    <div className="relative flex flex-wrap items-center gap-3 md:gap-8 py-4 border-b border-line/60">
      <span className="absolute -left-8 md:-left-12 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-acid" />

      <span className="font-mono text-xs md:text-sm text-mute w-20 md:w-32 shrink-0 tabular-nums">
        {formatTime(item.start_time)}–{formatTime(item.end_time)}
      </span>

      <div className="flex-1 min-w-[40%] md:min-w-0">
        <p className="text-bone text-base md:text-lg break-words md:truncate">{item.title}</p>
        <span className="font-mono text-[10px] tracking-[0.2em] text-acidDim">
          {CATEGORY_LABEL[item.category] ?? item.category.toUpperCase()}
        </span>
      </div>

      {editMode && (
        <div className="flex items-center gap-1 shrink-0 w-full md:w-auto justify-end mt-1 md:mt-0">
          <button
            type="button"
            aria-label="Move up"
            disabled={isFirst}
            onClick={onMoveUp}
            className="h-8 w-8 rounded-full border border-line text-mute hover:border-acid hover:text-acid disabled:opacity-30 disabled:hover:border-line disabled:hover:text-mute"
          >
            ↑
          </button>
          <button
            type="button"
            aria-label="Move down"
            disabled={isLast}
            onClick={onMoveDown}
            className="h-8 w-8 rounded-full border border-line text-mute hover:border-acid hover:text-acid disabled:opacity-30 disabled:hover:border-line disabled:hover:text-mute"
          >
            ↓
          </button>
          <button
            type="button"
            onClick={onEdit}
            className="rounded-full border border-line px-3 py-1.5 text-xs uppercase tracking-[0.1em] text-bone hover:border-acid hover:text-acid"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="rounded-full border border-line px-3 py-1.5 text-xs uppercase tracking-[0.1em] text-mute hover:border-red-400 hover:text-red-400"
          >
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
