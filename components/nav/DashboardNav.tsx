"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Header/nav for the whole authenticated /app area. Deliberately a
 * separate component from components/nav/Nav.tsx: Nav.tsx is built
 * around the homepage's scroll-spy/solid-on-scroll/hash-link cinematic
 * behavior (ScrollTrigger, Lenis, #routine-style anchors), none of which
 * apply here. This nav is about real routes instead.
 *
 * - MYDAY brand -> "/" (the cinematic homepage), since / is the
 *   marketing entry point and /app is the application, not the other
 *   way around.
 * - Dashboard / Schedule / History / Progress -> real routes, each with
 *   a visible active state driven by the current pathname.
 * - Logout stays a plain <form method="post"> posting to
 *   /auth/signout, unchanged from the existing working implementation.
 */
const LINKS = [
  { href: "/app", label: "Dashboard" },
  { href: "/app/schedule", label: "Schedule" },
  { href: "/app/history", label: "History" },
  { href: "/app/progress", label: "Progress" },
] as const;

function isActive(pathname: string, href: string) {
  // "/app" itself should only be active on the exact route — otherwise
  // it would stay highlighted on every other /app/* page too.
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function DashboardNav() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-ink/90 backdrop-blur-md border-b border-line">
      <nav className="max-w-[1000px] mx-auto flex items-center justify-between px-6 h-16">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="font-display text-lg tracking-widest text-bone hover:text-acid transition-colors"
          >
            MYDAY
          </Link>

          <ul className="hidden md:flex items-center gap-1">
            {LINKS.map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={`px-3 py-2 rounded-full font-mono text-[11px] uppercase tracking-[0.15em] transition-colors ${
                      active
                        ? "bg-acid/10 text-acid"
                        : "text-mute hover:text-bone"
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex items-center gap-2">
          <form action="/auth/signout" method="post" className="hidden md:block">
            <button
              type="submit"
              className="rounded-full border border-line px-4 py-2 text-xs uppercase tracking-[0.1em] text-bone hover:border-acid hover:text-acid transition-colors"
            >
              Log out
            </button>
          </form>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            className="md:hidden inline-flex flex-col justify-center gap-1.5 w-9 h-9 items-center rounded-full border border-line text-bone"
          >
            <span
              className={`block h-px w-4 bg-current transition-transform ${
                menuOpen ? "translate-y-[3px] rotate-45" : ""
              }`}
            />
            <span
              className={`block h-px w-4 bg-current transition-opacity ${
                menuOpen ? "opacity-0" : "opacity-100"
              }`}
            />
            <span
              className={`block h-px w-4 bg-current transition-transform ${
                menuOpen ? "-translate-y-[3px] -rotate-45" : ""
              }`}
            />
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div className="md:hidden border-t border-line bg-ink px-6 py-4">
          <ul>
            {LINKS.map((link) => {
              const active = isActive(pathname, link.href);
              return (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`block py-3 text-base uppercase tracking-[0.15em] ${
                      active ? "text-acid" : "text-bone"
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
          <form action="/auth/signout" method="post" className="mt-2 pt-3 border-t border-line">
            <button
              type="submit"
              className="w-full text-left py-3 text-base uppercase tracking-[0.15em] text-mute hover:text-bone"
            >
              Log out
            </button>
          </form>
        </div>
      )}
    </header>
  );
}
