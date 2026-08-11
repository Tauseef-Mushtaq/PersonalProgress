"use client";

import { useEffect, useRef } from "react";
import { ensureGsapRegistered } from "@/lib/gsap";
import { DEFAULT_TIMETABLE } from "@/lib/schedules/defaults";

/**
 * Strips a leading zero from the hour of a 24-hour "HH:MM" string, e.g.
 * "08:00" -> "8:00", "23:30" -> "23:30". Purely cosmetic, matches the
 * original cinematic copy's style without inventing a second time format.
 */
function trimHour(hhmm: string): string {
  const [h, m] = hhmm.split(":");
  return `${parseInt(h, 10)}:${m}`;
}

/**
 * This cinematic scene is a visual preview of the MYDAY default
 * timetable — it intentionally does NOT query Supabase (this is the
 * public marketing homepage, not the dashboard). To avoid maintaining
 * two independently-drifting copies of the same data, the displayed
 * list is derived from the same lib/schedules/defaults.ts used to seed
 * a real user's schedule in the database, formatted for display only.
 */
const ROUTINE = DEFAULT_TIMETABLE.map((block) => ({
  time: `${trimHour(block.start_time)} – ${trimHour(block.end_time)}`,
  task: block.title,
}));

export default function RoutineScene() {
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const headingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const { gsap, ScrollTrigger } = ensureGsapRegistered();

    const ctx = gsap.context(() => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return;

      // Heading arrives with a bit of weight as the chapter opens —
      // this is the visual "handoff" moment from the hero.
      gsap.fromTo(
        headingRef.current,
        { y: 60, opacity: 0.2 },
        {
          y: 0,
          opacity: 1,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 90%",
            end: "top 45%",
            scrub: 0.5,
          },
        }
      );

      // Timeline spine grows with scroll progress through the list.
      gsap.fromTo(
        lineRef.current,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: "none",
          transformOrigin: "top",
          scrollTrigger: {
            trigger: listRef.current,
            start: "top 80%",
            end: "bottom 50%",
            scrub: 0.4,
          },
        }
      );

      // Each row slides/fades into place as it approaches the viewport —
      // longer travel + wider scrub window than before for a slower,
      // more deliberate reveal.
      rowRefs.current.forEach((row) => {
        if (!row) return;
        gsap.fromTo(
          row,
          { x: 70, opacity: 0.1 },
          {
            x: 0,
            opacity: 1,
            ease: "none",
            scrollTrigger: {
              trigger: row,
              start: "top 92%",
              end: "top 55%",
              scrub: 0.4,
            },
          }
        );
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="routine"
      ref={sectionRef}
      className="relative bg-charcoal py-32 md:py-40"
    >
      <div className="max-w-[1600px] mx-auto px-6 md:px-12">
        <div className="grid md:grid-cols-[1fr_1.4fr] gap-10 md:gap-16">
          {/* Sticky heading column */}
          <div className="md:sticky md:top-28 self-start" ref={headingRef}>
            <span className="font-mono text-acid text-sm tracking-[0.3em]">
              01 — ROUTINE
            </span>
            <h2 className="font-display uppercase leading-[0.85] text-[13vw] md:text-[5vw] mt-4 text-bone">
              Your day
            </h2>
            <p className="mt-6 max-w-sm text-mute text-sm md:text-base">
              The same 24 hours, deliberately shaped. This is the default
              schedule MYDAY starts you with — every block editable once
              you're in.
            </p>
          </div>

          {/* Timeline list */}
          <div ref={listRef} className="relative pl-8 md:pl-12">
            <div
              ref={lineRef}
              className="absolute left-0 top-0 bottom-0 w-px bg-line origin-top"
            >
              <div className="absolute inset-0 bg-acid/60" />
            </div>

            <div className="flex flex-col gap-0">
              {ROUTINE.map((item, i) => (
                <div
                  key={item.time + i}
                  ref={(el) => { rowRefs.current[i] = el; }}
                  className="relative flex items-baseline gap-4 md:gap-8 py-4 border-b border-line/60 will-change-transform"
                >
                  <span className="absolute -left-8 md:-left-12 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-acid" />
                  <span className="font-mono text-xs md:text-sm text-mute w-28 md:w-36 shrink-0">
                    {item.time}
                  </span>
                  <span className="text-bone text-base md:text-lg">
                    {item.task}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
