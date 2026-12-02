'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  Award,
  BarChart3,
  BookOpen,
  Check,
  ChevronRight,
  Droplet,
  Flame,
  Medal,
  Minus,
  Plus,
  Share2,
  Shield,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useHabits } from '@repo/query/habits/useHabits';
import { useCreateHabit, useToggleHabit, useUpdateProgress } from '@repo/query/habits/useMutations';
import { useGamificationSummary } from '@repo/query/gamification/useGamificationSummary';
import { useShieldUsages } from '@repo/query/gamification/useGamificationMutations';
import { useUserSettings } from '@repo/query/users/useUserMutations';
import { toast } from 'react-hot-toast';

import {
  baseMonday,
  getDateValue,
  getLogicalDate,
  habitStreak,
  isDateCompleted,
  isScheduledToday,
} from '../../components/habits/utils';
import { getHabitIcon } from '../../components/habits/habit-icons';

function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const SUGGESTED_HABITS = [
  { title: 'Morning Workout', description: 'Exercise for at least 30 minutes', icon: Target },
  { title: 'Drink 3L Water', description: 'Stay hydrated throughout the day', icon: Droplet },
  { title: 'Read 20 Pages', description: 'Read a book before bed', icon: BookOpen },
  { title: 'Meditation', description: '10 minutes of mindfulness', icon: Sparkles },
];

