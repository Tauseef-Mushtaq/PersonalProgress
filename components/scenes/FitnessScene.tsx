"use client";

import { useEffect, useRef } from "react";
import { ensureGsapRegistered } from "@/lib/gsap";

const WEEK = ["M", "T", "W", "T", "F", "S", "S"];
// Demo fallback for logged-out visitors only — never used once real
// weekly fitness data is available (see FitnessSceneProps.week below).
const DEMO_DONE = [true, true, false, true, true, true, false];

interface FitnessSceneProps {
  /**
   * Today's real weekly completion pattern, when known (logged-in
   * visitor). One boolean per day, Monday first. Falls back to a demo
   * pattern for logged-out visitors / first-time loads so the section
   * never looks broken or empty.
   */
  week?: boolean[];
  /** Real "completed / 7" count for the header line, when known. */
  completedCount?: number;
}

export default function FitnessScene({ week, completedCount }: FitnessSceneProps) {
  const done = week && week.length === 7 ? week : DEMO_DONE;
  const total = done.length;
  const count = completedCount ?? done.filter(Boolean).length;

  const sectionRef = useRef<HTMLElement>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const dayRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const { gsap, ScrollTrigger } = ensureGsapRegistered();

    const ctx = gsap.context(() => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return;

      gsap.fromTo(
        headRef.current,
        { x: -60, opacity: 0.2 },
        {
          x: 0,
          opacity: 1,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 80%",
            end: "top 35%",
            scrub: 0.5,
          },
        }
      );

      gsap.fromTo(
        barRef.current,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: "none",
          transformOrigin: "left",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 60%",
            end: "bottom 55%",
            scrub: 0.5,
          },
        }
      );

      dayRefs.current.forEach((el, i) => {
        if (!el) return;
        gsap.fromTo(
          el,
          { y: 30, opacity: 0.15 },
          {
            y: 0,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: sectionRef.current,
              start: "top 55%",
              end: "top 20%",
              scrub: 0.5,
            },
            delay: i * 0.02,
          }
        );
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [done]);

  return (
    <section
      id="fitness"
      ref={sectionRef}
      className="relative bg-charcoal py-32 md:py-40 overflow-hidden"
    >
      <div className="max-w-[1600px] mx-auto px-6 md:px-12">
        <span className="font-mono text-acid text-sm tracking-[0.3em]">
          03 — FITNESS
        </span>
        <h2
          ref={headRef}
          className="font-display uppercase leading-[0.85] text-[16vw] md:text-[7vw] mt-4 text-bone will-change-transform"
        >
          Move daily
        </h2>

        <div className="mt-16 grid md:grid-cols-[1.2fr_1fr] gap-12 items-end">
          <div>
            <p className="text-mute text-sm md:text-base max-w-md mb-6">
              Consistency over intensity. Log a session, keep the streak
              alive, watch the week fill in.
            </p>
            <div className="h-px w-full bg-line overflow-hidden">
              <div ref={barRef} className="h-full bg-acid" />
            </div>
            <p className="mt-3 font-mono text-xs text-mute tracking-[0.2em]">
              {count} / {total} DAYS ACTIVE THIS WEEK
            </p>
          </div>

          <div className="flex gap-1.5 sm:gap-3 justify-end">
            {WEEK.map((d, i) => (
              <div
                key={i}
                ref={(el) => { dayRefs.current[i] = el; }}
                className={`flex flex-col items-center justify-center w-9 h-9 sm:w-11 sm:h-11 md:w-14 md:h-14 rounded-full border will-change-transform shrink-0 ${
                  done[i]
                    ? "border-acid bg-acid/10 text-acid"
                    : "border-line text-mute"
                }`}
              >
                <span className="font-mono text-[10px] sm:text-xs">{d}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
