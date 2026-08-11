"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addScheduleItem,
  copyDay,
  deleteScheduleItem,
  restoreDayDefaults,
  reorderScheduleItems,
  updateScheduleItem,
} from "@/lib/schedules/actions";
import {
  DAYS_OF_WEEK,
  DAY_LABELS,
  DAY_NAMES,
  type DayOfWeek,
  type ScheduleItem as ScheduleItemType,
  type ScheduleItemInput,
  type WeekSchedule,
} from "@/lib/schedules/types";
import DaySelector from "./DaySelector";
import ScheduleItem from "./ScheduleItem";
import ScheduleItemForm from "./ScheduleItemForm";

type SaveStatus = "idle" | "saving" | "saved" | "error";

interface WeeklyScheduleProps {
  initialWeek: WeekSchedule;
  todayDay: DayOfWeek;
}

export default function WeeklySchedule({ initialWeek, todayDay }: WeeklyScheduleProps) {
  const router = useRouter();
  const [week, setWeek] = useState<WeekSchedule>(initialWeek);
  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(todayDay);
  const [editMode, setEditMode] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [formMode, setFormMode] = useState<null | { kind: "add" } | { kind: "edit"; item: ScheduleItemType }>(
    null
  );
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [copyTarget, setCopyTarget] = useState<DayOfWeek | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Keep local state in sync when the server re-supplies fresh data
  // (e.g. after router.refresh() following a copy/restore).
  useEffect(() => {
    setWeek(initialWeek);
  }, [initialWeek]);

  const schedule = week[selectedDay];
  const items = schedule?.items ?? [];

  function flashSaved() {
    setSaveStatus("saved");
    window.setTimeout(() => setSaveStatus((s) => (s === "saved" ? "idle" : s)), 1600);
  }

  async function handleFormSubmit(input: ScheduleItemInput) {
    setFormSubmitting(true);
    setFormError(null);
    setSaveStatus("saving");

    const result =
      formMode?.kind === "edit"
        ? await updateScheduleItem(formMode.item.id, input)
        : await addScheduleItem(schedule.id, input);

    setFormSubmitting(false);

    if (!result.ok) {
      setFormError(result.error);
      setSaveStatus("error");
      setSaveError(result.error);
      return;
    }

    setFormMode(null);
    flashSaved();
    router.refresh();
  }

  function handleDelete(itemId: string) {
    setSaveStatus("saving");
    startTransition(async () => {
      const result = await deleteScheduleItem(itemId);
      setConfirmDelete(null);
      if (!result.ok) {
        setSaveStatus("error");
        setSaveError(result.error);
        return;
      }
      // Optimistic local removal so the row disappears immediately.
      setWeek((w) => ({
        ...w,
        [selectedDay]: { ...w[selectedDay], items: w[selectedDay].items.filter((i) => i.id !== itemId) },
      }));
      flashSaved();
      router.refresh();
    });
  }

  function handleMove(itemId: string, direction: -1 | 1) {
    const index = items.findIndex((i) => i.id === itemId);
    const swapWith = index + direction;
    if (index < 0 || swapWith < 0 || swapWith >= items.length) return;

    const reordered = [...items];
    [reordered[index], reordered[swapWith]] = [reordered[swapWith], reordered[index]];

    setWeek((w) => ({ ...w, [selectedDay]: { ...w[selectedDay], items: reordered } }));
    setSaveStatus("saving");

    startTransition(async () => {
      const result = await reorderScheduleItems(
        schedule.id,
        reordered.map((i) => i.id)
      );
      if (!result.ok) {
        setSaveStatus("error");
        setSaveError(result.error);
        return;
      }
      flashSaved();
    });
  }

  function handleCopy() {
    if (copyTarget === null) return;
    setSaveStatus("saving");
    startTransition(async () => {
      const result = await copyDay(selectedDay, copyTarget);
      setCopyTarget(null);
      if (!result.ok) {
        setSaveStatus("error");
        setSaveError(result.error);
        return;
      }
      flashSaved();
      router.refresh();
    });
  }

  function handleRestore() {
    setConfirmRestore(false);
    setSaveStatus("saving");
    startTransition(async () => {
      const result = await restoreDayDefaults(selectedDay);
      if (!result.ok) {
        setSaveStatus("error");
        setSaveError(result.error);
        return;
      }
      flashSaved();
      router.refresh();
    });
  }

  if (!schedule) {
    return (
      <div className="rounded-2xl border border-line bg-surface/40 p-6 text-mute text-sm">
        Couldn't load {DAY_NAMES[selectedDay]}'s schedule. Try refreshing.
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
        <DaySelector selectedDay={selectedDay} todayDay={todayDay} onSelect={setSelectedDay} />

        <div className="flex items-center gap-3 shrink-0">
          <SaveIndicator status={saveStatus} error={saveError} />
          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            className={[
              "rounded-full border px-4 py-2 text-xs uppercase tracking-[0.15em] transition-colors",
              editMode ? "border-acid text-acid" : "border-line text-bone hover:border-acid hover:text-acid",
            ].join(" ")}
          >
            {editMode ? "Done editing" : "Edit schedule"}
          </button>
        </div>
      </div>

      {editMode && (
        <div className="flex flex-wrap items-center gap-2 mb-6 font-mono text-xs">
          <button
            type="button"
            onClick={() => setFormMode({ kind: "add" })}
            className="rounded-full bg-acid px-4 py-2 uppercase tracking-[0.1em] text-ink hover:bg-acidDim"
          >
            + Add item
          </button>

          <div className="flex items-center gap-2 rounded-full border border-line px-3 py-1.5">
            <span className="text-mute uppercase tracking-[0.1em]">Copy to</span>
            <select
              value={copyTarget ?? ""}
              onChange={(e) => setCopyTarget(e.target.value === "" ? null : (Number(e.target.value) as DayOfWeek))}
              className="bg-transparent text-bone outline-none"
            >
              <option value="" className="bg-surface">
                Select day…
              </option>
              {DAYS_OF_WEEK.filter((d) => d !== selectedDay).map((d) => (
                <option key={d} value={d} className="bg-surface">
                  {DAY_LABELS[d]}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={copyTarget === null || isPending}
              onClick={handleCopy}
              className="text-acid uppercase tracking-[0.1em] disabled:opacity-40"
            >
              Copy
            </button>
          </div>

          <button
            type="button"
            onClick={() => setConfirmRestore(true)}
            className="rounded-full border border-line px-4 py-2 uppercase tracking-[0.1em] text-mute hover:border-acid hover:text-acid"
          >
            Restore default
          </button>
        </div>
      )}

      <div className="relative pl-8 md:pl-12">
        <div className="absolute left-0 top-0 bottom-0 w-px bg-line" />

        {items.length === 0 ? (
          <p className="py-10 text-mute text-sm">
            {DAY_NAMES[selectedDay]} has no items yet. {editMode ? "Add one above." : "Switch to edit mode to add one."}
          </p>
        ) : (
          <div className="flex flex-col gap-0">
            {items.map((item, i) => (
              <ScheduleItem
                key={item.id}
                item={item}
                editMode={editMode}
                isFirst={i === 0}
                isLast={i === items.length - 1}
                onEdit={() => setFormMode({ kind: "edit", item })}
                onDelete={() => setConfirmDelete(item.id)}
                onMoveUp={() => handleMove(item.id, -1)}
                onMoveDown={() => handleMove(item.id, 1)}
              />
            ))}
          </div>
        )}
      </div>

      {formMode && (
        <ScheduleItemForm
          title={formMode.kind === "add" ? "Add item" : "Edit item"}
          submitLabel={formMode.kind === "add" ? "Add item" : "Save changes"}
          submitting={formSubmitting}
          error={formError}
          initial={
            formMode.kind === "edit"
              ? {
                  title: formMode.item.title,
                  description: formMode.item.description,
                  start_time: formMode.item.start_time.slice(0, 5),
                  end_time: formMode.item.end_time.slice(0, 5),
                  category: formMode.item.category,
                }
              : undefined
          }
          onCancel={() => {
            setFormMode(null);
            setFormError(null);
          }}
          onSubmit={handleFormSubmit}
        />
      )}

      {confirmDelete && (
        <ConfirmDialog
          message="Delete this item? This can't be undone."
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => handleDelete(confirmDelete)}
        />
      )}

      {confirmRestore && (
        <ConfirmDialog
          message={`Restore ${DAY_NAMES[selectedDay]} to the default MYDAY timetable? Your edits to this day will be replaced.`}
          confirmLabel="Restore"
          onCancel={() => setConfirmRestore(false)}
          onConfirm={handleRestore}
        />
      )}
    </div>
  );
}

function SaveIndicator({ status, error }: { status: SaveStatus; error: string | null }) {
  if (status === "idle") return null;
  if (status === "saving") {
    return <span className="font-mono text-[10px] tracking-[0.15em] text-mute">SAVING…</span>;
  }
  if (status === "saved") {
    return <span className="font-mono text-[10px] tracking-[0.15em] text-acid">SAVED</span>;
  }
  return (
    <span className="font-mono text-[10px] tracking-[0.15em] text-red-400" title={error ?? undefined}>
      SAVE ERROR
    </span>
  );
}

function ConfirmDialog({
  message,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  message: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 backdrop-blur-sm px-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6">
        <p className="text-bone text-sm mb-6">{message}</p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-full border border-line px-4 py-2.5 text-sm uppercase tracking-[0.1em] text-mute hover:text-bone hover:border-bone"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 rounded-full bg-red-400/90 px-4 py-2.5 text-sm uppercase tracking-[0.1em] text-ink font-medium hover:bg-red-400"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