const RING_RADIUS = 24;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export default function DashboardPage() {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id;
  const dayCutoffHour = (session?.user as any)?.dayCutoffHour ?? 0;

  const { data: realHabits = [], isLoading } = useHabits(userId);
  const { data: summary } = useGamificationSummary(userId);
  const { data: shieldUsages = [] } = useShieldUsages(userId);
  const { data: userSettings } = useUserSettings(userId);

  const dashboardPrefs = {
    showGamificationRow: true,
    showHeatmap: true,
    showSuggestions: true,
    showWeeklyChart: true,
    ...(userSettings?.dashboardPrefs || {}),
  };
  const streakStyle = userSettings?.streakStyle || 'flame';

  const { mutate: createHabit, isPending: isCreating } = useCreateHabit();
  const toggleHabitMutation = useToggleHabit();
  const updateProgressMutation = useUpdateProgress();

  const [optimisticValues, setOptimisticValues] = useState<Record<string, number>>({});

  const activeHabits = useMemo(() => realHabits.filter((h) => !h.archived), [realHabits]);
  const logicalToday = useMemo(() => getLogicalDate(new Date(), dayCutoffHour), [dayCutoffHour]);
  const todayIndex = (logicalToday.getDay() + 6) % 7;
  const todayStr = useMemo(() => formatLocalDateKey(logicalToday), [logicalToday]);

  // Level & XP calculations
  const totalXp = summary?.totalXp || 0;
  const level = summary?.level || 1;
  const currentLevelFloorXp = Math.pow(level - 1, 2) * 100;
  const nextLevelXp = Math.pow(level, 2) * 100;
  const xpNeeded = Math.max(1, nextLevelXp - currentLevelFloorXp);
  const xpInCurrentLevel = Math.max(0, totalXp - currentLevelFloorXp);
  const levelProgress = Math.min(100, Math.round((xpInCurrentLevel / xpNeeded) * 100));
  const sparksBalance = summary?.sparksBalance ?? 150;
  const shieldsAvailable = summary?.shields ?? 0;

  // Computed habits with interactive status, schedule filtering, & counter support
  const computedHabits = activeHabits.map((h: any) => {
    const isCount = h.goal === 'count';
    const targetVal = isCount ? h.target || 1 : 1;
    const serverVal = getDateValue(h.logs || [], logicalToday, dayCutoffHour);
    const currentVal: number = optimisticValues[h.id] !== undefined ? (optimisticValues[h.id] ?? 0) : serverVal;
    const completed = isCount ? currentVal >= targetVal : currentVal > 0;
    const scheduled = isScheduledToday(h, todayIndex, dayCutoffHour);

    let flexMet = false;
    if (h.mode === 'flex') {
      const monday = baseMonday(0);
      let weekCount = 0;
      for (let i = 0; i < 7; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        if (isDateCompleted(h.logs || [], d, dayCutoffHour, targetVal, h.goal || 'done')) {
          weekCount++;
        }
      }
      flexMet = weekCount >= (h.perWeek || 3);
    }

    const isDueToday = completed || (h.mode === 'flex' ? !flexMet : scheduled);
    const streak = habitStreak(h.logs || [], shieldUsages, h.id, dayCutoffHour, h);
    const progressPercent = Math.min(100, Math.round((currentVal / Math.max(1, targetVal)) * 100));

    return {
      ...h,
      completed,
      scheduled,
      flexMet,
      isDueToday,
      currentVal,
      targetVal,
      isCount,
      streak,
      progress: completed ? 100 : progressPercent,
      iconComp: getHabitIcon(h.icon),
    };
  });

  const activeCount = computedHabits.length;
  const dueHabits = computedHabits.filter((h) => h.isDueToday);
  const restHabits = computedHabits.filter((h) => !h.isDueToday);
  const dueCount = dueHabits.length;
  const completedCount = dueHabits.filter((h) => h.completed).length;
  const pendingCount = dueCount - completedCount;
  const allDoneToday = dueCount > 0 && pendingCount === 0;

  const totalLogged = computedHabits.reduce((acc, h) => acc + (h.logs?.length || 0), 0);
  const maxStreak = computedHabits.length > 0 ? Math.max(...computedHabits.map((h) => h.streak)) : 0;

  // Toggle habit directly from dashboard
  const handleToggleHabit = (e: React.MouseEvent, habit: any) => {
    e.stopPropagation();
    const nextVal = habit.completed ? 0 : habit.targetVal;
    setOptimisticValues((prev) => ({ ...prev, [habit.id]: nextVal }));

    if (habit.isCount) {
      updateProgressMutation.mutate(
        { id: habit.id, value: nextVal, completedAt: todayStr },
        {
          onSuccess: () => {
            toast.success(nextVal > 0 ? `Completed ${habit.title}! +5 Sparks` : `Marked ${habit.title} pending`);
          },
          onError: () => toast.error('Failed to update habit status.'),
        }
      );
    } else {
      toggleHabitMutation.mutate(
        { id: habit.id, completedAt: todayStr },
        {
          onSuccess: () => {
            toast.success(habit.completed ? `Marked ${habit.title} pending` : `Completed ${habit.title}! +5 Sparks`);
          },
          onError: () => toast.error('Failed to update habit status.'),
        }
      );
    }
  };

  const handleIncrement = (e: React.MouseEvent, habit: any) => {
    e.stopPropagation();
    const nextVal = habit.currentVal + 1;
    setOptimisticValues((prev) => ({ ...prev, [habit.id]: nextVal }));
    updateProgressMutation.mutate({ id: habit.id, value: nextVal, completedAt: todayStr });
  };

  const handleDecrement = (e: React.MouseEvent, habit: any) => {
    e.stopPropagation();
    if (habit.currentVal <= 0) return;
    const nextVal = Math.max(0, habit.currentVal - 1);
    setOptimisticValues((prev) => ({ ...prev, [habit.id]: nextVal }));
    updateProgressMutation.mutate({ id: habit.id, value: nextVal, completedAt: todayStr });
  };

  // 18-week GitHub-style heatmap calculation
  const { heatmapData, activeDaysCount, totalCompletionsCount } = useMemo(() => {
    const daysMap = new Map<string, number>();
    let totalLogs = 0;

    for (const h of activeHabits) {
      for (const log of h.logs || []) {
        totalLogs++;
        const key = formatLocalDateKey(getLogicalDate(new Date(log.completedAt), dayCutoffHour));
        if (key) {
          daysMap.set(key, (daysMap.get(key) || 0) + 1);
        }
      }
    }

    const weeks = 18;
    const days = 7;
    const totalDays = weeks * days;
    const data: Array<Array<{ level: number; dateStr: string; count: number }>> = [];
    let activeDays = 0;

    for (let w = 0; w < weeks; w++) {
      const week: Array<{ level: number; dateStr: string; count: number }> = [];
      for (let d = 0; d < days; d++) {
        const dayOffset = totalDays - 1 - (w * 7 + d);
        const targetDate = new Date(logicalToday);
        targetDate.setDate(targetDate.getDate() - dayOffset);
        const dateKey = formatLocalDateKey(targetDate);
        const count = daysMap.get(dateKey) || 0;

        if (count > 0) activeDays++;

        let level = 0;
        if (count >= 4) level = 4;
        else if (count === 3) level = 3;
        else if (count === 2) level = 2;
        else if (count === 1) level = 1;

        week.push({ level, dateStr: dateKey, count });
      }
      data.push(week);
    }

    return { heatmapData: data, activeDaysCount: activeDays, totalCompletionsCount: totalLogs };
  }, [activeHabits, dayCutoffHour, logicalToday]);

  // Recent Badges for gamification card
  const latestMilestone = useMemo(() => {
    if (maxStreak >= 30) {
      return { title: 'Gold Standard', desc: '30-Day Streak', icon: Trophy, color: '#FFD700', rarity: 'Rare' };
    }
    if (maxStreak >= 7) {
      return { title: 'Silver Streak', desc: '7-Day Streak', icon: Medal, color: '#C0C0C0', rarity: 'Uncommon' };
    }
    if (totalLogged >= 1) {
      return { title: 'Bronze Pioneer', desc: 'First Check-in', icon: Trophy, color: '#CD7F32', rarity: 'Common' };
    }
    return { title: 'Day 1 Explorer', desc: 'Kickoff Routine', icon: Target, color: '#a8fe43', rarity: 'Starter' };
  }, [maxStreak, totalLogged]);

  // Trailing 7-day completion rates + labels + circle status (respecting scheduled days)
  const weekChain = useMemo(() => {
    const dayChars = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const result: Array<{
      label: string;
      rate: number;
      hasCheckIn: boolean;
      isToday: boolean;
      scheduled: number;
      completed: number;
    }> = [];

    for (let i = 6; i >= 0; i--) {
      const d = new Date(logicalToday);
      d.setDate(logicalToday.getDate() - i);
      const isToday = i === 0;
      const dayIdx = (d.getDay() + 6) % 7;

      let scheduledOnDay = 0;
      let completedOnDay = 0;
      for (const h of activeHabits) {
        const isScheduled =
          h.mode === 'days' && Array.isArray(h.days) && h.days.length > 0
            ? h.days.includes(dayIdx)
            : true;
        if (isScheduled) scheduledOnDay++;
        if (isDateCompleted(h.logs || [], d, dayCutoffHour, h.target || 1, h.goal || 'done')) {
          completedOnDay++;
        }
      }

      const rate =
        scheduledOnDay > 0 ? Math.min(100, Math.round((completedOnDay / scheduledOnDay) * 100)) : 0;
      result.push({
        label: dayChars[d.getDay()] || 'D',
        rate,
        hasCheckIn: completedOnDay > 0,
        isToday,
        scheduled: scheduledOnDay,
        completed: completedOnDay,
      });
    }
    return result;
  }, [activeHabits, dayCutoffHour, logicalToday]);

  const weeklyScheduledTotal = weekChain.reduce((acc, d) => acc + d.scheduled, 0);
  const weeklyCompletedTotal = weekChain.reduce((acc, d) => acc + d.completed, 0);
  const successRateNum =
    weeklyScheduledTotal > 0 ? Math.min(100, Math.round((weeklyCompletedTotal / weeklyScheduledTotal) * 100)) : 0;
  const successRate = `${successRateNum}%`;
  const consistencyGrade =
    successRateNum >= 90
      ? 'A+'
      : successRateNum >= 80
        ? 'A'
        : successRateNum >= 65
          ? 'B+'
          : successRateNum >= 50
            ? 'B'
            : activeCount > 0
              ? 'C+'
              : '—';

  // 30-Day Goal Ring based on user's longest streak
  const GOAL_DAY = Math.min(30, maxStreak);
  const GOAL_TOTAL = 30;
  const goalProgress = Math.round((GOAL_DAY / GOAL_TOTAL) * 100);
  const ringOffset = RING_CIRCUMFERENCE * (1 - goalProgress / 100);

  const todayLabel = logicalToday
    .toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    .toUpperCase();

  const allLogs = activeHabits.flatMap((h) => h.logs?.map((l: any) => ({ ...l, habitTitle: h.title })) || []);
  allLogs.sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());

  const activity = allLogs.slice(0, 3).map((log) => ({
    title: log.habitTitle,
    time: new Date(log.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  }));

  const availableSuggestions = SUGGESTED_HABITS.filter(
    (sh) => !computedHabits.some((ch) => ch.title === sh.title)
  );

  const handleAddSuggested = (suggested: (typeof SUGGESTED_HABITS)[0]) => {
    if (!userId) return;
    createHabit({
      title: suggested.title,
      description: suggested.description,
      color: '#a8fe43',
      userId,
    });
  };

  const currentHour = new Date().getHours();
  let greeting = 'Good evening';
  if (currentHour < 12) greeting = 'Good morning';
  else if (currentHour < 18) greeting = 'Good afternoon';

  const firstName = session?.user?.name ? session.user.name.split(' ')[0] : '';
  const greetingText = firstName ? `${greeting}, ${firstName}` : 'Welcome back';

  const peakWeeklyRate = Math.max(...weekChain.map((d) => d.rate), 0);

  return (
    <main className="relative min-h-screen text-[var(--c-text)] pb-24">
      <div className="mx-auto max-w-7xl space-y-6 px-6 pt-16 pb-10 lg:py-10">
        {/* ================= HEADER ================= */}
        <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="app-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--c-faint)]">
              {todayLabel}
            </p>
            <h1 className="app-display mt-2 text-4xl font-semibold text-[var(--c-text)] sm:text-5xl">
              {greetingText}
            </h1>
            <p className="mt-2 text-[15px] text-[var(--c-muted)]">
              {pendingCount > 0
                ? `${pendingCount} habit${pendingCount === 1 ? '' : 's'} left today to keep your streak unbroken.`
                : activeCount === 0
                  ? 'Pick a routine below or create your first daily habit.'
                  : dueCount === 0
                    ? 'Rest day across your routines — no habits scheduled today.'
                    : 'Every link forged today. Your streak is safe.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start sm:self-auto">
            <Link href="/habits" className="app-btn app-btn-ghost px-4 py-3 text-sm">
              <Target size={16} />
              <span>Habits Board</span>
            </Link>
            <Link href="/habits?new=true" className="app-btn app-btn-primary px-5 py-3 text-sm">
              <Plus size={16} strokeWidth={2.5} />
              <span>New Habit</span>
            </Link>
          </div>
        </header>

        {/* ================= HERO BENTO: TODAY CARD + STREAKS/ANALYTICS ================= */}
        <section className="grid gap-5 lg:grid-cols-12">
          {/* LEFT: TodayCard Spotlight (mirrors Landing Page Hero Card) */}
          <div className="app-spotlight p-6 sm:p-8 lg:col-span-7 flex flex-col justify-between">
            <div>
              {/* Top Streak & Pill */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <Image
                    src="/habitly-mark.png"
                    alt="Habitly flame"
                    width={112}
                    height={112}
                    className="app-flame h-14 w-14 object-contain"
                    data-lit={allDoneToday || maxStreak > 0}
                  />
                  <div>
                    <p className="text-sm text-[var(--c-muted)]">Current streak</p>
                    <p className="flex items-baseline gap-2">
                      <span className="app-streak-num app-display text-5xl sm:text-6xl font-bold leading-none">
                        {maxStreak}
                      </span>
                      <span className="text-base text-[var(--c-muted)]">days</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {maxStreak > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        const handle = session?.user?.email?.split('@')[0] || userId || 'me';
                        const url = `${window.location.origin}/u/${encodeURIComponent(handle)}`;
                        const text = `🔥 Hit a ${maxStreak}-day streak on Compound! Keep compounding.`;
                        if (navigator.share) {
                          try {
                            await navigator.share({ title: 'Compound Streak Milestone', text, url });
                            return;
                          } catch {}
                        }
                        if (navigator.clipboard) {
                          await navigator.clipboard.writeText(`${text} ${url}`);
                          toast.success('Streak milestone link copied to clipboard!');
                        }
                      }}
                      title="Share streak milestone"
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--c-border-strong)] bg-[var(--c-inset)] px-3 py-1.5 text-xs font-medium text-[var(--c-text)] hover:border-[#a8fe43] transition-colors"
                    >
                      <Share2 size={12} /> Share
                    </button>
                  )}
                  <span
                    className={`rounded-full border px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                      allDoneToday
                        ? 'border-[#3ae484]/45 bg-[#3ae484]/12'
                        : 'border-[var(--c-border-strong)] text-[var(--c-muted)]'
                    }`}
                  >
                    <span className={allDoneToday ? 'app-gradient-text font-semibold' : ''}>
                      {allDoneToday ? 'Streak extended' : dueCount === 0 && activeCount > 0 ? 'Rest day' : 'Today'}
                    </span>
                  </span>
                </div>
              </div>

              {/* Segmented Progress Bar */}
              <div
                className="mt-7 grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${Math.max(1, dueCount)}, minmax(0, 1fr))` }}
                role="progressbar"
                aria-label="Habits completed today"
                aria-valuemin={0}
                aria-valuemax={dueCount}
                aria-valuenow={completedCount}
              >
                {dueCount === 0 ? (
                  <div className="app-seg" data-on={activeCount > 0} />
                ) : (
                  dueHabits.map((h, i) => (
                    <div key={h.id} className="app-seg" data-on={i < completedCount} />
                  ))
                )}
              </div>

              {/* Interactive Checklist */}
              <div className="mt-5 space-y-2.5">
                {isLoading ? (
                  <div className="space-y-2.5">
                    {[1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className="h-14 animate-pulse rounded-2xl border border-[var(--c-border)] bg-[var(--c-inset)]"
                      />
                    ))}
                  </div>
                ) : activeCount === 0 ? (
                  <div className="app-inset flex flex-col items-center justify-center py-12 px-6 text-center border-dashed">
                    <Target className="h-8 w-8 text-[var(--c-accent-text)] mb-3" />
                    <p className="font-semibold text-[var(--c-text)]">No active habits yet</p>
                    <p className="mt-1 text-sm text-[var(--c-muted)] max-w-sm">
                      Add your first daily habit to start tracking streaks and earning Sparks.
                    </p>
                    <Link href="/habits?new=true" className="app-btn app-btn-primary mt-5 px-5 py-2.5 text-sm">
                      <Plus size={15} /> Create Habit
                    </Link>
                  </div>
                ) : dueHabits.length === 0 ? (
                  <div className="app-inset flex flex-col items-center justify-center py-10 px-6 text-center border-dashed">
                    <Check className="h-8 w-8 text-[var(--c-accent-text)] mb-3" />
                    <p className="font-semibold text-[var(--c-text)]">Rest day — nothing due today</p>
                    <p className="mt-1 text-sm text-[var(--c-muted)] max-w-sm">
                      Your {activeCount} active {activeCount === 1 ? 'habit is' : 'habits are'} scheduled for other days this week.
                    </p>
                    <Link href="/habits" className="app-btn app-btn-ghost mt-4 px-4 py-2 text-xs">
                      View weekly schedule &rarr;
                    </Link>
                  </div>
                ) : (
                  <>
                    {dueHabits.map((habit) => (
                    <div
                      key={habit.id}
                      onClick={(e) => handleToggleHabit(e, habit)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleToggleHabit(e as unknown as React.MouseEvent, habit);
                        }
                      }}
                      className="app-habit cursor-pointer select-none"
                      data-done={habit.completed}
                    >
                      <button
                        type="button"
                        onClick={(e) => handleToggleHabit(e, habit)}
                        aria-label={`Toggle ${habit.title}`}
                        className="app-box cursor-pointer"
                        data-done={habit.completed}
                      >
                        <Check className="h-4 w-4" strokeWidth={3} />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <habit.iconComp size={14} className="text-[var(--c-accent-text)] shrink-0" />
                          <span
                            className={`text-[15px] font-semibold truncate transition-colors ${
                              habit.completed
                                ? 'line-through text-[var(--c-muted)] decoration-[var(--c-faint)]'
                                : 'text-[var(--c-text)]'
                            }`}
                          >
                            {habit.title}
                          </span>
                          {habit.category && (
                            <span className="rounded-full border border-[var(--c-border)] bg-[var(--c-surface)] px-2 py-0.5 text-[10px] text-[var(--c-muted)]">
                              {habit.category}
                            </span>
                          )}
                          {habit.mode === 'flex' && (
                            <span className="app-mono rounded-full border border-[#3ae484]/35 bg-[#3ae484]/12 px-2 py-0.5 text-[10px] font-medium">
                              <span className="app-gradient-text">{habit.perWeek || 3}x / wk</span>
                            </span>
                          )}
                        </div>
                        {habit.why && !habit.completed && (
                          <p className="mt-0.5 text-xs italic text-[var(--c-muted)] line-clamp-1">
                            &ldquo;{habit.why}&rdquo;
                          </p>
                        )}
                        {habit.isCount ? (
                          <div className="mt-1 flex items-center gap-2 text-xs text-[var(--c-faint)]">
                            <span className="app-mono">
                              {habit.currentVal} / {habit.targetVal} {habit.unit || 'units'}
                            </span>
                            <span className="h-1 w-1 rounded-full bg-[var(--c-border-strong)]" />
                            <span>{habit.progress}%</span>
                          </div>
                        ) : null}
                      </div>

                      {/* Right Controls */}
                      <div className="flex items-center gap-2.5 shrink-0">
                        {habit.mini && !habit.completed && (
                          <button
                            type="button"
                            onClick={(e) => handleToggleHabit(e, habit)}
                            title={`2-Min Fallback: ${habit.mini}`}
                            className="hidden sm:inline-flex rounded-lg border border-dashed border-[var(--c-border-strong)] bg-[var(--c-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--c-muted)] hover:border-[#3ae484] hover:text-[var(--c-text)] transition-colors"
                          >
                            2-Min: {habit.mini}
                          </button>
                        )}
                        {habit.isCount && (
                          <div
                            className="flex items-center gap-1 rounded-[11px] border border-[var(--c-border)] bg-[var(--c-surface)] p-0.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={(e) => handleDecrement(e, habit)}
                              disabled={habit.currentVal <= 0}
                              className="flex h-6 w-6 items-center justify-center rounded-lg text-[var(--c-muted)] hover:bg-[var(--c-surface-soft)] hover:text-[var(--c-text)] disabled:opacity-30 cursor-pointer"
                              title="Decrease"
                            >
                              <Minus size={12} />
                            </button>
                            <span className="app-mono w-8 text-center text-[11px] font-semibold text-[var(--c-text)]">
                              {habit.currentVal}/{habit.targetVal}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleIncrement(e, habit)}
                              className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#3ae484]/15 text-[var(--c-accent-text)] hover:bg-[#3ae484]/25 cursor-pointer"
                              title="Increase"
                            >
                              <Plus size={12} />
                            </button>
                          </div>
                        )}

                        <span className="app-mono inline-flex items-center gap-1 text-xs text-[var(--c-faint)]">
                          {streakStyle !== 'minimal' && streakStyle !== 'numeric' && (
                            <Flame size={13} className="text-[var(--c-accent-text)]" />
                          )}
                          <span className={habit.streak > 0 ? 'app-gradient-text font-semibold' : ''}>
                            {habit.streak}
                            {habit.mode === 'flex' ? 'w' : 'd'}
                          </span>
                        </span>
                      </div>
                    </div>
                  ))}
                    {restHabits.length > 0 && (
                      <div className="flex items-center justify-between gap-2 px-1 pt-1 text-xs text-[var(--c-faint)]">
                        <span>
                          {restHabits.length} rest-day {restHabits.length === 1 ? 'habit' : 'habits'} not scheduled today
                        </span>
                        <Link href="/habits" className="text-[var(--c-accent-text)] hover:underline shrink-0">
                          Full schedule &rarr;
                        </Link>
                      </div>
                    )}
                  </>
                )}
              </div>

              <p className="mt-5 min-h-5 text-sm text-[var(--c-muted)]" aria-live="polite">
                {activeCount === 0
                  ? 'Day one takes about thirty seconds.'
                  : dueCount === 0
                    ? 'Enjoy the rest day — your active chains stay intact.'
                    : allDoneToday
                      ? `All done. Every link for today is locked in.`
                      : `Finish the last ${pendingCount === 1 ? 'habit' : `${pendingCount} habits`} to extend your streak.`}
              </p>
            </div>

            {/* Bottom 2-Metric Inset Strip (mirrors Hero TodayCard) */}
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="app-inset p-4">
                <p className="text-xs sm:text-sm text-[var(--c-faint)]">Completion rate</p>
                <p className="app-display mt-1 text-2xl sm:text-3xl font-semibold text-[var(--c-text)]">
                  {successRate}
                </p>
              </div>
              <div className="app-inset p-4">
                <p className="text-xs sm:text-sm text-[var(--c-faint)]">Consistency score</p>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <p className="app-display text-2xl sm:text-3xl font-semibold app-gradient-text">
                    {consistencyGrade}
                  </p>
                  <span className="app-mono text-xs text-[var(--c-muted)]">
                    {completedCount}/{dueCount} today
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Daily Streaks Tile + Weekly Analytics Tile */}
          <div className="flex flex-col gap-5 lg:col-span-5">
            {/* Tile 1: Daily Streaks (mirrors Feature Card 1) */}
            <article className="app-tile p-6 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className="app-display flex items-center gap-2 text-xl font-semibold text-[var(--c-text)]">
                  <Flame className="h-5 w-5 text-[var(--c-accent-text)]" />
                  Daily streaks
                </h2>
                <span className="app-mono text-xs text-[var(--c-faint)]">Last 7 days</span>
              </div>
              <p className="mt-2 text-sm leading-6 text-[var(--c-muted)]">
                Every check-in adds a day to your chain. Watch your week fill up.
              </p>

              <ol className="mt-6 grid grid-cols-7 gap-2" aria-label="Last 7 days">
                {weekChain.map((day, idx) => (
                  <li key={idx} className="flex flex-col items-center gap-2">
                    <span
                      className="grid aspect-square w-full max-w-[46px] place-items-center rounded-full border transition-all"
                      style={
                        day.isToday && !allDoneToday
                          ? {
                              borderColor: 'rgba(58, 228, 132, 0.55)',
                              background: 'rgba(58, 228, 132, 0.1)',
                            }
                          : day.hasCheckIn
                            ? {
                                borderColor: 'transparent',
                                background: 'var(--c-flame)',
                                color: '#07140c',
                              }
                            : {
                                borderColor: 'var(--c-border)',
                                background: 'var(--c-inset)',
                                color: 'var(--c-faint)',
                              }
                      }
                    >
                      {day.isToday && !allDoneToday ? (
                        <Image
                          src="/habitly-mark.png"
                          alt="Today"
                          width={40}
                          height={40}
                          className="app-flame h-[62%] w-[62%] object-contain"
                          data-lit="true"
                        />
                      ) : day.hasCheckIn ? (
                        <Check className="h-4 w-4" strokeWidth={3} />
                      ) : (
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--c-border-strong)]" />
                      )}
                    </span>
                    <span
                      className={`app-mono text-xs ${
                        day.isToday ? 'font-semibold app-gradient-text' : 'text-[var(--c-faint)]'
                      }`}
                    >
                      {day.label}
                    </span>
                  </li>
                ))}
              </ol>

              {/* 30-Day Challenge Compact Strip */}
              <Link
                href="/challenges"
                className="app-inset mt-6 flex items-center justify-between gap-4 p-3.5 transition-colors hover:border-[var(--c-border-hover)]"
              >
                <div className="flex items-center gap-3.5">
                  <div className="relative h-12 w-12 flex-none">
                    <svg viewBox="0 0 60 60" className="h-full w-full -rotate-90">
                      <defs>
                        <linearGradient id="dashGoalFlame" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#b4ff3a" />
                          <stop offset="60%" stopColor="#3ae484" />
                          <stop offset="100%" stopColor="#14b87e" />
                        </linearGradient>
                      </defs>
                      <circle cx="30" cy="30" r={RING_RADIUS} fill="none" stroke="var(--c-border)" strokeWidth="5" />
                      <circle
                        cx="30"
                        cy="30"
                        r={RING_RADIUS}
                        fill="none"
                        stroke="url(#dashGoalFlame)"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={RING_CIRCUMFERENCE}
                        strokeDashoffset={ringOffset}
                      />
                    </svg>
                    <span className="app-mono absolute inset-0 flex items-center justify-center text-[11px] font-bold text-[var(--c-text)]">
                      {GOAL_DAY}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[var(--c-text)]">30-Day Consistency Quest</p>
                    <p className="text-xs text-[var(--c-muted)]">
                      Day {GOAL_DAY} of 30 &middot; {goalProgress}% complete
                    </p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-[var(--c-faint)] shrink-0" />
              </Link>
            </article>

            {/* Tile 2: Progress Analytics Bar Chart (mirrors Feature Card 4) */}
            {dashboardPrefs.showWeeklyChart && (
            <article className="app-tile flex-1 p-6 sm:p-7 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-3">
                <h2 className="app-display flex items-center gap-2 text-xl font-semibold text-[var(--c-text)]">
                  <BarChart3 className="h-5 w-5 text-[var(--c-accent-text)]" />
                  Progress analytics
                </h2>
                <Link
                  href="/analytics"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--c-accent-text)] hover:underline"
                >
                  <span className="app-gradient-text">Details</span> <ArrowUpRight size={13} />
                </Link>
              </div>

              <figure className="relative mt-6">
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 flex h-36 flex-col justify-between"
                  aria-hidden="true"
                >
                  <div className="app-gridline" />
                  <div className="app-gridline" />
                  <div className="app-gridline" />
                  <div className="app-gridline" />
                </div>

                <div className="relative flex h-36 items-end gap-2.5 sm:gap-3">
                  {weekChain.map((day, i) => {
                    const isPeak = day.isToday || (day.rate > 0 && day.rate === peakWeeklyRate);
                    return (
                      <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                        <span className="app-mono text-[11px] font-medium text-[var(--c-muted)]">
                          {day.rate}%
                        </span>
                        <div
                          className="app-bar"
                          style={{ height: `${Math.max(8, day.rate * 0.78)}%` }}
                          data-peak={isPeak}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="mt-2.5 flex gap-2.5 sm:gap-3" aria-hidden="true">
                  {weekChain.map((day, i) => (
                    <span
                      key={i}
                      className={`app-mono flex-1 text-center text-[11px] ${
                        day.isToday ? 'font-bold app-gradient-text' : 'text-[var(--c-faint)]'
                      }`}
                    >
                      {day.label}
                    </span>
                  ))}
                </div>
              </figure>
            </article>
            )}
          </div>
        </section>

        {/* ================= GAMIFICATION COMMAND ROW ================= */}
        {dashboardPrefs.showGamificationRow && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Card 1: Player Rank */}
          <Link href="/profile" className="app-tile group p-5 block">
            <div className="flex items-center justify-between mb-3">
              <span className="app-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--c-faint)]">
                Player Rank
              </span>
              <span className="app-mono rounded-full border border-[#3ae484]/35 bg-[#3ae484]/12 px-2.5 py-0.5 text-[11px] font-bold">
                <span className="app-gradient-text">LVL {level}</span>
              </span>
            </div>
            <div className="flex items-baseline justify-between mb-3">
              <span className="app-display text-2xl font-semibold text-[var(--c-text)]">
                {totalXp.toLocaleString()} <span className="text-xs font-normal text-[var(--c-muted)]">XP</span>
              </span>
              <span className="app-mono flex items-center gap-1 text-xs font-semibold text-amber-400">
                <Zap size={13} /> {sparksBalance}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--c-heat-0)]">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${levelProgress}%`, background: 'var(--c-flame-h)' }}
              />
            </div>
            <div className="mt-2.5 flex justify-between items-center text-[11px] text-[var(--c-muted)]">
              <span>{levelProgress}% to Lv {level + 1}</span>
              <span className="inline-flex items-center gap-0.5 text-[var(--c-accent-text)] group-hover:translate-x-0.5 transition-transform">
                <span className="app-gradient-text font-medium">Profile</span> <ChevronRight size={12} />
              </span>
            </div>
          </Link>

          {/* Card 2: Streak Shields */}
          <Link href="/habits" className="app-tile group p-5 block">
            <div className="flex items-center justify-between mb-3">
              <span className="app-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--c-faint)]">
                Streak Shields
              </span>
              <span className="app-mono flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-400/10 px-2.5 py-0.5 text-[11px] font-bold text-sky-400">
                <Shield size={11} /> {shieldsAvailable} Ready
              </span>
            </div>
            <p className="text-sm font-semibold text-[var(--c-text)]">
              {shieldsAvailable > 0 ? 'Protection armed' : 'No shields equipped'}
            </p>
            <p className="mt-1 text-xs text-[var(--c-muted)] leading-relaxed">
              Automatically guards active streaks from missed check-ins.
            </p>
            <div className="mt-3 pt-2.5 border-t border-[var(--c-border)] flex justify-between items-center text-[11px] text-[var(--c-muted)]">
              <span>{shieldUsages.length} used lifetime</span>
              <span className="text-sky-400 font-medium inline-flex items-center gap-0.5">
                Vault <ChevronRight size={12} />
              </span>
            </div>
          </Link>

          {/* Card 3: Active Quest */}
          <Link href="/challenges" className="app-tile group p-5 block">
            <div className="flex items-center justify-between mb-3">
              <span className="app-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--c-faint)]">
                Active Quest
              </span>
              <span className="app-mono rounded-full border border-purple-400/30 bg-purple-400/10 px-2.5 py-0.5 text-[11px] font-bold text-purple-300">
                Day {GOAL_DAY}/30
              </span>
            </div>
            <p className="text-sm font-semibold text-[var(--c-text)]">30-Day Consistency</p>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--c-heat-0)] my-3">
              <div
                className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-purple-400 to-indigo-400"
                style={{ width: `${goalProgress}%` }}
              />
            </div>
            <div className="flex justify-between items-center text-[11px] text-[var(--c-muted)]">
              <span className="text-amber-400 font-semibold flex items-center gap-1">
                <Zap size={11} /> +1,500 Sparks
              </span>
              <span className="text-purple-300 font-medium inline-flex items-center gap-0.5">
                Quests <ChevronRight size={12} />
              </span>
            </div>
          </Link>

          {/* Card 4: Latest Milestone */}
          <Link href="/achievements" className="app-tile group p-5 block">
            <div className="flex items-center justify-between mb-3">
              <span className="app-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--c-faint)]">
                Milestone
              </span>
              <span
                className="app-mono rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{
                  color: latestMilestone.color,
                  backgroundColor: `${latestMilestone.color}18`,
                  border: `1px solid ${latestMilestone.color}35`,
                }}
              >
                {latestMilestone.rarity}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
                style={{ borderColor: `${latestMilestone.color}40`, backgroundColor: `${latestMilestone.color}15` }}
              >
                <latestMilestone.icon size={19} color={latestMilestone.color} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[var(--c-text)] truncate">{latestMilestone.title}</h3>
                <p className="text-xs text-[var(--c-muted)] truncate">{latestMilestone.desc}</p>
              </div>
            </div>
            <div className="mt-3.5 pt-2.5 border-t border-[var(--c-border)] flex justify-between items-center text-[11px] text-[var(--c-muted)]">
              <span>Trophy gallery</span>
              <span className="text-amber-400 font-medium inline-flex items-center gap-0.5">
                Badges <ChevronRight size={12} />
              </span>
            </div>
          </Link>
        </section>
        )}

        {/* ================= HEATMAP & ACTIVITY / SUGGESTIONS ================= */}
        <section className="grid gap-5 lg:grid-cols-12">
          {/* Left: Heatmap tracking (mirrors Landing Page Heatmap card) */}
          {dashboardPrefs.showHeatmap && (
          <article className="app-tile p-6 sm:p-8 lg:col-span-7 flex flex-col justify-between">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="app-display text-2xl font-semibold text-[var(--c-text)]">
                    Heatmap tracking
                  </h2>
                  <p className="mt-1 text-sm text-[var(--c-muted)]">
                    18-week habit execution across {activeDaysCount} active days.
                  </p>
                </div>
                <div className="app-mono flex items-center gap-3 text-xs text-[var(--c-muted)]">
                  <span>
                    <strong className="text-[var(--c-text)]">{totalCompletionsCount}</strong> check-ins
                  </span>
                  <Link href="/analytics" className="hover:underline inline-flex items-center gap-0.5 text-[var(--c-accent-text)]">
                    <span className="app-gradient-text font-medium">Analytics</span> <ArrowUpRight size={13} />
                  </Link>
                </div>
              </div>

              <div className="mt-7 overflow-x-auto pb-2 no-scrollbar">
                <div className="grid grid-flow-col gap-1.5 min-w-[540px]">
                  {heatmapData.map((week, wIdx) => (
                    <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                      {week.map((day, dIdx) => (
                        <div
                          key={`${wIdx}-${dIdx}`}
                          data-l={day.level}
                          className="app-cell aspect-square w-full min-w-[14px] transition-transform duration-150 hover:scale-125 hover:ring-2 hover:ring-[#3ae484] cursor-pointer"
                          title={`${day.count} check-in${day.count === 1 ? '' : 's'} on ${day.dateStr}`}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between pt-4 border-t border-[var(--c-border)] text-xs text-[var(--c-faint)]">
              <span>Hover any cell for daily count</span>
              <div className="flex items-center gap-1.5">
                <span>Less</span>
                {[0, 1, 2, 3, 4].map((lvl) => (
                  <span key={lvl} className="app-cell h-3.5 w-3.5" data-l={lvl} />
                ))}
                <span>More</span>
              </div>
            </div>
          </article>
          )}

          {/* Right: Recent Check-ins + Suggested or CTA */}
          <div className={`flex flex-col gap-5 ${dashboardPrefs.showHeatmap ? 'lg:col-span-5' : 'lg:col-span-12'}`}>
            {/* Recent Check-ins styled like Smart Reminders */}
            <article className="app-tile p-6 sm:p-7">
              <div className="flex items-center justify-between mb-4">
                <h2 className="app-display flex items-center gap-2 text-xl font-semibold text-[var(--c-text)]">
                  <Activity className="h-5 w-5 text-[var(--c-accent-text)]" />
                  Recent activity
                </h2>
                <Link href="/profile" className="text-xs text-[var(--c-muted)] hover:text-[var(--c-text)]">
                  History &rarr;
                </Link>
              </div>

              {activity.length === 0 ? (
                <div className="app-inset p-5 text-center text-sm text-[var(--c-muted)]">
                  No check-ins logged yet. Tap a habit above to record your first win.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activity.map((item, i) => (
                    <div key={i} className="app-note">
                      <Image
                        src="/habitly-mark.png"
                        alt=""
                        width={40}
                        height={40}
                        className="mt-0.5 h-7 w-7 flex-none object-contain"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="font-semibold text-[var(--c-text)] truncate">{item.title}</span>
                          <span className="app-mono text-xs text-[var(--c-faint)] shrink-0">{item.time}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--c-muted)]">
                          Completed check-in &middot; +5 Sparks
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>

            {/* Quick-Add Suggestions OR CTA Banner */}
            {dashboardPrefs.showSuggestions && (availableSuggestions.length > 0 && !isLoading ? (
              <article className="app-tile p-6 sm:p-7 flex-1">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="app-display flex items-center gap-2 text-lg font-semibold text-[var(--c-text)]">
                    <Award className="h-4 w-4 text-[var(--c-accent-text)]" />
                    Quick-add habits
                  </h2>
                  <span className="app-mono text-[11px] text-[var(--c-faint)]">1-click setup</span>
                </div>
                <div className="space-y-2">
                  {availableSuggestions.slice(0, 3).map((suggested) => (
                    <div
                      key={suggested.title}
                      className="app-inset flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-[#3ae484]/15 text-[var(--c-accent-text)]">
                          <suggested.icon size={15} />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[var(--c-text)] truncate">{suggested.title}</p>
                          <p className="text-xs text-[var(--c-muted)] truncate">{suggested.description}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAddSuggested(suggested)}
                        disabled={isCreating}
                        className="app-btn app-btn-primary px-3 py-1.5 text-xs shrink-0"
                      >
                        <Plus size={13} strokeWidth={2.5} /> Add
                      </button>
                    </div>
                  ))}
                </div>
              </article>
            ) : (
              <article className="app-cta p-6 sm:p-7 flex-1 flex flex-col justify-between">
                <Image
                  src="/habitly-mark.png"
                  alt=""
                  width={180}
                  height={180}
                  className="app-flame pointer-events-none absolute -bottom-6 -right-4 h-36 w-auto object-contain opacity-85"
                  data-lit="true"
                  aria-hidden="true"
                />
                <div className="relative z-10 max-w-[78%]">
                  <p className="app-mono text-[11px] uppercase tracking-[0.18em] app-gradient-text font-semibold">
                    Compound Principle
                  </p>
                  <p className="app-display mt-2 text-xl font-semibold leading-snug text-[var(--c-text)]">
                    Small habits, repeated daily, become extraordinary results.
                  </p>
                </div>
                <div className="relative z-10 mt-5">
                  <Link href="/challenges" className="app-btn app-btn-primary px-4 py-2.5 text-xs">
                    Explore Quests <ChevronRight size={14} />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
