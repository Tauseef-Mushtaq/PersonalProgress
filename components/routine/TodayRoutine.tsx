"use client";

import { useState, useTransition } from "react";
import { toggleTaskCompletion } from "@/lib/daily/actions";
import { computeProgress, type DailyTask } from "@/lib/daily/types";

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
  return value.slice(0, 5);
}

type RowStatus = "idle" | "saving" | "error";

interface TodayRoutineProps {
  initialTasks: DailyTask[];
  dateLabel: string;
}

export default function TodayRoutine({ initialTasks, dateLabel }: TodayRoutineProps) {
  const [tasks, setTasks] = useState<DailyTask[]>(initialTasks);
  const [rowStatus, setRowStatus] = useState<Record<string, RowStatus>>({});
  const [, startTransition] = useTransition();

  const progress = computeProgress(tasks);

  function handleToggle(task: DailyTask) {
    const nextCompleted = !task.completed;

    // Optimistic: flip immediately, before the network round trip.
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? { ...t, completed: nextCompleted, completed_at: nextCompleted ? new Date().toISOString() : null }
          : t
      )
    );
    setRowStatus((s) => ({ ...s, [task.id]: "saving" }));

    startTransition(async () => {
      const result = await toggleTaskCompletion(task.id, nextCompleted);
      if (!result.ok) {
        // Revert on failure.
        setTasks((prev) =>
          prev.map((t) =>
            t.id === task.id
              ? { ...t, completed: task.completed, completed_at: task.completed_at }
              : t
          )
        );
        setRowStatus((s) => ({ ...s, [task.id]: "error" }));
        window.setTimeout(() => {
          setRowStatus((s) => ({ ...s, [task.id]: "idle" }));
        }, 2000);
        return;
      }
      setRowStatus((s) => ({ ...s, [task.id]: "idle" }));
    });
  }

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-xs tracking-[0.3em] text-acid mb-1">TODAY</p>
          <p className="text-mute text-sm">{dateLabel}</p>
        </div>
        {progress.total > 0 && (
          <div className="text-right">
            <p className="font-display text-2xl text-bone tabular-nums">
              {progress.completed} / {progress.total}
            </p>
            <p className="font-mono text-[10px] tracking-[0.2em] text-acidDim">
              {progress.percent}% DONE
            </p>
          </div>
        )}
      </div>

      {tasks.length === 0 ? (
        <p className="text-mute text-sm py-6">
          Nothing scheduled for today yet — set up Monday–Sunday below to get started.
        </p>
      ) : (
        <div className="flex flex-col gap-0">
          {tasks.map((task) => {
            const status = rowStatus[task.id] ?? "idle";
            return (
              <div
                key={task.id}
                className="flex items-center gap-4 py-3.5 border-b border-line/60"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={task.completed}
                  aria-label={task.completed ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
                  onClick={() => handleToggle(task)}
                  className={[
                    "shrink-0 h-6 w-6 rounded-md border flex items-center justify-center transition-colors",
                    task.completed
                      ? "border-acid bg-acid text-ink"
                      : "border-line text-transparent hover:border-acid/70",
                  ].join(" ")}
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" aria-hidden>
                    <path
                      d="M3 8.5L6.2 11.5L13 4.5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>

                <span className="font-mono text-xs text-mute w-24 shrink-0 tabular-nums">
                  {formatTime(task.start_time)}–{formatTime(task.end_time)}
                </span>

                <div className="flex-1 min-w-0">
                  <p
                    className={[
                      "text-base transition-colors truncate",
                      task.completed ? "text-mute line-through decoration-line" : "text-bone",
                    ].join(" ")}
                  >
                    {task.title}
                  </p>
                  <span className="font-mono text-[10px] tracking-[0.2em] text-acidDim">
                    {CATEGORY_LABEL[task.category] ?? task.category.toUpperCase()}
                  </span>
                </div>

                {status === "error" && (
                  <span className="font-mono text-[10px] tracking-[0.15em] text-red-400 shrink-0">
                    ERROR
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
