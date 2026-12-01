'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Check, CheckCircle2, Flame, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import '../habitly.css';

/* ----------------------------------------------------------------------- */
/* Data (aligned with landing page TodayCard & Daily streaks)              */
/* ----------------------------------------------------------------------- */

const PREVIEW_HABITS = [
  { id: 'run', label: 'Morning run', detail: '5 km' },
  { id: 'read', label: 'Read', detail: '20 pages' },
  { id: 'code', label: 'Write code', detail: '1 hour' },
];

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const BASE_STREAK = 126;

/* ----------------------------------------------------------------------- */
/* Small visual accents (exact match to landing page)                      */
/* ----------------------------------------------------------------------- */

function Sparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        d="M12 0c.8 6.2 5.8 11.2 12 12-6.2.8-11.2 5.8-12 12-.8-6.2-5.8-11.2-12-12C6.2 11.2 11.2 6.2 12 0Z"
        fill="currentColor"
      />
    </svg>
  );
}

function Logo() {
  return (
    <Link href="/" className="group inline-flex items-center gap-2.5" aria-label="Habitly home">
      <div className="relative h-8 w-8 flex-none transition-transform duration-300 group-hover:scale-105">
        <Image
          src="/habitly-mark.png"
          alt="Habitly Mark"
          width={64}
          height={64}
          className="h-full w-full object-contain"
          priority
        />
      </div>
      <Image
        src="/habitly-wordmark.png"
        alt="Habitly"
        width={120}
        height={26}
        className="h-5 w-auto object-contain transition-opacity duration-300 group-hover:opacity-90"
        priority
      />
    </Link>
  );
}

/* ----------------------------------------------------------------------- */
/* Left showcase card: Compact Habitly TodayCard + Daily streaks strip     */
/* ----------------------------------------------------------------------- */

