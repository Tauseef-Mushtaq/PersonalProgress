'use client';

import Image from 'next/image';
import { useEffect, useRef } from 'react';
import { ensureGsapRegistered } from '@/lib/gsap';

type Metric = {
  label: string;
  value: string;
  className: string; // positioning classes
  mobile?: boolean; // show in the compact mobile row too
};

const PLACEHOLDER_METRICS: Metric[] = [
  {
    label: 'HYDRATION',
    value: '8 / 14',
    className: 'left-[4%] bottom-[32%] md:left-[6%] md:bottom-[30%]',
    mobile: true,
  },
  {
    label: 'DAILY TASKS',
    value: '8 / 12',
    className: 'left-[24%] bottom-[12%] md:left-[27%] md:bottom-[13%]',
  },
  {
    label: 'FOCUS',
    value: '3.5 HRS',
    className: 'right-[24%] bottom-[12%] md:right-[27%] md:bottom-[13%]',
  },
  {
    label: 'DAY SCORE',
    value: '87%',
    className: 'right-[4%] bottom-[32%] md:right-[6%] md:bottom-[30%]',
    mobile: true,
  },
];

interface HeroProps {
  /**
   * Real "completed / total" for today, when known (logged-in visitor).
   * Focus stays as a marketing placeholder until its own homepage
   * metric is wired in — Daily Tasks, Hydration, and Day Score are wired
   * to live data.
   */
  dailyTasksValue?: string;
  /** Real "glasses / goal" for today, when known (logged-in visitor). */
  hydrationValue?: string;
  /** Real day score (0-100) for today, when known (logged-in visitor). */
  dayScore?: number;
}

