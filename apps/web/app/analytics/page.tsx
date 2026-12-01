'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useHabits } from '@repo/query/habits/useHabits';
import { useGamificationSummary } from '@repo/query/gamification/useGamificationSummary';
import { useShieldUsages } from '@repo/query/gamification/useGamificationMutations';
import { useUserSettings } from '@repo/query/users/useUserMutations';
import {
  getLogicalDate,
  habitStreak,
  isDateCompleted,
} from '../../components/habits/utils';

import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Award,
  CalendarDays,
  CheckCircle2,
  Crown,
  Flame,
  History,
  Lightbulb,
  Loader2,
  Lock,
  RefreshCw,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  XCircle,
  Zap,
} from 'lucide-react';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

interface AiInsightRecommendation {
  title: string;
  detail: string;
  actionType: string;
}

interface AiInsightsResponse {
  success: boolean;
  engine?: string;
  synergy?: {
    a: string;
    b: string;
    lift: number;
    withA: number;
    withoutA: number;
  } | null;
  recommendations?: AiInsightRecommendation[];
}

function toLocalDateKey(date: Date, dayCutoffHour: number = 0): string {
  const d = getLogicalDate(date, dayCutoffHour);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getExpectedScheduledDays30(habit: any, baseDates: Date[]): number {
  if (habit.mode === 'days' && Array.isArray(habit.days) && habit.days.length > 0) {
    let count = 0;
    for (const d of baseDates) {
      const weekdayIdx = (d.getDay() + 6) % 7;
      if (habit.days.includes(weekdayIdx)) {
        count++;
      }
    }
    return Math.max(1, count);
  }
  if (habit.mode === 'flex') {
    const perWeek = Math.max(1, Math.min(7, Number(habit.perWeek || 3)));
    return Math.max(1, Math.round((perWeek / 7) * 30));
  }
  return 30;
}

export default function AnalyticsPage() {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id;
  const sessionCutoff = (session?.user as any)?.dayCutoffHour ?? 0;
  const sessionPlan = ((session?.user as any)?.plan || 'STARTER') as string;

  const { data: habits = [] } = useHabits(userId);
  const { data: summary } = useGamificationSummary(userId);
  const { data: shieldUsages = [] } = useShieldUsages(userId);
  const { data: userSettings } = useUserSettings(userId);

  const dayCutoffHour = userSettings?.dayCutoffHour ?? sessionCutoff ?? 0;
  const activeHabits = useMemo(() => habits.filter((h: any) => !h.archived), [habits]);

  const [aiInsights, setAiInsights] = useState<AiInsightsResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiLocked, setAiLocked] = useState(sessionPlan === 'STARTER');
  const [aiError, setAiError] = useState<string | null>(null);

  const fetchAiInsights = useCallback(async () => {
    if (!userId) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/insights', { method: 'POST' });
      if (res.status === 403) {
        setAiLocked(true);
        setAiInsights(null);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setAiError(data?.error || 'Could not generate AI insights.');
        return;
      }
      setAiLocked(false);
      setAiInsights(data);
    } catch {
      setAiError('Network error while contacting AI insights engine.');
    } finally {
      setAiLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) {
      fetchAiInsights();
    }
  }, [userId, fetchAiInsights]);

  const isPaidAnalytics =
    !aiLocked && (sessionPlan === 'PRO' || sessionPlan === 'ELITE' || Boolean(aiInsights?.success));
  const heatmapWeeks = isPaidAnalytics ? 20 : 4;

  // Logical 30-day date array (newest to oldest)
  const trailing30Dates = useMemo(() => {
    const now = getLogicalDate(new Date(), dayCutoffHour);
    const dates: Date[] = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      dates.push(d);
    }
    return dates;
  }, [dayCutoffHour]);

  // Compute heatmap data: 20 weeks (140 days) for Pro/Elite, 4 weeks (28 days) for Starter
  const heatmapData = useMemo(() => {
    const daysMap = new Map<string, number>();
    for (const h of habits) {
      for (const log of h.logs || []) {
        const key = toLocalDateKey(new Date(log.completedAt), dayCutoffHour);
        if (key) {
          daysMap.set(key, (daysMap.get(key) || 0) + 1);
        }
      }
    }

    const days = 7;
    const totalDays = heatmapWeeks * days;
    const now = getLogicalDate(new Date(), dayCutoffHour);
    const data: number[][] = [];

    for (let w = 0; w < heatmapWeeks; w++) {
      const week: number[] = [];
      for (let d = 0; d < days; d++) {
        const dayOffset = totalDays - 1 - (w * 7 + d);
        const targetDate = new Date(now);
        targetDate.setDate(targetDate.getDate() - dayOffset);
        const dateKey = toLocalDateKey(targetDate, dayCutoffHour);
        const count = daysMap.get(dateKey) || 0;

        let level = 0;
        if (count >= 4) level = 4;
        else if (count === 3) level = 3;
        else if (count === 2) level = 2;
        else if (count === 1) level = 1;

        week.push(level);
      }
      data.push(week);
    }
    return data;
  }, [habits, dayCutoffHour, heatmapWeeks]);

  // Day of Week Distribution (Best & Worst Performing Days, using logical date)
  const dayOfWeekStats = useMemo(() => {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    let totalLogs = 0;

    for (const h of habits) {
      for (const log of h.logs || []) {
        const d = getLogicalDate(new Date(log.completedAt), dayCutoffHour);
        const dayIdx = d.getDay();
        counts[dayIdx] = (counts[dayIdx] || 0) + 1;
        totalLogs++;
      }
    }

    const stats = DAY_NAMES.map((name, idx) => {
      const count = counts[idx] || 0;
      const percent = totalLogs > 0 ? Math.round((count / totalLogs) * 100) : 0;
      return { name, short: name.slice(0, 3), count, percent, idx };
    });

    const sorted = [...stats].sort((a, b) => b.count - a.count);
    const best = sorted[0] || { name: 'Monday', percent: 0, count: 0 };
    const worst = sorted[sorted.length - 1] || { name: 'Sunday', percent: 0, count: 0 };

    return { stats, best, worst, totalLogs };
  }, [habits, dayCutoffHour]);

  // True Statistical Cross-Habit Lift: P(B | A) - P(B | !A) over trailing 30 logical days
  const correlations = useMemo(() => {
    if (activeHabits.length < 2) return [];

    const dayKeys30 = trailing30Dates.map((d) => toLocalDateKey(d, dayCutoffHour));
    const habitDaySets = new Map<string, Set<string>>();

    for (const h of activeHabits) {
      const completedSet = new Set<string>();
      for (const d of trailing30Dates) {
        if (isDateCompleted(h.logs || [], d, dayCutoffHour, h.target || 1, h.goal || 'done')) {
          completedSet.add(toLocalDateKey(d, dayCutoffHour));
        }
      }
      habitDaySets.set(h.id, completedSet);
    }

    const pairResults: {
      habitA: string;
      habitB: string;
      lift: number;
      withA: number;
      withoutA: number;
    }[] = [];

    for (let i = 0; i < activeHabits.length; i++) {
      for (let j = 0; j < activeHabits.length; j++) {
        if (i === j) continue;
        const hA = activeHabits[i]!;
        const hB = activeHabits[j]!;
        const setA = habitDaySets.get(hA.id) || new Set<string>();
        const setB = habitDaySets.get(hB.id) || new Set<string>();

        if (setA.size < 2 || dayKeys30.length - setA.size < 1) continue;

        let both = 0;
        let onlyB = 0;
        for (const dk of dayKeys30) {
          if (setA.has(dk) && setB.has(dk)) both++;
          if (!setA.has(dk) && setB.has(dk)) onlyB++;
        }

        const withA = Math.round((both / setA.size) * 100);
        const daysWithoutA = Math.max(1, dayKeys30.length - setA.size);
        const withoutA = Math.round((onlyB / daysWithoutA) * 100);
        const lift = withA - withoutA;

        pairResults.push({
          habitA: hA.title,
          habitB: hB.title,
          lift,
          withA,
          withoutA,
        });
      }
    }

    pairResults.sort((a, b) => b.lift - a.lift || b.withA - a.withA);
    return pairResults.slice(0, 3);
  }, [activeHabits, trailing30Dates, dayCutoffHour]);

  // Top performing habits calculated from schedule-aware 30-day consistency & real streaks
  const topHabits = useMemo(() => {
    if (activeHabits.length === 0) return [];

    const computed = activeHabits.map((h: any) => {
      const streak = habitStreak(h.logs || [], shieldUsages, h.id, dayCutoffHour, h);
      let completedDays30 = 0;
      for (const d of trailing30Dates) {
        if (isDateCompleted(h.logs || [], d, dayCutoffHour, h.target || 1, h.goal || 'done')) {
          completedDays30++;
        }
      }
      const scheduledDays30 = getExpectedScheduledDays30(h, trailing30Dates);
      const consistency = Math.min(100, Math.round((completedDays30 / scheduledDays30) * 100));
      return {
        name: h.title || 'Habit',
        streak,
        consistency,
      };
    });

    computed.sort((a, b) => b.consistency - a.consistency || b.streak - a.streak);
    return computed.slice(0, 4);
  }, [activeHabits, shieldUsages, dayCutoffHour, trailing30Dates]);

  // Real monthly trend (last 6 months, schedule-aware)
  const monthlyProgress = useMemo(() => {
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = getLogicalDate(new Date(), dayCutoffHour);
    const result = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const monthName = monthNames[month];
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      let completedInMonth = 0;
      for (const h of habits) {
        for (const log of h.logs || []) {
          const lDate = getLogicalDate(new Date(log.completedAt), dayCutoffHour);
          if (lDate.getFullYear() === year && lDate.getMonth() === month) {
            completedInMonth++;
          }
        }
      }

      let possibleCompletions = 0;
      for (const h of activeHabits) {
        if (h.mode === 'days' && Array.isArray(h.days) && h.days.length > 0) {
          possibleCompletions += Math.max(1, Math.round((h.days.length / 7) * daysInMonth));
        } else if (h.mode === 'flex') {
          possibleCompletions += Math.max(1, Math.round(((h.perWeek || 3) / 7) * daysInMonth));
        } else {
          possibleCompletions += daysInMonth;
        }
      }

      const completionRate =
        possibleCompletions > 0
          ? Math.min(100, Math.round((completedInMonth / possibleCompletions) * 100))
          : 0;

      result.push({
        month: monthName,
        completion: completionRate,
      });
    }

    return result;
  }, [habits, activeHabits, dayCutoffHour]);

  // Longest streak across active habits (with dayCutoffHour & full habit metadata)
  const longestStreakData = useMemo(() => {
    let best = 0;
    let habitName = 'None';
    for (const h of activeHabits) {
      const s = habitStreak(h.logs || [], shieldUsages, h.id, dayCutoffHour, h);
      if (s > best) {
        best = s;
        habitName = h.title || 'Habit';
      }
    }
    return { best, habitName };
  }, [activeHabits, shieldUsages, dayCutoffHour]);

  // Schedule-aware 30-day consistency rate
  const successRate = useMemo(() => {
    if (activeHabits.length === 0) return 0;

    let totalDone = 0;
    let totalExpected = 0;

    for (const h of activeHabits) {
      let doneForHabit = 0;
      for (const d of trailing30Dates) {
        if (isDateCompleted(h.logs || [], d, dayCutoffHour, h.target || 1, h.goal || 'done')) {
          doneForHabit++;
        }
      }
      const expectedForHabit = getExpectedScheduledDays30(h, trailing30Dates);
      totalDone += Math.min(expectedForHabit, doneForHabit);
      totalExpected += expectedForHabit;
    }

    if (totalExpected <= 0) return 0;
    return Math.min(100, Math.round((totalDone / totalExpected) * 100));
  }, [activeHabits, trailing30Dates, dayCutoffHour]);

  // Perfect days in trailing 30 logical days (all scheduled habits completed on that day)
  const perfectDaysCount = useMemo(() => {
    if (activeHabits.length === 0) return 0;
    let perfect = 0;

    for (const d of trailing30Dates) {
      const weekdayIdx = (d.getDay() + 6) % 7;
      const scheduledHabits = activeHabits.filter((h: any) => {
        if (h.mode === 'days' && Array.isArray(h.days) && h.days.length > 0) {
          return h.days.includes(weekdayIdx);
        }
        return h.mode !== 'flex';
      });

      const targets = scheduledHabits.length > 0 ? scheduledHabits : activeHabits;
      const allCompleted = targets.every((h: any) =>
        isDateCompleted(h.logs || [], d, dayCutoffHour, h.target || 1, h.goal || 'done')
      );
      if (allCompleted) perfect++;
    }

    return perfect;
  }, [activeHabits, trailing30Dates, dayCutoffHour]);

  // Historical Streak Timeline & Failure Logs (Trailing 21 logical days)
  const streakTimelineEvents = useMemo(() => {
    const events: Array<{
      id: string;
      date: Date;
      type: 'PROTECTED' | 'MISSED';
      title: string;
      description: string;
      habitTitle: string;
      dateStr: string;
    }> = [];

    for (const s of shieldUsages) {
      const d = getLogicalDate(new Date(s.missedDate || s.createdAt), dayCutoffHour);
      events.push({
        id: s.id,
        date: d,
        dateStr: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
        type: 'PROTECTED',
        title: 'Streak Protected with Shield',
        description: 'Scheduled routine was missed, but Streak Shield prevented momentum loss.',
        habitTitle: habits.find((h: any) => h.id === s.relatedHabitId)?.title || 'All Routines',
      });
    }

    const now = getLogicalDate(new Date(), dayCutoffHour);
    for (let i = 1; i <= 21; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const isoDate = toLocalDateKey(d, dayCutoffHour);

      for (const h of activeHabits) {
        const hasLog = isDateCompleted(h.logs || [], d, dayCutoffHour, h.target || 1, h.goal || 'done');

        const isShielded = shieldUsages.some((s: any) => {
          if (!s.missedDate) return false;
          if (s.relatedHabitId && s.relatedHabitId !== h.id) return false;
          return toLocalDateKey(new Date(s.missedDate), dayCutoffHour) === isoDate;
        });

        if (!hasLog && !isShielded) {
          let isScheduled = h.mode !== 'flex';
          if (h.mode === 'days' && h.days && h.days.length > 0) {
            const dayIdx = (d.getDay() + 6) % 7;
            isScheduled = h.days.includes(dayIdx);
          }

          if (isScheduled) {
            events.push({
              id: `missed_${h.id}_${isoDate}`,
              date: d,
              dateStr: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
              type: 'MISSED',
              title: 'Missed Scheduled Check-In',
              description: `Routine scheduled for ${d.toLocaleDateString([], { weekday: 'short' })} was skipped without a shield.`,
              habitTitle: h.title,
            });
          }
        }
      }
    }

    events.sort((a, b) => b.date.getTime() - a.date.getTime());
    return events.slice(0, 8);
  }, [activeHabits, shieldUsages, habits, dayCutoffHour]);

  return (
    <main className="relative min-h-screen text-[var(--c-text)] pb-24">
      <div className="mx-auto max-w-7xl space-y-8 px-6 pt-16 pb-10 lg:py-10">
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="app-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--c-faint)]">
              PROGRESS ANALYTICS
            </p>
            <div className="mt-2 flex items-center gap-3 flex-wrap">
              <h1 className="app-display text-4xl font-semibold text-[var(--c-text)] sm:text-5xl">
                Analytics &amp; Insights
              </h1>
              {isPaidAnalytics && (
                <span className="app-mono inline-flex items-center gap-1 rounded-full border border-[#3ae484]/35 bg-[#3ae484]/12 px-3 py-1 text-[11px] font-bold text-[var(--c-accent-text)]">
                  <Crown size={12} /> <span className="app-gradient-text">{sessionPlan === 'ELITE' ? 'ELITE' : 'PRO'} DEEP ANALYTICS</span>
                </span>
              )}
            </div>
            <p className="mt-2 text-[15px] text-[var(--c-muted)] max-w-xl">
              Spot day-of-week drop-offs, true cross-habit statistical lift, and AI-guided schedule optimizations.
            </p>
          </div>
        </header>

        {/* Top Stats Overview (Free for all plans) */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="app-tile rounded-[24px] p-6">
            <div className="flex items-center justify-between">
              <p className="app-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--c-faint)]">Sparks Balance</p>
              <Zap size={17} className="text-amber-400" />
            </div>
            <p className="app-display mt-3 text-3xl font-semibold text-[var(--c-text)]">
              {(summary?.sparksBalance ?? 150).toLocaleString()}
            </p>
            <p className="mt-1.5 flex items-center text-xs text-[var(--c-accent-text)]">
              <TrendingUp size={12} className="mr-1" />
              <span className="app-gradient-text font-medium">Live rewards wallet</span>
            </p>
          </div>

          <div className="app-tile rounded-[24px] p-6">
            <div className="flex items-center justify-between">
              <p className="app-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--c-faint)]">Longest Streak</p>
              <Award size={17} className="text-[var(--c-accent-text)]" />
            </div>
            <p className="app-display mt-3 text-3xl font-semibold text-[var(--c-text)]">
              {longestStreakData.best} Days
            </p>
            <p className="mt-1.5 text-xs text-[var(--c-muted)] truncate">
              {longestStreakData.habitName}
            </p>
          </div>

          <div className="app-tile rounded-[24px] p-6">
            <div className="flex items-center justify-between">
              <p className="app-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--c-faint)]">30D Consistency</p>
              <Target size={17} className="text-[var(--c-accent-text)]" />
            </div>
            <p className="app-display mt-3 text-3xl font-semibold app-gradient-text">
              {successRate}%
            </p>
            <p className="mt-1.5 text-xs text-[var(--c-muted)]">
              Schedule-aware across {activeHabits.length} habits
            </p>
          </div>

          <div className="app-tile rounded-[24px] p-6">
            <div className="flex items-center justify-between">
              <p className="app-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--c-faint)]">Perfect Days (30D)</p>
              <CalendarDays size={17} className="text-[var(--c-accent-text)]" />
            </div>
            <p className="app-display mt-3 text-3xl font-semibold text-[var(--c-text)]">
              {perfectDaysCount}
            </p>
            <p className="mt-1.5 text-xs text-[var(--c-muted)]">
              All scheduled habits completed
            </p>
          </div>
        </div>

        {/* Day-of-Week Behavioral Performance & AI Behavioral Insights */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Day of Week Consistency */}
          <div className="app-tile p-6 sm:p-8 lg:col-span-2">
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="app-display text-2xl font-semibold text-[var(--c-text)]">Day-of-week performance</h2>
                <p className="text-sm text-[var(--c-muted)] mt-1">
                  Identify your strongest momentum days and high-friction drop-off zones.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="app-mono px-2.5 py-1 rounded-full border border-[#3ae484]/35 bg-[#3ae484]/12 font-semibold">
                  <span className="app-gradient-text">Peak: {dayOfWeekStats.best.name}</span>
                </span>
                <span className="app-mono px-2.5 py-1 rounded-full border border-rose-400/30 bg-rose-500/12 text-rose-400 font-semibold">
                  Drop-off: {dayOfWeekStats.worst.name}
                </span>
              </div>
            </div>

            <div className="relative mt-6">
              <div className="pointer-events-none absolute inset-x-0 top-6 flex h-36 flex-col justify-between" aria-hidden="true">
                <div className="app-gridline" />
                <div className="app-gridline" />
                <div className="app-gridline" />
                <div className="app-gridline" />
              </div>

              <div className="relative grid grid-cols-7 gap-2 sm:gap-4 items-end h-44 pt-6">
                {dayOfWeekStats.stats.map((day) => {
                  const isBest = day.name === dayOfWeekStats.best.name && day.count > 0;
                  const isWorst = day.name === dayOfWeekStats.worst.name && day.count > 0;

                  return (
                    <div key={day.name} className="flex flex-col items-center gap-2 h-full justify-end">
                      <span className="app-mono text-[11px] font-medium text-[var(--c-muted)]">
                        {day.percent}%
                      </span>
                      <div className="w-full flex justify-center items-end h-28">
                        <div
                          className="app-bar max-w-[44px]"
                          data-peak={isBest}
                          style={{
                            height: `${Math.max(10, day.percent * 2.5)}%`,
                            ...(isWorst && !isBest
                              ? { background: 'linear-gradient(180deg, #fb7185, rgba(244,63,94,0.35))' }
                              : {}),
                          }}
                        />
                      </div>
                      <span className={`app-mono text-xs font-semibold ${isBest ? 'text-[var(--c-accent-text)]' : isWorst ? 'text-rose-400' : 'text-[var(--c-faint)]'}`}>
                        {day.short}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* AI Behavioral Insights Card (Starter shows upgrade gate + basic local observations; Pro/Elite runs /api/ai/insights) */}
          <div className="app-spotlight p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <Sparkles size={18} className="text-[var(--c-accent-text)]" />
                  <h3 className="app-display text-xl font-semibold text-[var(--c-text)]">
                    Behavioral Insights
                  </h3>
                </div>
                {!aiLocked && (
                  <button
                    type="button"
                    onClick={fetchAiInsights}
                    disabled={aiLoading}
                    className="app-mono inline-flex items-center gap-1 rounded-lg border border-[var(--c-border)] px-2.5 py-1 text-[10px] font-semibold text-[var(--c-muted)] hover:text-[var(--c-text)] transition cursor-pointer disabled:opacity-50"
                    title="Refresh AI insights"
                  >
                    {aiLoading ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
                    Sync
                  </button>
                )}
              </div>

              {aiLocked ? (
                <div className="space-y-3 text-xs leading-relaxed text-[var(--c-muted)]">
                  <div className="app-inset p-3.5">
                    <div className="flex items-center gap-2 font-semibold text-[var(--c-text)] mb-1">
                      <CheckCircle2 size={14} className="text-[var(--c-accent-text)]" />
                      Peak Day: {dayOfWeekStats.best.name} ({dayOfWeekStats.best.percent}%)
                    </div>
                    <p>
                      Drop-off is lowest on {dayOfWeekStats.worst.name} ({dayOfWeekStats.worst.percent}%).
                    </p>
                  </div>

                  {correlations[0] && (
                    <div className="app-inset p-3.5">
                      <div className="flex items-center gap-2 font-semibold text-[var(--c-text)] mb-1">
                        <Lightbulb size={14} className="text-sky-400" />
                        Top Habit Lift: {correlations[0].lift >= 0 ? '+' : ''}{correlations[0].lift}%
                      </div>
                      <p>
                        &quot;{correlations[0].habitB}&quot; reaches {correlations[0].withA}% on &quot;{correlations[0].habitA}&quot; days vs {correlations[0].withoutA}% otherwise.
                      </p>
                    </div>
                  )}

                  <div className="rounded-2xl border border-[#3ae484]/35 bg-[#3ae484]/10 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-[var(--c-text)] mb-1">
                      <Lock size={13} className="text-[var(--c-accent-text)]" />
                      Unlock AI Habit Coach
                    </div>
                    <p className="text-[11px] text-[var(--c-muted)] mb-3">
                      Upgrade to Pro or Elite for AI coach synthesis, personalized stacking playbooks, and 140-day deep heatmaps.
                    </p>
                    <Link
                      href="/pricing"
                      className="app-btn app-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[11px] font-bold"
                    >
                      Upgrade to Pro <ArrowUpRight size={12} />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs leading-relaxed text-[var(--c-muted)]">
                  {aiLoading && !aiInsights && (
                    <div className="app-inset p-4 flex items-center gap-2 text-[var(--c-muted)]">
                      <Loader2 size={14} className="animate-spin text-[var(--c-accent-text)]" />
                      Synthesizing personalized behavioral signals...
                    </div>
                  )}

                  {aiError && (
                    <div className="app-inset p-3.5 text-rose-400">
                      {aiError}
                    </div>
                  )}

                  {(aiInsights?.recommendations || []).map((rec, idx) => (
                    <div key={idx} className="app-inset p-3.5">
                      <div className="flex items-center gap-2 font-semibold text-[var(--c-text)] mb-1">
                        {rec.actionType === 'AI_COACH' ? (
                          <Sparkles size={14} className="text-[var(--c-accent-text)]" />
                        ) : rec.actionType === 'SYNERGY' ? (
                          <Lightbulb size={14} className="text-sky-400" />
                        ) : rec.actionType === 'SCHEDULE' ? (
                          <AlertTriangle size={14} className="text-amber-400" />
                        ) : (
                          <CheckCircle2 size={14} className="text-[var(--c-accent-text)]" />
                        )}
                        {rec.title}
                      </div>
                      <p>{rec.detail}</p>
                    </div>
                  ))}

                  {!aiLoading && (!aiInsights?.recommendations || aiInsights.recommendations.length === 0) && (
                    <div className="app-inset p-3.5">
                      <div className="flex items-center gap-2 font-semibold text-[var(--c-text)] mb-1">
                        <CheckCircle2 size={14} className="text-[var(--c-accent-text)]" />
                        Peak Momentum on {dayOfWeekStats.best.name}s
                      </div>
                      <p>
                        Keep logging check-ins for a few days so your behavioral engine can surface habit lift pairs.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="app-mono pt-4 mt-4 border-t border-[var(--c-border)] text-[10px] text-[var(--c-faint)]">
              {aiInsights?.engine || 'Compound Behavioral Engine v2.1'} &bull; {isPaidAnalytics ? 'Pro/Elite Live' : 'Starter Summary'}
            </div>
          </div>
        </div>

        {/* Cross-Habit Statistical Lift Cards */}
        {correlations.length > 0 && (
          <section className="app-tile p-6 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="app-display text-xl font-semibold text-[var(--c-text)]">
                  Cross-Habit Correlation &amp; Lift
                </h2>
                <p className="text-xs text-[var(--c-muted)] mt-0.5">
                  Measured conditional lift <span className="app-mono">P(B | A) - P(B | !A)</span> across the last 30 logical days.
                </p>
              </div>
              <span className="app-mono text-[11px] text-[var(--c-faint)]">Trailing 30 Days</span>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              {correlations.map((pair, idx) => (
                <div key={idx} className="app-inset p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-semibold text-[var(--c-text)] truncate">
                      {pair.habitA} &rarr; {pair.habitB}
                    </span>
                    <span
                      className={`app-mono rounded-full px-2 py-0.5 text-[11px] font-bold shrink-0 ${
                        pair.lift > 0
                          ? 'bg-[#3ae484]/15'
                          : 'bg-white/5 text-[var(--c-muted)]'
                      }`}
                    >
                      <span className={pair.lift > 0 ? 'app-gradient-text' : ''}>
                        {pair.lift >= 0 ? `+${pair.lift}%` : `${pair.lift}%`} lift
                      </span>
                    </span>
                  </div>
                  <div className="app-mono flex items-center justify-between text-[11px] text-[var(--c-muted)]">
                    <span>With {pair.habitA}: <strong className="text-[var(--c-text)]">{pair.withA}%</strong></span>
                    <span>Without: <strong>{pair.withoutA}%</strong></span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Main Charts Area */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Consistency Heatmap (28d Starter, 140d Pro/Elite) */}
          <div className="app-tile p-6 sm:p-8 lg:col-span-2">
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="app-display text-2xl font-semibold text-[var(--c-text)]">Heatmap tracking</h2>
                <p className="text-sm text-[var(--c-muted)] mt-1">
                  Your habit completion intensity over the last {heatmapWeeks * 7} days.
                </p>
              </div>
              {!isPaidAnalytics ? (
                <Link
                  href="/pricing"
                  className="app-mono inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-400/20 transition self-start sm:self-auto"
                >
                  <Lock size={11} /> 28d Starter · Upgrade for 140d
                </Link>
              ) : (
                <Activity className="text-[var(--c-accent-text)]" size={20} />
              )}
            </div>

            <div className="flex overflow-x-auto pb-3 no-scrollbar">
              <div className="flex gap-1.5 min-w-max">
                {heatmapData.map((week, wIndex) => (
                  <div key={wIndex} className="flex flex-col gap-1.5">
                    {week.map((dayValue, dIndex) => (
                      <div
                        key={`${wIndex}-${dIndex}`}
                        data-l={dayValue}
                        className="app-cell w-4 h-4 transition-transform hover:scale-125 hover:ring-2 hover:ring-[#a8fe43] cursor-pointer"
                        title={`Activity level: ${dayValue}/4 completions`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2 text-xs text-[var(--c-faint)]">
              <span>Less</span>
              {[0, 1, 2, 3, 4].map((v) => (
                <div key={v} data-l={v} className="app-cell w-3.5 h-3.5" />
              ))}
              <span>More</span>
            </div>
          </div>

          {/* Top Habits */}
          <div className="app-tile p-6 sm:p-7">
            <div className="mb-6">
              <h2 className="app-display text-2xl font-semibold text-[var(--c-text)]">Top performing habits</h2>
              <p className="text-sm text-[var(--c-muted)] mt-1">Your most consistent routines (30D).</p>
            </div>

            {topHabits.length === 0 ? (
              <div className="app-inset py-12 text-center text-sm text-[var(--c-muted)]">
                No active habits found. Create a habit to start tracking consistency!
              </div>
            ) : (
              <div className="space-y-4">
                {topHabits.map((habit, idx) => (
                  <div key={idx} className="app-inset p-3.5">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-semibold text-[var(--c-text)] text-sm truncate pr-2">{habit.name}</span>
                      <span className="app-mono text-xs font-semibold text-[var(--c-accent-text)]">
                        {habit.consistency}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[var(--c-heat-0)] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${habit.consistency}%`, background: 'var(--c-flame-h)' }}
                      />
                    </div>
                    <p className="app-mono mt-2 text-[11px] text-[var(--c-faint)] flex items-center gap-1">
                      <Flame size={12} className="text-[var(--c-accent-text)]" />
                      {habit.streak} day streak
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Monthly Trend Bar Chart */}
          <div className="app-tile p-6 sm:p-8 lg:col-span-3">
            <div className="mb-8">
              <h2 className="app-display text-2xl font-semibold text-[var(--c-text)]">Completion trend</h2>
              <p className="text-sm text-[var(--c-muted)] mt-1">Schedule-aware monthly habit completion rate over the last 6 months.</p>
            </div>

            <div className="relative">
              <div className="pointer-events-none absolute inset-x-0 top-6 flex h-44 flex-col justify-between" aria-hidden="true">
                <div className="app-gridline" />
                <div className="app-gridline" />
                <div className="app-gridline" />
                <div className="app-gridline" />
              </div>

              <div className="relative h-56 w-full flex items-end justify-between gap-3 sm:gap-6 px-2 sm:px-6 pt-6">
                {monthlyProgress.map((item, idx) => {
                  const isCurrent = idx === monthlyProgress.length - 1;
                  return (
                    <div key={idx} className="flex-1 flex flex-col items-center justify-end h-full gap-2">
                      <span className="app-mono text-xs font-medium text-[var(--c-muted)]">
                        {item.completion}%
                      </span>
                      <div className="w-full flex justify-center h-40 items-end">
                        <div
                          className="app-bar max-w-[56px]"
                          data-peak={isCurrent}
                          style={{ height: `${Math.max(8, item.completion)}%` }}
                        />
                      </div>
                      <span className={`app-mono text-xs uppercase tracking-wider font-medium ${isCurrent ? 'text-[var(--c-accent-text)]' : 'text-[var(--c-faint)]'}`}>
                        {item.month}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Historical Streak Timeline & Failure Logs */}
          <div className="app-tile p-6 sm:p-8 lg:col-span-3">
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <History className="h-5 w-5 text-sky-400" />
                  <h2 className="app-display text-2xl font-semibold text-[var(--c-text)]">
                    Historical Streak Timeline &amp; Failure Logs
                  </h2>
                </div>
                <p className="text-sm text-[var(--c-muted)] mt-1">
                  Chronological audit of recent habit breaks, missed dates, and streak shield interventions.
                </p>
              </div>
              <span className="app-mono text-xs text-[var(--c-faint)]">
                Trailing 21 Days
              </span>
            </div>

            {streakTimelineEvents.length === 0 ? (
              <div className="app-inset flex flex-col items-center justify-center py-12 border-dashed text-center">
                <CheckCircle2 className="h-10 w-10 text-[#3ae484] mb-2" />
                <h4 className="app-display text-base font-semibold text-[var(--c-text)]">Flawless Streak Momentum</h4>
                <p className="text-xs text-[var(--c-muted)] mt-1 max-w-sm">
                  No broken streaks or missed scheduled days recorded in your recent compounding cycle!
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {streakTimelineEvents.map((event) => (
                  <div
                    key={event.id}
                    className="app-inset flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:border-[var(--c-border-strong)] transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${
                          event.type === 'PROTECTED'
                            ? 'bg-sky-400/15 text-sky-400 border border-sky-400/30'
                            : 'bg-red-500/15 text-red-400 border border-red-500/30'
                        }`}
                      >
                        {event.type === 'PROTECTED' ? (
                          <Shield className="h-5 w-5" />
                        ) : (
                          <XCircle className="h-5 w-5" />
                        )}
                      </div>

                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[var(--c-text)]">{event.habitTitle}</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                              event.type === 'PROTECTED'
                                ? 'bg-sky-400/15 text-sky-400'
                                : 'bg-red-500/15 text-red-400'
                            }`}
                          >
                            {event.type === 'PROTECTED' ? 'Shielded' : 'Missed Day'}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--c-muted)] mt-0.5 leading-relaxed">
                          {event.description}
                        </p>
                      </div>
                    </div>

                    <div className="app-mono flex items-center gap-2 text-xs text-[var(--c-faint)] sm:self-center self-end">
                      <CalendarDays className="h-3.5 w-3.5" />
                      <span>{event.dateStr}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