function AuthPreviewCard() {
  const [done, setDone] = useState<Record<string, boolean>>({
    run: true,
    read: true,
    code: false,
  });
  const [touched, setTouched] = useState(false);

  const count = PREVIEW_HABITS.filter((h) => done[h.id]).length;
  const allDone = count === PREVIEW_HABITS.length;
  const streak = BASE_STREAK + (allDone ? 1 : 0);
  const remaining = PREVIEW_HABITS.length - count;

  function toggle(id: string) {
    setTouched(true);
    setDone((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  return (
    <div className="relative max-w-[440px]">
      <Sparkle className="hb-sparkle -left-3.5 -top-4 h-4 w-4 text-[color:var(--hb-emerald)] opacity-80" />
      <Sparkle className="hb-sparkle -right-2.5 top-1/3 h-3.5 w-3.5 text-[color:var(--hb-lime)] opacity-70" />

      <div className="hb-today p-4">
        {/* Streak header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Image
              src="/habitly-mark.png"
              alt="Streak flame"
              width={72}
              height={72}
              className="hb-flame h-9 w-9 object-contain"
              data-lit={allDone}
              data-bump={touched && allDone}
            />
            <div>
              <p className="text-[11px] font-medium text-[color:var(--hb-muted)]">Current streak</p>
              <p className="flex items-baseline gap-1.5">
                <span
                  key={streak}
                  className="hb-streak-num hb-display text-3xl font-bold leading-none"
                  data-bump={touched}
                >
                  {streak}
                </span>
                <span className="text-xs text-[color:var(--hb-muted)]">days</span>
              </p>
            </div>
          </div>

          <span
            className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors"
            style={{
              borderColor: allDone ? 'rgba(168,254,67,0.4)' : 'var(--hb-line-strong)',
              color: allDone ? 'var(--hb-lime)' : 'var(--hb-muted)',
              background: allDone ? 'rgba(168,254,67,0.08)' : 'transparent',
            }}
          >
            {allDone ? 'Streak extended' : 'Today'}
          </span>
        </div>

        {/* Segmented bar */}
        <div
          className="mt-2.5 grid grid-cols-3 gap-1.5"
          role="progressbar"
          aria-label="Preview habits completed"
          aria-valuemin={0}
          aria-valuemax={PREVIEW_HABITS.length}
          aria-valuenow={count}
        >
          {PREVIEW_HABITS.map((h, i) => (
            <div key={h.id} className="hb-seg !h-[5px]" data-on={i < count} />
          ))}
        </div>

        {/* Interactive checklist */}
        <ul className="mt-2.5 space-y-1.5">
          {PREVIEW_HABITS.map((h) => (
            <li key={h.id}>
              <label className="hb-habit !rounded-[12px] !px-3 !py-1.5">
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={done[h.id]}
                  onChange={() => toggle(h.id)}
                />
                <span className="hb-box !h-[22px] !w-[22px] !rounded-[6px]" aria-hidden="true">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
                <span className="hb-habit-text flex flex-1 items-baseline justify-between gap-3">
                  <strong className="text-[13px] font-semibold">{h.label}</strong>
                  <span className="text-[11px] text-[color:var(--hb-faint)]">{h.detail}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>

        <p className="mt-2 text-[11px] text-[color:var(--hb-muted)]" aria-live="polite">
          {allDone
            ? 'All done. Day 127 is in the books.'
            : `Finish the last ${remaining === 1 ? 'habit' : `${remaining} habits`} to make it day 127.`}
        </p>

        {/* Weekly streak nodes footer */}
        <div className="hb-inset mt-2.5 px-3 py-2.5">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[color:var(--hb-mint)]">
              <Flame className="h-3 w-3 text-[color:var(--hb-lime)]" aria-hidden="true" />
              Daily streaks
            </span>
            <span className="text-[color:var(--hb-faint)]">This week</span>
          </div>
          <ol className="grid grid-cols-7 gap-1.5" aria-label="This week">
            {WEEK.map((d, i) => {
              const isToday = i === 6;
              return (
                <li key={i} className="flex flex-col items-center gap-0.5">
                  <span
                    className="grid h-6 w-6 place-items-center rounded-full border"
                    style={
                      isToday && !allDone
                        ? {
                            borderColor: 'rgba(168,254,67,0.55)',
                            background: 'rgba(168,254,67,0.08)',
                          }
                        : {
                            borderColor: 'transparent',
                            background: 'var(--hb-flame)',
                            color: '#07140c',
                          }
                    }
                  >
                    {isToday && !allDone ? (
                      <Image
                        src="/habitly-mark.png"
                        alt="Today"
                        width={24}
                        height={24}
                        className="hb-flame h-3.5 w-3.5 object-contain"
                        data-lit="true"
                      />
                    ) : (
                      <Check className="h-3 w-3" strokeWidth={3} aria-label="Done" />
                    )}
                  </span>
                  <span className="text-[9.5px] text-[color:var(--hb-faint)]">{d}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------- */
/* Segmented Auth Switcher                                                 */
/* ----------------------------------------------------------------------- */

function AuthTabs({ isSignup }: { isSignup: boolean }) {
  const tabs = [
    { href: '/login', label: 'Sign in', active: !isSignup },
    { href: '/signup', label: 'Get started', active: isSignup },
  ];

  return (
    <div
      className="relative mb-2.5 grid grid-cols-2 rounded-[12px] border p-0.5"
      style={{
        borderColor: 'var(--hb-line-strong)',
        background: 'var(--hb-panel)',
      }}
    >
      {tabs.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={`relative z-10 rounded-[9px] py-1.5 text-center text-xs sm:text-[13px] font-semibold transition-colors ${
            t.active ? 'text-[#07140c]' : 'text-[color:var(--hb-muted)] hover:text-[#e8fff1]'
          }`}
        >
          {t.active && (
            <motion.span
              layoutId="auth-tab-pill"
              className="absolute inset-0 -z-10 rounded-[9px]"
              style={{ backgroundImage: 'var(--hb-flame)', backgroundColor: 'var(--hb-emerald)' }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            />
          )}
          {t.label}
        </Link>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------------- */
/* AuthLayout                                                              */
/* ----------------------------------------------------------------------- */

export default function AuthLayout({
  headline,
  subtext,
  children,
}: {
  headline: React.ReactNode;
  subtext: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? '';
  const isSignup = /sign-?up|register/i.test(pathname);

  return (
    <div className="hb relative z-10 flex min-h-screen flex-col">
      <div className="hb-grid" aria-hidden="true" />
      <div className="hb-glow" aria-hidden="true" />

      {/* Split main stage — sized to fit without scrolling at 100% zoom */}
      <main className="relative z-10 flex flex-1 items-center">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-6 py-2 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12 lg:px-8 lg:py-2">
          {/* ============ LEFT: LANDING STORY & PREVIEW ============ */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="hidden flex-col justify-center lg:flex"
          >
            <div className="mb-2.5">
              <Logo />
            </div>

            <h1 className="text-[2.15rem] font-semibold leading-[1.04] xl:text-[2.5rem]">
              {headline}
            </h1>

            <p className="mt-2 max-w-md text-sm leading-5 text-[color:var(--hb-muted)]">
              {subtext}
            </p>

            <div className="mt-3">
              <AuthPreviewCard />
            </div>

            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-[color:var(--hb-muted)]">
              {['Free forever', 'No credit card', 'Cross platform'].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[color:var(--hb-lime)]" aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>
          </motion.section>

          {/* ============ RIGHT: AUTH CARD ============ */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto w-full max-w-[440px] lg:ml-auto lg:mr-0"
          >
            {/* Mobile brand logo & intro */}
            <div className="mb-4 text-center lg:hidden">
              <div className="mb-3 flex justify-center">
                <Logo />
              </div>
              <h1 className="text-2xl font-semibold leading-[1.08] sm:text-3xl">
                {headline}
              </h1>
              <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[color:var(--hb-muted)]">
                {subtext}
              </p>
            </div>

            <AuthTabs isSignup={isSignup} />

            <div className="hb-today !rounded-[24px] p-4 sm:px-6 sm:py-4">
              {children}
            </div>

            <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-[color:var(--hb-faint)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[color:var(--hb-emerald)]" aria-hidden="true" />
              Your data stays yours. Always encrypted.
            </p>
          </motion.section>
        </div>
      </main>
    </div>
  );
}
