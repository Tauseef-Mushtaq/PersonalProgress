"use client";

import { useState } from "react";
import { SCHEDULE_CATEGORIES, type ScheduleCategory, type ScheduleItemInput } from "@/lib/schedules/types";

interface ScheduleItemFormProps {
  title: string;
  initial?: ScheduleItemInput;
  submitLabel: string;
  submitting: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (input: ScheduleItemInput) => void;
}

export default function ScheduleItemForm({
  title,
  initial,
  submitLabel,
  submitting,
  error,
  onCancel,
  onSubmit,
}: ScheduleItemFormProps) {
  const [form, setForm] = useState<ScheduleItemInput>(
    initial ?? {
      title: "",
      description: "",
      start_time: "09:00",
      end_time: "10:00",
      category: "personal",
    }
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-ink/80 backdrop-blur-sm px-4 py-6">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-6 max-h-[90vh] overflow-y-auto">
        <h3 className="font-display uppercase text-xl text-bone mb-5">{title}</h3>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit(form);
          }}
          className="flex flex-col gap-4"
        >
          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] tracking-[0.2em] text-mute">TITLE</span>
            <input
              required
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="rounded-lg border border-line bg-ink px-3 py-2.5 text-bone outline-none focus:border-acid"
              placeholder="e.g. Deep Study"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] tracking-[0.2em] text-mute">START</span>
              <input
                required
                type="time"
                value={form.start_time}
                onChange={(e) => setForm((f) => ({ ...f, start_time: e.target.value }))}
                className="rounded-lg border border-line bg-ink px-3 py-2.5 text-bone outline-none focus:border-acid"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-mono text-[10px] tracking-[0.2em] text-mute">END</span>
              <input
                required
                type="time"
                value={form.end_time}
                onChange={(e) => setForm((f) => ({ ...f, end_time: e.target.value }))}
                className="rounded-lg border border-line bg-ink px-3 py-2.5 text-bone outline-none focus:border-acid"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] tracking-[0.2em] text-mute">CATEGORY</span>
            <select
              value={form.category}
              onChange={(e) =>
                setForm((f) => ({ ...f, category: e.target.value as ScheduleCategory }))
              }
              className="rounded-lg border border-line bg-ink px-3 py-2.5 text-bone outline-none focus:border-acid"
            >
              {SCHEDULE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.toUpperCase()}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] tracking-[0.2em] text-mute">
              DESCRIPTION (OPTIONAL)
            </span>
            <textarea
              value={form.description ?? ""}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              rows={2}
              className="rounded-lg border border-line bg-ink px-3 py-2.5 text-bone outline-none focus:border-acid resize-none"
            />
          </label>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex gap-3 mt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="flex-1 rounded-full border border-line px-4 py-2.5 text-sm uppercase tracking-[0.1em] text-mute hover:text-bone hover:border-bone disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-full bg-acid px-4 py-2.5 text-sm uppercase tracking-[0.1em] text-ink font-medium hover:bg-acidDim disabled:opacity-50"
            >
              {submitting ? "Saving…" : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
