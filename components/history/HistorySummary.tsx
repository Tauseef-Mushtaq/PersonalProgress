import type { TrendSummary } from "@/lib/progress/trends";
import { formatFocusDuration } from "@/lib/progress/types";

interface HistorySummaryProps {
  summary: TrendSummary;
}

/**
 * Headline stats, each computed only from days that actually have data
 * (see getTrendSummary) — a stat is simply omitted rather than shown as
 * a fabricated 0 or 0% when the underlying days were never tracked.
 */
export default function HistorySummary({ summary }: HistorySummaryProps) {
  const cards: { label: string; value: string }[] = [];

  cards.push({
    label: "CURRENT STREAK",
    value: `${summary.currentStreak} ${summary.currentStreak === 1 ? "DAY" : "DAYS"}`,
  });

  if (summary.bestDayScore !== null) {
    cards.push({ label: "BEST DAY", value: `${summary.bestDayScore}%` });
  }
  if (summary.averageScore !== null) {
    cards.push({ label: "AVERAGE SCORE", value: `${summary.averageScore}%` });
  }
  if (summary.taskCompletion && summary.taskCompletion.total > 0) {
    const pct = Math.round((summary.taskCompletion.completed / summary.taskCompletion.total) * 100);
    cards.push({ label: "TASK COMPLETION", value: `${pct}%` });
  }
  if (summary.hydrationGoalDays) {
    cards.push({
      label: "HYDRATION GOAL",
      value: `${summary.hydrationGoalDays.met} / ${summary.hydrationGoalDays.trackedDays} DAYS`,
    });
  }
  if (summary.fitnessDays) {
    cards.push({
      label: "FITNESS",
      value: `${summary.fitnessDays.completed} / ${summary.fitnessDays.trackedDays} DAYS`,
    });
  }
  if (summary.focusTotalSeconds !== null) {
    cards.push({ label: "FOCUS", value: formatFocusDuration(summary.focusTotalSeconds).toUpperCase() });
  }

  if (cards.length === 0) {
    return <p className="text-mute text-sm">Nothing tracked in this period yet.</p>;
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
      {cards.map((card) => (
        <div key={card.label} className="rounded-xl border border-line bg-ink/40 p-4">
          <p className="font-mono text-[9px] tracking-[0.2em] text-acidDim">{card.label}</p>
          <p className="font-display text-xl md:text-2xl text-bone mt-2 tabular-nums">{card.value}</p>
        </div>
      ))}
    </div>
  );
}
