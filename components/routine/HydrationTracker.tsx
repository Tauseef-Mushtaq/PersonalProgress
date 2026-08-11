"use client";

import { useState, useTransition } from "react";
import { incrementHydration, decrementHydration } from "@/lib/hydration/actions";
import { HYDRATION_GOAL, clampGlasses } from "@/lib/hydration/types";

interface HydrationTrackerProps {
  initialGlasses: number;
}

export default function HydrationTracker({ initialGlasses }: HydrationTrackerProps) {
  const [glasses, setGlasses] = useState(clampGlasses(initialGlasses));
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // A tap on any empty glass fills the next one; a tap on the latest
  // filled glass empties it. Every other glass is inert.
  function handleGlassClick(index: number) {
    const isLatestFilled = index === glasses - 1;
    const isNextEmpty = index === glasses;
    if (!isLatestFilled && !isNextEmpty) return;

    const delta: 1 | -1 = isNextEmpty ? 1 : -1;
    const previous = glasses;
    const next = clampGlasses(glasses + delta);
    if (next === previous) return;

    setGlasses(next);
    setError(null);

    startTransition(async () => {
      const result = delta === 1 ? await incrementHydration() : await decrementHydration();
      if (!result.ok) {
        setGlasses(previous);
        setError(result.error);
        window.setTimeout(() => setError(null), 3000);
        return;
      }
      // Reconcile with the server's clamped value in case of a race.
      setGlasses(clampGlasses(result.glasses));
    });
  }

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-xs tracking-[0.3em] text-acid mb-1">HYDRATION</p>
          <p className="text-mute text-sm">Tap a glass to log or undo.</p>
        </div>
        <p className="font-display text-3xl text-bone tabular-nums">
          {glasses} <span className="text-mute text-lg">/ {HYDRATION_GOAL}</span>
        </p>
      </div>

      <div className="grid grid-cols-7 sm:grid-cols-7 gap-2.5 sm:gap-3">
        {Array.from({ length: HYDRATION_GOAL }).map((_, i) => {
          const filled = i < glasses;
          const isLatestFilled = i === glasses - 1;
          const isNextEmpty = i === glasses;
          const interactive = isLatestFilled || isNextEmpty;

          return (
            <button
              key={i}
              type="button"
              onClick={() => handleGlassClick(i)}
              disabled={!interactive}
              aria-label={
                filled ? `Remove glass ${i + 1}` : `Log glass ${i + 1}`
              }
              className={[
                "relative aspect-[2/3] rounded-b-lg rounded-t-md border overflow-hidden transition-colors",
                filled ? "border-acid bg-acid/20" : "border-line bg-surface/40",
                interactive ? "cursor-pointer hover:border-acid/70" : "cursor-default opacity-70",
              ].join(" ")}
            >
              {filled && (
                <div className="absolute inset-x-0 bottom-0 top-0 bg-gradient-to-t from-acid/80 to-acid/30" />
              )}
              <span className="absolute bottom-1 inset-x-0 text-center font-mono text-[9px] text-bone/70">
                {i + 1}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <p className="mt-3 font-mono text-[11px] tracking-[0.1em] text-red-400">{error}</p>
      )}
    </div>
  );
}
