"use client";

import { useEffect, useRef } from "react";
import { ensureGsapRegistered } from "@/lib/gsap";
import { formatFocusDuration, HYDRATION_GOAL_GLASSES } from "@/lib/progress/types";
import type { DailyProgress } from "@/lib/progress/types";

// Demo fallback for logged-out visitors only — never used once a real
// DailyProgress is available (see ProgressSceneProps.progress below).
// Mirrors the shape of lib/progress/types.ts's DailyProgress so the
// section renders identically either way.
const DEMO_PROGRESS: DailyProgress = {
  date: "",
  routine: { completed: 16, total: 20, percentage: 83 },
  hydration: { glasses: 8, goal: HYDRATION_GOAL_GLASSES, percentage: 57 },
  fitness: { completed: false, percentage: 71 },
  focus: { seconds: 3.5 * 3600, goalSeconds: 2 * 3600, percentage: 100 },
  dayScore: 87,
};

interface ProgressSceneProps {
  /**
   * Today's real progress breakdown, when known (logged-in visitor).
   * Falls back to DEMO_PROGRESS for logged-out visitors / first-time
   * loads so the section never looks broken or empty.
   */
  progress?: DailyProgress;
}

export default function ProgressScene({ progress }: ProgressSceneProps) {
  const data = progress ?? DEMO_PROGRESS;
  const isReal = progress !== undefined;

  const STATS = [
    {
      label: "ROUTINE",
      value: `${data.routine.percentage}%`,
      detail: `${data.routine.completed} / ${data.routine.total} tasks completed`,
    },
    {
      label: "HYDRATION",
      value: `${data.hydration.glasses} / ${data.hydration.goal}`,
      detail: "glasses today",
    },
    {
      label: "FITNESS",
      value: isReal ? (data.fitness.completed ? "Done" : "Not yet") : "5 / 7",
      detail: isReal ? "today's workout" : "active days this week",
    },
    {
      label: "FOCUS",
      value: formatFocusDuration(data.focus.seconds),
      detail: "deep work logged",
    },
  ];

  const sectionRef = useRef<HTMLElement>(null);
  const scoreRef = useRef<HTMLSpanElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const ringRef = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const { gsap, ScrollTrigger } = ensureGsapRegistered();
    const CIRCUMFERENCE = 2 * Math.PI * 54;
    const score = data.dayScore;

    const ctx = gsap.context(() => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (ringRef.current) {
        gsap.set(ringRef.current, {
          strokeDasharray: CIRCUMFERENCE,
          strokeDashoffset: reduced
            ? CIRCUMFERENCE * (1 - score / 100)
            : CIRCUMFERENCE,
        });
      }

      if (reduced) {
        if (scoreRef.current) scoreRef.current.textContent = String(score);
        cardRefs.current.forEach((c) => c && gsap.set(c, { opacity: 1, y: 0 }));
        return;
      }

      const state = { score: 0 };
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 70%",
          end: "bottom 50%",
          scrub: 0.5,
        },
      });

      tl.to(
        state,
        {
          score,
          ease: "none",
          onUpdate: () => {
            if (scoreRef.current) {
              scoreRef.current.textContent = String(Math.round(state.score));
            }
            if (ringRef.current) {
              const offset = CIRCUMFERENCE * (1 - state.score / 100);
              ringRef.current.setAttribute("stroke-dashoffset", String(offset));
            }
          },
        },
        0
      );

      cardRefs.current.forEach((card, i) => {
        if (!card) return;
        tl.fromTo(
          card,
          { y: 70, opacity: 0.1, scale: 0.92 },
          { y: 0, opacity: 1, scale: 1, ease: "none" },
          i * 0.15
        );
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [data.dayScore]);

  return (
    <section
      id="progress"
      ref={sectionRef}
      className="relative bg-charcoal py-32 md:py-40"
    >
      <div className="max-w-[1600px] mx-auto px-6 md:px-12">
        <span className="font-mono text-acid text-sm tracking-[0.3em]">
          05 — PROGRESS
        </span>
        <h2 className="font-display uppercase leading-[0.85] text-[13vw] md:text-[6vw] mt-4 text-bone">
          The full
          <br />
          picture
        </h2>

        <div className="mt-16 grid md:grid-cols-[auto_1fr] gap-12 md:gap-20 items-center">
          <div className="relative w-44 h-44 md:w-56 md:h-56 mx-auto md:mx-0 shrink-0">
            <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
              <circle cx="60" cy="60" r="54" fill="none" stroke="#2c2d22" strokeWidth="6" />
              <circle
                ref={ringRef}
                cx="60"
                cy="60"
                r="54"
                fill="none"
                stroke="#d7ff3f"
                strokeWidth="6"
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-4xl md:text-5xl text-bone">
                <span ref={scoreRef}>0</span>%
              </span>
              <span className="font-mono text-[10px] tracking-[0.2em] text-mute mt-1">
                DAY SCORE
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 md:gap-6">
            {STATS.map((s, i) => (
              <div
                key={s.label}
                ref={(el) => { cardRefs.current[i] = el; }}
                className="rounded-2xl border border-line bg-surface/40 p-5 md:p-6 will-change-transform"
              >
                <p className="font-mono text-[10px] tracking-[0.25em] text-mute">
                  {s.label}
                </p>
                <p className="font-display text-2xl md:text-3xl text-bone mt-2">
                  {s.value}
                </p>
                <p className="text-xs text-mute mt-1">{s.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="mt-20 max-w-lg font-display uppercase text-xl md:text-2xl leading-tight text-bone">
          Your time becomes your routine. Your routine becomes your
          discipline. Your discipline becomes your{" "}
          <span className="text-acid">progress</span>.
        </p>
      </div>
    </section>
  );
}
