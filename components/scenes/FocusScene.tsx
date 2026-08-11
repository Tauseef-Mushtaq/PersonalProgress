"use client";

import { useEffect, useRef } from "react";
import { ensureGsapRegistered } from "@/lib/gsap";
import { formatHoursLabel } from "@/lib/focus/types";

const WORDS = ["TIME", "CONCENTRATION", "DEEP WORK"];

// Demo fallback for logged-out visitors only — never used once a real
// today's-focus value is available (see FocusSceneProps.todayFocusSeconds
// below). 3.5 hours, matching the hydration/fitness scenes' demo pattern.
const DEMO_FOCUS_SECONDS = 3.5 * 3600;

interface FocusSceneProps {
  /**
   * Today's real total completed focus time in seconds, when known
   * (logged-in visitor). Falls back to a demo value for logged-out
   * visitors / first-time loads so the section never looks broken or
   * empty.
   */
  todayFocusSeconds?: number;
}

export default function FocusScene({ todayFocusSeconds }: FocusSceneProps) {
  const seconds = todayFocusSeconds ?? DEMO_FOCUS_SECONDS;
  const isReal = todayFocusSeconds !== undefined;
  const wrapRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const wordRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const { gsap, ScrollTrigger } = ensureGsapRegistered();

    const ctx = gsap.context(() => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (reduced) {
        // Show all words stacked statically.
        wordRefs.current.forEach((w) => {
          if (w) gsap.set(w, { opacity: 1, y: 0 });
        });
        return;
      }

      wordRefs.current.forEach((w) => {
        if (w) gsap.set(w, { opacity: 0, y: 40 });
      });
      if (wordRefs.current[0]) gsap.set(wordRefs.current[0], { opacity: 1, y: 0 });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: wrapRef.current,
          start: "top top",
          end: "+=240%",
          scrub: 0.7,
          pin: pinRef.current,
          pinSpacing: true,
        },
      });

      for (let i = 0; i < WORDS.length - 1; i++) {
        tl.to(wordRefs.current[i], { opacity: 0, y: -40, ease: "none" }, i)
          .fromTo(
            wordRefs.current[i + 1],
            { opacity: 0, y: 40 },
            { opacity: 1, y: 0, ease: "none" },
            i
          );
      }
    }, wrapRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={wrapRef} className="relative bg-ink">
      <div
        ref={pinRef}
        className="relative h-screen flex flex-col items-center justify-center overflow-hidden"
      >
        <span className="font-mono text-acid text-sm tracking-[0.3em] absolute top-16 md:top-24">
          04 — FOCUS
        </span>
        <div className="relative h-[20vw] md:h-[10vw] flex items-center justify-center w-full">
          {WORDS.map((w, i) => (
            <div
              key={w}
              ref={(el) => { wordRefs.current[i] = el; }}
              className="absolute font-display uppercase text-[13vw] md:text-[6vw] leading-none text-bone will-change-transform text-center px-4"
            >
              {w}
            </div>
          ))}
        </div>
        <p className="absolute bottom-16 md:bottom-24 max-w-sm text-center text-mute text-sm md:text-base px-6">
          <span className="text-bone font-mono">{formatHoursLabel(seconds)}</span>{" "}
          {isReal ? "focused today." : "focused — an average day."}
        </p>
      </div>
    </div>
  );
}
