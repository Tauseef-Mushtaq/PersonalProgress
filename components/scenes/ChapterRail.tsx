"use client";

import { useEffect, useRef } from "react";
import { ensureGsapRegistered } from "@/lib/gsap";

const CHAPTERS = [
  { n: "01", label: "ROUTINE" },
  { n: "02", label: "HYDRATION" },
  { n: "03", label: "FITNESS" },
  { n: "04", label: "FOCUS" },
  { n: "05", label: "PROGRESS" },
];

/**
 * A pinned scene where normal vertical scrolling is translated into
 * horizontal motion of the chapter index — a short cinematic "camera pan"
 * between the Routine chapter and the rest of the journey.
 */
export default function ChapterRail() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const { gsap, ScrollTrigger } = ensureGsapRegistered();

    const ctx = gsap.context(() => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (reduced || !trackRef.current || !pinRef.current) return;

      const getDistance = () =>
        Math.max(0, trackRef.current!.scrollWidth - window.innerWidth);

      const tween = gsap.to(trackRef.current, {
        x: () => -getDistance(),
        ease: "none",
        scrollTrigger: {
          trigger: wrapRef.current,
          start: "top top",
          end: () => `+=${getDistance() + window.innerHeight * 1.6}`,
          scrub: 0.4,
          pin: pinRef.current,
          pinSpacing: true,
          invalidateOnRefresh: true,
        },
      });

      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
      };
    }, wrapRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={wrapRef} className="relative bg-ink">
      <div ref={pinRef} className="relative h-screen overflow-hidden">
        <div className="absolute inset-0 flex items-center">
          <div ref={trackRef} className="flex items-center gap-[8vw] px-[10vw] will-change-transform">
            {CHAPTERS.map((c) => (
              <div key={c.n} className="flex items-baseline gap-4 shrink-0">
                <span className="font-mono text-acid text-lg md:text-2xl">
                  {c.n}
                </span>
                <span className="font-display uppercase text-[14vw] md:text-[9vw] leading-none text-bone/10 [-webkit-text-stroke:1px_theme(colors.line)]">
                  {c.label}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="absolute bottom-10 inset-x-0 text-center">
          <span className="font-mono text-[10px] tracking-[0.3em] text-mute">
            THE JOURNEY THROUGH YOUR DAY
          </span>
        </div>
      </div>
    </div>
  );
}
