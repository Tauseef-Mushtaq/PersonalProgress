"use client";

import { useEffect } from "react";
import { ensureGsapRegistered } from "@/lib/gsap";

export default function ScrollRefresh() {
  useEffect(() => {
    const { ScrollTrigger } = ensureGsapRegistered();

    const refresh = () => ScrollTrigger.refresh();

    let resizeTimer: ReturnType<typeof setTimeout>;
    const debouncedRefresh = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(refresh, 200);
    };

    window.addEventListener("load", refresh);
    window.addEventListener("resize", debouncedRefresh);

    // Fonts loading can shift layout heights used by pinned sections.
    if ("fonts" in document) {
      (document as any).fonts.ready.then(refresh);
    }

    const initialTimer = setTimeout(refresh, 500);

    return () => {
      window.removeEventListener("load", refresh);
      window.removeEventListener("resize", debouncedRefresh);
      clearTimeout(resizeTimer);
      clearTimeout(initialTimer);
    };
  }, []);

  return null;
}