export default function Hero({ dailyTasksValue, hydrationValue, dayScore }: HeroProps) {
  const METRICS: Metric[] = PLACEHOLDER_METRICS.map((m) => {
    if (m.label === 'DAILY TASKS' && dailyTasksValue) return { ...m, value: dailyTasksValue };
    if (m.label === 'HYDRATION' && hydrationValue) return { ...m, value: hydrationValue };
    if (m.label === 'DAY SCORE' && dayScore !== undefined) return { ...m, value: `${dayScore}%` };
    return m;
  });

  const wrapRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const lineARef = useRef<HTMLDivElement>(null);
  const lineBRef = useRef<HTMLDivElement>(null);
  const subRef = useRef<HTMLParagraphElement>(null);
  const kickerRef = useRef<HTMLParagraphElement>(null);
  const imgWrapRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const labelRefs = useRef<Array<HTMLDivElement | null>>([]);
  const mobileRowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const { gsap, ScrollTrigger } = ensureGsapRegistered();

    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add(
        {
          isDesktop: '(min-width: 768px)',
          isMobile: '(max-width: 767px)',
          reduced: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { isMobile, reduced } = context.conditions as {
            isMobile: boolean;
            reduced: boolean;
          };

          if (reduced) return; // keep hero fully static

          // Depth multiplier per layer — background slowest, cards fastest.
          const d = isMobile ? 0.5 : 1;

          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: wrapRef.current,
              start: 'top top',
              end: isMobile ? '+=170%' : '+=240%',
              scrub: 0.5,
              pin: pinRef.current,
              pinSpacing: true,
              anticipatePin: 1,
            },
          });

          // LAYER 0 — background wash: very slow drift + darken.
          tl.to(bgRef.current, { yPercent: -8 * d, ease: 'none' }, 0);

          // LAYER 1 — hero image: camera push-through. Scale + xy shift
          // together (not a plain zoom) so it reads as a moving shot.
          tl.to(
            imgWrapRef.current,
            {
              scale: 1.32,
              xPercent: -6 * d,
              yPercent: -16 * d,
              ease: 'none',
            },
            0,
          ).to(imgWrapRef.current, { opacity: 0.28, ease: 'none' }, 0.5);

          // LAYER 2 — headline: the two lines pull apart in opposite
          // directions to create real depth, not a single moving block.
          tl.to(
            kickerRef.current,
            { yPercent: -140 * d, opacity: 0, ease: 'none' },
            0,
          )
            .to(
              lineARef.current,
              {
                xPercent: -18 * d,
                yPercent: -90 * d,
                scale: 0.92,
                opacity: 0,
                ease: 'none',
              },
              0,
            )
            .to(
              lineBRef.current,
              {
                xPercent: 14 * d,
                yPercent: 70 * d,
                scale: 1.06,
                opacity: 0,
                ease: 'none',
              },
              0.05,
            )
            .to(
              subRef.current,
              { yPercent: 60 * d, opacity: 0, ease: 'none' },
              0.08,
            );

          // LAYER 3 — floating cards: fastest layer, biggest travel,
          // each on its own path so they scatter rather than slide as a unit.
          const cardMotions = [
            { x: -130, y: -110, rotate: -9, scale: 0.88 },
            { x: 140, y: -80, rotate: 8, scale: 0.9 },
            { x: -120, y: 100, rotate: 7, scale: 0.88 },
            { x: 130, y: 110, rotate: -8, scale: 0.9 },
          ];
          cardRefs.current.forEach((el, i) => {
            if (!el) return;
            const m = cardMotions[i % cardMotions.length];
            tl.to(
              el,
              {
                x: m.x * d,
                y: m.y * d,
                rotate: m.rotate,
                scale: m.scale,
                opacity: 0,
                ease: 'none',
              },
              0.04 * i,
            );
          });

          // Mobile compact metric row exits downward as a group.
          if (mobileRowRef.current) {
            tl.to(
              mobileRowRef.current,
              { yPercent: 60, opacity: 0, ease: 'none' },
              0.1,
            );
          }

          // Side labels drift apart.
          labelRefs.current.forEach((el, i) => {
            if (!el) return;
            tl.to(
              el,
              {
                xPercent: i % 2 === 0 ? -60 * d : 60 * d,
                opacity: 0,
                ease: 'none',
              },
              0,
            );
          });

          // Whole scene eases back + darkens right at the end so the
          // Routine chapter reads as arriving on top of it.
          tl.to(pinRef.current, { scale: 0.94, ease: 'none' }, 0.72);
        },
      );
    }, wrapRef);

    return () => ctx.revert();
  }, []);

  return (
    <section id='top' ref={wrapRef} className='relative h-[280vh] md:h-[340vh]'>
      <div
        ref={pinRef}
        className='relative h-[100svh] w-full overflow-hidden bg-ink grain'
      >
        {/* Layer 0 — background wash */}
        <div ref={bgRef} className='absolute inset-0 bg-ink' />

        {/* Layer 1 — hero image */}
        <div
          ref={imgWrapRef}
          className='absolute inset-0 will-change-transform'
        >
          <Image
            src='/images/hero.png'
            alt='A person checking their watch, cinematic dark portrait'
            fill
            priority
            sizes='100vw'
            className='object-cover object-[center_30%] sm:object-[65%_18%] md:object-[68%_center]'
          />
          <div className='absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-ink/50 md:to-ink/40' />
          <div className='absolute inset-0 bg-gradient-to-r from-ink/85 via-ink/10 to-transparent hidden md:block' />
          <div className='absolute inset-0 bg-gradient-to-b from-ink/70 via-transparent to-ink/70 md:hidden' />
        </div>

        {/* Side labels — desktop only, mobile has no room for these */}
        <div
          ref={(el) => {
            labelRefs.current[0] = el;
          }}
          className='absolute left-8 top-1/2 -translate-y-1/2 hidden md:block'
        >
          <span className='font-mono text-[11px] tracking-[0.35em] text-mute [writing-mode:vertical-lr] rotate-180'>
            DISCIPLINE
          </span>
        </div>
        <div
          ref={(el) => {
            labelRefs.current[1] = el;
          }}
          className='absolute right-8 top-1/2 -translate-y-1/2 hidden md:block'
        >
          <span className='font-mono text-[11px] tracking-[0.35em] text-mute [writing-mode:vertical-lr]'>
            MOMENTUM
          </span>
        </div>

        {/* Headline block — stacked mobile-first */}
        <div className='absolute inset-x-0 top-[8%] sm:top-[12%] md:top-[14%] px-5 sm:px-8 md:px-12 md:max-w-[62%]'>
          <p
            ref={kickerRef}
            className='font-mono text-[11px] sm:text-xs md:text-sm tracking-[0.4em] text-acid mb-3 md:mb-4 will-change-transform'
          >
            MYDAY
          </p>
          <h1 className='font-display uppercase leading-[0.86] tracking-tightest text-bone'>
            <div
              ref={lineARef}
              className='text-[clamp(2.4rem,11vw,6rem)] will-change-transform'
            >
              Own your
            </div>
            <div
              ref={lineBRef}
              className='text-[clamp(2.4rem,11vw,6rem)] will-change-transform'
            >
              every day.
            </div>
          </h1>
          <p
            ref={subRef}
            className='mt-5 md:mt-6 max-w-xs sm:max-w-sm md:max-w-md text-sm md:text-base text-mute will-change-transform'
          >
            One place for your routine, hydration, fitness, focus and progress —
            built around a single idea: time becomes discipline.
          </p>
        </div>

        {/* Desktop floating metric cards */}
        {METRICS.map((m, i) => (
          <div
            key={m.label}
            ref={(el) => {
              cardRefs.current[i] = el;
            }}
            className={`absolute ${m.className} will-change-transform hidden md:block`}
          >
            <div className='rounded-2xl border border-line bg-surface/60 backdrop-blur-md px-4 py-3 shadow-[0_8px_30px_rgba(0,0,0,0.4)]'>
              <p className='font-mono text-[10px] tracking-[0.25em] text-mute'>
                {m.label}
              </p>
              <p className='font-display text-xl text-bone mt-1'>{m.value}</p>
            </div>
          </div>
        ))}

        {/* Mobile compact metric row — only 2 cards, inline, never covering the subject */}
        <div
          ref={mobileRowRef}
          className='absolute bottom-16 inset-x-0 px-5 flex gap-3 md:hidden'
        >
          {METRICS.filter((m) => m.mobile).map((m) => (
            <div
              key={m.label}
              className='flex-1 rounded-xl border border-line bg-surface/70 backdrop-blur-md px-3 py-2.5'
            >
              <p className='font-mono text-[9px] tracking-[0.2em] text-mute'>
                {m.label}
              </p>
              <p className='font-display text-lg text-bone mt-0.5'>{m.value}</p>
            </div>
          ))}
        </div>

        {/* Scroll cue */}
        <div className='absolute bottom-5 md:bottom-8 inset-x-0 flex justify-center'>
          <span className='font-mono text-[10px] tracking-[0.3em] text-mute'>
            SCROLL
          </span>
        </div>
      </div>
    </section>
  );
}
