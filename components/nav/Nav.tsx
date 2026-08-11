"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ensureGsapRegistered } from "@/lib/gsap";
import { createClient } from "@/lib/supabase/client";

const LINKS = [
  { href: "#routine", label: "Routine" },
  { href: "#fitness", label: "Fitness" },
  { href: "#progress", label: "Progress" },
];

export default function Nav() {
  const [active, setActive] = useState<string>("");
  const [solid, setSolid] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null); // null = unknown yet

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => setLoggedIn(!!data.user));

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoggedIn(!!session?.user);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const { ScrollTrigger } = ensureGsapRegistered();

    const solidTrigger = ScrollTrigger.create({
      start: 80,
      end: 99999,
      onUpdate: (self) => setSolid(self.scroll() > 80),
    });

    const sectionTriggers = LINKS.map(({ href }) => {
      const el = document.querySelector(href);
      if (!el) return null;
      return ScrollTrigger.create({
        trigger: el,
        start: "top center",
        end: "bottom center",
        onToggle: (self) => {
          if (self.isActive) setActive(href);
        },
      });
    });

    return () => {
      solidTrigger.kill();
      sectionTriggers.forEach((t) => t?.kill());
    };
  }, []);

  // Lock body scroll while the mobile menu is open.
  useEffect(() => {
    document.documentElement.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-colors duration-500 ${
        solid || menuOpen ? "bg-ink/90 backdrop-blur-md border-b border-line" : "bg-transparent"
      }`}
    >
      <nav className="max-w-[1600px] mx-auto flex items-center justify-between px-5 md:px-10 h-16 md:h-20">
        <a href="#top" className="font-display text-lg tracking-widest text-bone" onClick={() => setMenuOpen(false)}>
          MYDAY
        </a>

        {/* Desktop links */}
        <ul className="hidden md:flex items-center gap-8">
          {LINKS.map(({ href, label }) => (
            <li key={href}>
              <a
                href={href}
                className={`text-sm uppercase tracking-[0.15em] transition-colors ${
                  active === href ? "text-acid" : "text-mute hover:text-bone"
                }`}
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
        <Link
          href={loggedIn ? "/app" : "/login"}
          className="hidden md:inline-block text-xs uppercase tracking-[0.15em] border border-line rounded-full px-4 py-2 text-bone hover:border-acid hover:text-acid transition-colors"
        >
          {loggedIn ? "Dashboard" : "Log in"}
        </Link>

        {/* Mobile hamburger */}
        <button
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
          className="md:hidden relative w-9 h-9 flex flex-col items-center justify-center gap-[5px]"
        >
          <span
            className={`block h-px w-6 bg-bone transition-transform duration-300 ${
              menuOpen ? "translate-y-[6.5px] rotate-45" : ""
            }`}
          />
          <span
            className={`block h-px w-6 bg-bone transition-opacity duration-300 ${
              menuOpen ? "opacity-0" : "opacity-100"
            }`}
          />
          <span
            className={`block h-px w-6 bg-bone transition-transform duration-300 ${
              menuOpen ? "-translate-y-[6.5px] -rotate-45" : ""
            }`}
          />
        </button>
      </nav>

      {/* Mobile menu panel */}
      <div
        className={`md:hidden overflow-hidden transition-[max-height,opacity] duration-300 ease-out ${
          menuOpen ? "max-h-80 opacity-100" : "max-h-0 opacity-0"
        }`}
      >
        <ul className="px-5 pb-6 flex flex-col gap-1 border-t border-line">
          {LINKS.map(({ href, label }) => (
            <li key={href}>
              <a
                href={href}
                onClick={() => setMenuOpen(false)}
                className={`block py-3 text-base uppercase tracking-[0.15em] ${
                  active === href ? "text-acid" : "text-bone"
                }`}
              >
                {label}
              </a>
            </li>
          ))}
          <li className="pt-2">
            <Link
              href={loggedIn ? "/app" : "/login"}
              onClick={() => setMenuOpen(false)}
              className="block py-3 text-base uppercase tracking-[0.15em] text-acid"
            >
              {loggedIn ? "Dashboard" : "Log in"}
            </Link>
          </li>
        </ul>
      </div>
    </header>
  );
}
