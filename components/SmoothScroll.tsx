"use client";

import { useEffect, useRef } from "react";
import Lenis from "lenis";
import { ensureGsapRegistered, gsap, ScrollTrigger } from "@/lib/gsap";

/**
 * Wraps the app in a Lenis smooth-scroll instance and synchronizes it with
 * GSAP's ScrollTrigger so that scrub-based animations read from the same
 * scroll position Lenis is rendering. Falls back to native scrolling when
 * the user has requested reduced motion.
 */
export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const { gsap: g, ScrollTrigger: ST } = ensureGsapRegistered();

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      // Native scrolling only, no Lenis smoothing, ScrollTrigger still
      // works fine off native scroll events.
      return;
    }

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t: number) => 1 - Math.pow(1 - t, 3),
      smoothWheel: true,
      touchMultiplier: 1.4,
    });
    lenisRef.current = lenis;

    // Lenis drives the raf loop; ScrollTrigger listens to Lenis' scroll event
    // and lenis.raf is ticked from gsap's own ticker so both stay in lockstep.
    lenis.on("scroll", ST.update);

    g.ticker.add((time) => {
      lenis.raf(time * 1000);
    });
    g.ticker.lagSmoothing(0);

    return () => {
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  return <>{children}</>;
}
