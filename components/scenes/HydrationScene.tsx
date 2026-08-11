"use client";

import { useEffect, useRef } from "react";
import { ensureGsapRegistered } from "@/lib/gsap";
import { HYDRATION_GOAL } from "@/lib/hydration/types";

const GOAL = HYDRATION_GOAL;

interface HydrationSceneProps {
  /**
   * Today's real glass count, when known (logged-in visitor who has
   * already logged hydration today). Falls back to a demo value for
   * logged-out visitors / first-time loads so the section never looks
   * broken or empty.
   */
  value?: number;
}

export default function HydrationScene({ value }: HydrationSceneProps) {
  const filledCount = Math.max(0, Math.min(GOAL, value ?? 8));

  const sectionRef = useRef<HTMLElement>(null);
  const glassRefs = useRef<Array<HTMLDivElement | null>>([]);
  const fillRefs = useRef<Array<HTMLDivElement | null>>([]);
  const counterRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const { gsap, ScrollTrigger } = ensureGsapRegistered();

    const ctx = gsap.context(() => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return;

      const counterState = { value: 0 };

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 85%",
          end: "bottom 30%",
          scrub: 0.4,
        },
      });

      glassRefs.current.forEach((glass, i) => {
        if (!glass) return;
        tl.fromTo(
          glass,
          { y: 60, opacity: 0.1, scale: 0.85 },
          { y: 0, opacity: 1, scale: 1, ease: "none" },
          i * 0.06
        );
      });

      // Only glasses within the real filled count animate their fill —
      // the rest stay visually empty, matching the actual state.
      fillRefs.current.forEach((fill, i) => {
        if (!fill) return;
        if (i >= filledCount) {
          gsap.set(fill, { scaleY: 0 });
          return;
        }
        tl.fromTo(
          fill,
          { scaleY: 0 },
          { scaleY: 1, ease: "none", transformOrigin: "bottom" },
          i * 0.06
        );
      });

      tl.to(
        counterState,
        {
          value: filledCount,
          ease: "none",
          onUpdate: () => {
            if (counterRef.current) {
              counterRef.current.textContent = String(Math.round(counterState.value));
            }
          },
        },
        0
      );
    }, sectionRef);

    return () => ctx.revert();
  }, [filledCount]);

  return (
    <section
      id="hydration"
      ref={sectionRef}
      className="relative bg-ink py-32 md:py-40 overflow-hidden"
    >
      <div className="max-w-[1600px] mx-auto px-6 md:px-12">
        <div className="grid md:grid-cols-[1fr_1.2fr] gap-10 md:gap-16 items-start">
          <div>
            <span className="font-mono text-acid text-sm tracking-[0.3em]">
              02 — HYDRATION
            </span>
            <h2 className="font-display uppercase leading-[0.85] text-[13vw] md:text-[5vw] mt-4 text-bone">
              Stay
              <br />
              hydrated
            </h2>
            <p className="mt-6 max-w-sm text-mute text-sm md:text-base">
              A simple daily goal: {GOAL} glasses. Every glass you log fills
              in below, and the count updates as you go.
            </p>
            <p className="mt-10 font-mono text-6xl md:text-7xl text-bone">
              <span ref={counterRef}>0</span>
              <span className="text-mute text-2xl md:text-3xl"> / {GOAL}</span>
            </p>
          </div>

          <div className="grid grid-cols-7 gap-3 md:gap-4">
            {Array.from({ length: GOAL }).map((_, i) => (
              <div
                key={i}
                ref={(el) => { glassRefs.current[i] = el; }}
                className="relative aspect-[2/3] rounded-b-xl rounded-t-md border border-line bg-surface/40 overflow-hidden will-change-transform"
              >
                <div
                  ref={(el) => { fillRefs.current[i] = el; }}
                  className="absolute inset-x-0 bottom-0 top-0 bg-gradient-to-t from-acid/80 to-acid/30 origin-bottom"
                />
                <span className="absolute bottom-1 inset-x-0 text-center font-mono text-[9px] text-ink/70 mix-blend-luminosity">
                  {i + 1}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
