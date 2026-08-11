import type { DailyProgress, WeeklyProgressDay } from "@/lib/progress/types";
import { formatFocusDuration } from "@/lib/progress/types";

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

interface ProgressDashboardProps {
  progress: DailyProgress;
  week: WeeklyProgressDay[];
  /** "YYYY-MM-DD" for today, used to know which week-day cell is "today". */
  todayDate: string;
}

export default function ProgressDashboard({ progress, week, todayDate }: ProgressDashboardProps) {
  const { routine, hydration, fitness, focus, dayScore } = progress;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6 mb-8">
        <div>
          <p className="font-mono text-xs tracking-[0.3em] text-acid mb-1">PROGRESS</p>
          <p className="text-mute text-sm">Today&apos;s day score</p>
        </div>
        <div className="text-left sm:text-right">
          <p className="font-display text-5xl md:text-6xl text-bone tabular-nums leading-none">
            {dayScore}
            <span className="text-mute text-2xl md:text-3xl">%</span>
          </p>
          <p className="mt-1 font-mono text-[10px] tracking-[0.2em] text-mute">DAY SCORE</p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-10">
        <div className="rounded-xl border border-line bg-ink/40 p-4">
          <p className="font-mono text-[10px] tracking-[0.2em] text-acidDim">ROUTINE</p>
          <p className="font-display text-xl md:text-2xl text-bone mt-2 tabular-nums">
            {routine.completed} / {routine.total}
          </p>
          <p className="text-mute text-xs mt-0.5">{routine.percentage}%</p>
        </div>

        <div className="rounded-xl border border-line bg-ink/40 p-4">
          <p className="font-mono text-[10px] tracking-[0.2em] text-acidDim">HYDRATION</p>
          <p className="font-display text-xl md:text-2xl text-bone mt-2 tabular-nums">
            {hydration.glasses} / {hydration.goal}
          </p>
          <p className="text-mute text-xs mt-0.5">{hydration.percentage}%</p>
        </div>

        <div className="rounded-xl border border-line bg-ink/40 p-4">
          <p className="font-mono text-[10px] tracking-[0.2em] text-acidDim">FITNESS</p>
          <p className="font-display text-xl md:text-2xl text-bone mt-2">
            {fitness.completed ? "Done" : "Not yet"}
          </p>
          <p className="text-mute text-xs mt-0.5">{fitness.percentage}%</p>
        </div>

        <div className="rounded-xl border border-line bg-ink/40 p-4">
          <p className="font-mono text-[10px] tracking-[0.2em] text-acidDim">FOCUS</p>
          <p className="font-display text-xl md:text-2xl text-bone mt-2 tabular-nums">
            {formatFocusDuration(focus.seconds)}
          </p>
          <p className="text-mute text-xs mt-0.5">{focus.percentage}% of target</p>
        </div>
      </div>

      <div>
        <p className="font-mono text-xs tracking-[0.3em] text-acid mb-3">THIS WEEK</p>
        <div className="grid grid-cols-7 gap-1.5 sm:gap-3">
          {week.map((day, i) => {
            const isToday = day.date === todayDate;
            return (
              <div
                key={day.date}
                className={[
                  "flex flex-col items-center justify-center gap-1 rounded-xl border min-w-0 py-2.5",
                  "border-line bg-surface/40",
                  isToday ? "ring-1 ring-acid/50" : "",
                ].join(" ")}
              >
                <span className="font-mono text-[10px] sm:text-xs text-mute">
                  {DAY_LETTERS[i]}
                </span>
                <span className="font-display text-xs sm:text-sm text-bone tabular-nums">
                  {day.dayScore}%
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
