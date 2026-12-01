"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  CalendarCheck,
  Check,
  Flame,
  MessageSquare,
  Minus,
  Plus,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from "lucide-react";

import { useSession } from "next-auth/react";
import { useShieldUsages } from "@repo/query/gamification/useGamificationMutations";
import { useDailyNote } from "@repo/query/habits/useHabits";
import { useSaveDailyNote, useUpdateProgress } from "@repo/query/habits/useMutations";
import { useUserSettings } from "@repo/query/users/useUserMutations";
import { toast } from "react-hot-toast";

import Image from "next/image";
import { weekDays } from "./constants";
import { getHabitIcon } from "./habit-icons";
import type { Habit } from "./types";
import {
  baseMonday,
  getDateValue,
  getLogicalDate,
  habitStreak,
  isDateCompleted,
  isScheduledToday,
} from "./utils";

type TodayViewProps = {
  habits: Habit[];
  todayIndex: number;
  toggleDay: (id: string) => void;
  greeting: string;
  GreetingIcon: LucideIcon;
  dailyNote: string;
  setDailyNote: (value: string) => void;
  onAddHabit?: () => void;
};

const dailyTips = [
  "Never miss twice. One slip is an accident; two is the start of a new habit.",
  "Make it small. A two-minute version of a habit still keeps the chain alive.",
  "Stack it. Attach a new habit to something you already do every day.",
  "Show up first, perfect later. Consistency beats intensity.",
  "Make it obvious. Put the cue where you'll see it, like your water bottle on your desk.",
  "Track it today. The check-in itself is a tiny reward.",
  "Your streak is a promise to your future self. Keep it light, keep it going.",
];

export function TodayView({
  habits,
  todayIndex,
  toggleDay,
  greeting,
  GreetingIcon,
  onAddHabit,
}: TodayViewProps) {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id;
  const dayCutoffHour = (session?.user as any)?.dayCutoffHour ?? 0;

  const { data: shieldUsages = [] } = useShieldUsages(userId);
  const { data: userSettings } = useUserSettings(userId);
  const streakStyle = userSettings?.streakStyle || "flame";

  const todayDate = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => {
    const logical = getLogicalDate(new Date(), dayCutoffHour);
    const y = logical.getFullYear();
    const m = String(logical.getMonth() + 1).padStart(2, "0");
    const d = String(logical.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, [dayCutoffHour]);

  const { data: serverNote } = useDailyNote(userId, todayKey);
  const saveNoteMutation = useSaveDailyNote();
  const [noteContent, setNoteContent] = useState("");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (serverNote?.content !== undefined) {
      setNoteContent(serverNote.content);
    }
  }, [serverNote]);

  const handleNoteChange = (text: string) => {
    setNoteContent(text);
    setSaveStatus("saving");

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      if (!userId) return;
      saveNoteMutation.mutate(
        { userId, dateKey: todayKey, content: text },
        {
          onSuccess: () => {
            setSaveStatus("saved");
            setTimeout(() => setSaveStatus("idle"), 2500);
          },
          onError: () => {
            setSaveStatus("idle");
            toast.error("Failed to save reflection note.");
          },
        }
      );
    }, 800);
  };

  const updateProgressMutation = useUpdateProgress();
  const [optimisticValues, setOptimisticValues] = useState<Record<string, number>>({});

  const todayHabits = habits.map((h: any) => {
    const isCount = h.goal === "count";
    const targetVal = isCount ? h.target || 1 : 1;
    const serverVal = getDateValue(h.logs || [], todayDate, dayCutoffHour);
    const currentVal: number =
      (optimisticValues[h.id] !== undefined ? optimisticValues[h.id] : serverVal) ?? 0;
    const done = isCount ? currentVal >= targetVal : currentVal > 0;
    const scheduled = isScheduledToday(h, todayIndex, dayCutoffHour);

    let flexProgress = "";
    let flexMet = false;
    if (h.mode === "flex") {
      const monday = baseMonday(0);
      let weekCount = 0;
      for (let i = 0; i < 7; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        if (isDateCompleted(h.logs || [], d, dayCutoffHour, h.target || 1, h.goal || "done")) {
          weekCount++;
        }
      }
      const targetWeekly = h.perWeek || 3;
      flexProgress = `${weekCount}/${targetWeekly} this wk`;
      flexMet = weekCount >= targetWeekly;
    }

    return {
      ...h,
      done,
      currentVal,
      targetVal,
      isCount,
      scheduled,
      flexProgress,
      flexMet,
      streak: habitStreak(h.logs || [], shieldUsages, h.id, dayCutoffHour, h),
    };
  });

  const handleToggle = (habit: any) => {
    if (!habit.scheduled && !habit.done && habit.mode !== "flex") {
      toast.error(`"${habit.name}" is not scheduled for today.`);
      return;
    }

    const nextVal = habit.done ? 0 : habit.targetVal;
    setOptimisticValues((prev) => ({ ...prev, [habit.id]: nextVal }));

    if (habit.isCount) {
      updateProgressMutation.mutate({ id: habit.id, value: nextVal });
    } else {
      toggleDay(habit.id);
    }
  };

  const handleCompleteMini = (e: React.MouseEvent, habit: any) => {
    e.stopPropagation();
    if (habit.done) return;
    setOptimisticValues((prev) => ({ ...prev, [habit.id]: habit.targetVal }));
    if (habit.isCount) {
      updateProgressMutation.mutate(
        { id: habit.id, value: habit.targetVal },
        { onSuccess: () => toast.success(`2-Min version counts! "${habit.mini}" kept your chain alive.`) }
      );
    } else {
      toggleDay(habit.id);
      toast.success(`2-Min version completed! "${habit.mini}" kept your chain alive.`);
    }
  };

  const handleIncrement = (e: React.MouseEvent, habit: any) => {
    e.stopPropagation();
    const nextVal = habit.currentVal + 1;
    setOptimisticValues((prev) => ({ ...prev, [habit.id]: nextVal }));
    updateProgressMutation.mutate({ id: habit.id, value: nextVal });
  };

  const handleDecrement = (e: React.MouseEvent, habit: any) => {
    e.stopPropagation();
    if (habit.currentVal <= 0) return;
    const nextVal = Math.max(0, habit.currentVal - 1);
    setOptimisticValues((prev) => ({ ...prev, [habit.id]: nextVal }));
    updateProgressMutation.mutate({ id: habit.id, value: nextVal });
  };

  // Flex habits whose weekly quota is already satisfied move out of Pending into Rest Day (Optional)
  const pending = todayHabits.filter((h: any) => {
    if (h.done) return false;
    if (h.mode === "flex") return !h.flexMet;
    return h.scheduled;
  });
  const completed = todayHabits.filter((h: any) => h.done);
  const restHabits = todayHabits.filter((h: any) => {
    if (h.done) return false;
    if (h.mode === "flex") return h.flexMet;
    return !h.scheduled;
  });

  const completedCount = completed.length;
  const dueCount = pending.length + completed.length;
  const progress =
    dueCount === 0 ? (todayHabits.length > 0 ? 100 : 0) : Math.round((completedCount / dueCount) * 100);
  const isAllDone = dueCount > 0 && pending.length === 0;

  const monday = baseMonday(0);
  const weekOverview = weekDays.map((label, i) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    const isToday = i === todayIndex;
    const isFuture = i > todayIndex;
    const scheduledForDay = habits.filter((h: any) => {
      if (h.mode === "days" && Array.isArray(h.days) && h.days.length > 0) {
        return h.days.includes(i);
      }
      return true;
    });
    const dayTarget = scheduledForDay.length;
    const done = isToday
      ? completedCount
      : habits.filter((h: any) => isDateCompleted(h.logs || [], date, dayCutoffHour, h.target || 1, h.goal || "done")).length;
    const pct = dayTarget === 0 || isFuture ? 0 : Math.min(100, Math.round((done / dayTarget) * 100));
    return { label, date: date.getDate(), isToday, isFuture, done, dayTarget, pct };
  });

  const weekCheckins = weekOverview.reduce((acc, d) => acc + d.done, 0);
  const pastDaysOverview = weekOverview.slice(0, todayIndex + 1);
  const weekPossible = pastDaysOverview.reduce((acc, d) => acc + d.dayTarget, 0);
  const weekRate = weekPossible === 0 ? 0 : Math.min(100, Math.round((weekCheckins / weekPossible) * 100));
  const perfectDays = pastDaysOverview.filter((d) => d.pct === 100 && d.dayTarget > 0).length;
  const bestStreak = todayHabits.reduce((m: number, h: any) => Math.max(m, h.streak), 0);

  const dateLabel = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const dayOfYear = Math.floor(
    (new Date().getTime() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
  );
  const tip = dailyTips[dayOfYear % dailyTips.length];

  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  const headline = habits.length === 0
    ? "Ready to build?"
    : isAllDone
    ? "You crushed it."
    : completedCount === 0
    ? "Ready to build?"
    : "Keep going!";

  const subline = habits.length === 0
    ? "Add your first habit to get started."
    : isAllDone
    ? "All scheduled habits completed for today. Rest up!"
    : `${pending.length} ${pending.length === 1 ? "habit" : "habits"} left today. Tap one to check it off.`;

  const renderStreakPill = (habit: any) => {
    if (!habit.streak || habit.streak <= 0) return null;
    const unit = habit.mode === "flex" ? "w" : "d";
    if (streakStyle === "numeric") {
      return (
        <span
          className="app-mono inline-flex items-center rounded-[8px] border border-[var(--c-border)] bg-[var(--c-inset)] px-2 py-0.5 text-xs font-bold text-[var(--c-text)]"
          title={`${habit.streak}-${habit.mode === "flex" ? "week" : "day"} streak`}
        >
          {habit.streak}{unit}
        </span>
      );
    }
    if (streakStyle === "minimal") {
      return (
        <span className="app-mono text-xs font-semibold app-gradient-text">
          {habit.streak}{unit}
        </span>
      );
    }
    return (
      <span
        className="app-mono inline-flex items-center gap-1 rounded-full border border-[#3ae484]/35 bg-[#3ae484]/12 px-2.5 py-0.5 text-xs font-medium text-[var(--c-accent-text)]"
        title={`${habit.streak}-${habit.mode === "flex" ? "week" : "day"} streak`}
      >
        <Flame className="h-3 w-3" />
        <span className="app-gradient-text font-semibold">
          {habit.streak}{habit.mode === "flex" ? "w" : ""}
        </span>
      </span>
    );
  };

  const renderRow = (habit: any, isNext = false, isRest = false) => {
    const isCount = habit.isCount;
    const percentDone = Math.min(100, Math.round((habit.currentVal / Math.max(1, habit.targetVal)) * 100));
    const HabitIcon = getHabitIcon(habit.icon);
    const flexOptionalRest = habit.mode === "flex" && habit.flexMet && !habit.done;

    return (
      <div
        key={habit.id}
        onClick={() => handleToggle(habit)}
        data-done={habit.done}
        className={`app-habit group relative flex w-full flex-col sm:flex-row sm:items-center justify-between gap-4 text-left ${
          isRest && !habit.done && !flexOptionalRest
            ? "cursor-not-allowed opacity-60 border-dashed"
            : "cursor-pointer active:scale-[0.995]"
        }`}
        style={isNext && !habit.done ? { borderColor: "rgba(58, 228, 132, 0.42)" } : undefined}
      >
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleToggle(habit);
            }}
            disabled={isRest && !habit.done && !flexOptionalRest}
            aria-label={`${habit.done ? "Undo" : "Complete"} ${habit.name}`}
            data-done={habit.done}
            className={`app-box mt-0.5 sm:mt-0 ${isRest && !habit.done && !flexOptionalRest ? "border-dashed opacity-50" : "cursor-pointer"}`}
          >
            <Check className="h-4 w-4" strokeWidth={3} />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <HabitIcon className="h-4 w-4 shrink-0 text-[var(--c-accent-text)] opacity-85" />
              <span
                className={`truncate text-[15px] font-semibold transition-colors ${
                  habit.done
                    ? "line-through text-[var(--c-muted)] decoration-[var(--c-faint)]"
                    : "text-[var(--c-text)]"
                }`}
              >
                {habit.name}
              </span>

              {habit.category && (
                <span className="shrink-0 rounded-full border border-[var(--c-border)] bg-[var(--c-inset)] px-2 py-0.5 text-[10px] font-medium text-[var(--c-muted)]">
                  {habit.category}
                </span>
              )}

              {isNext && (
                <span className="app-mono shrink-0 rounded-full border border-[#3ae484]/35 bg-[#3ae484]/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                  <span className="app-gradient-text">Up next</span>
                </span>
              )}

              {habit.mode === "flex" && (
                <span className="app-mono shrink-0 rounded-full border border-[#3ae484]/35 bg-[#3ae484]/12 px-2 py-0.5 text-[10px] font-semibold">
                  <span className="app-gradient-text">{habit.flexProgress} {habit.flexMet ? "✓ Goal Met" : ""}</span>
                </span>
              )}

              {isRest && (
                <span className="app-mono shrink-0 rounded-full border border-[var(--c-border)] bg-[var(--c-inset)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--c-muted)]">
                  {flexOptionalRest ? "Weekly Target Met" : "Rest day"}
                </span>
              )}
            </div>

            {habit.why && !habit.done && (
              <p className="mt-1 text-xs italic text-[var(--c-muted)] line-clamp-1">
                &ldquo;{habit.why}&rdquo;
              </p>
            )}

            {isCount && (
              <div className="mt-2 space-y-1.5 max-w-xs">
                <div className="app-mono flex items-center justify-between text-xs font-medium">
                  <span className={habit.done ? "app-gradient-text font-semibold" : "text-[var(--c-muted)]"}>
                    {habit.currentVal} / {habit.targetVal} {habit.unit || "units"}
                  </span>
                  <span className="text-[var(--c-muted)]">{percentDone}%</span>
                </div>
                <div className="h-1.5 w-full bg-[var(--c-heat-0)] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${percentDone}%`,
                      background: "var(--c-flame-h)",
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--c-border)]">
          {habit.mini && !habit.done && !isRest && (
            <button
              type="button"
              onClick={(e) => handleCompleteMini(e, habit)}
              title={`Hard day fallback: ${habit.mini} (counts toward streak)`}
              className="rounded-[10px] border border-dashed border-[var(--c-border-strong)] bg-[var(--c-inset)] px-2.5 py-1 text-[11px] font-medium text-[var(--c-muted)] hover:border-[var(--c-accent-text)] hover:text-[var(--c-text)] transition-colors"
            >
              2-Min: {habit.mini}
            </button>
          )}

          {isCount && (!isRest || flexOptionalRest) && (
            <div
              className="flex items-center gap-1 bg-[var(--c-inset)] p-1 rounded-[11px] border border-[var(--c-border)]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={(e) => handleDecrement(e, habit)}
                disabled={habit.currentVal <= 0}
                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-[var(--c-surface-soft)] text-[var(--c-text)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                title="Decrease count"
              >
                <Minus size={13} />
              </button>
              <span className="app-mono w-8 text-center text-xs font-bold text-[var(--c-text)]">
                {habit.currentVal}
              </span>
              <button
                type="button"
                onClick={(e) => handleIncrement(e, habit)}
                className="h-7 w-7 flex items-center justify-center rounded-lg bg-[#3ae484]/15 text-[var(--c-accent-text)] hover:bg-[#3ae484]/25 transition-colors font-bold cursor-pointer"
                title="Increase count"
              >
                <Plus size={13} />
              </button>
            </div>
          )}

          {renderStreakPill(habit)}

          {!habit.done && !isRest && (
            <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-400/12 px-2.5 py-0.5 text-xs font-semibold text-amber-400">
              <Sparkles className="h-3 w-3" />+5
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-6">
        <section className="app-spotlight p-6 sm:p-8">
          <div className="flex items-center justify-between gap-6">
            <div className="min-w-0">
              <div className="mb-2.5 flex items-center gap-2 text-[var(--c-muted)]">
                <GreetingIcon className="h-4 w-4 text-[var(--c-accent-text)]" />
                <span className="app-mono text-[11px] font-medium uppercase tracking-[0.2em]">
                  {greeting} · {dateLabel}
                </span>
              </div>
              <h1 className="app-display text-3xl font-bold tracking-[-0.03em] text-[var(--c-text)] sm:text-4xl">
                {headline}
              </h1>
              <p className="mt-2 text-sm sm:text-base text-[var(--c-muted)]">
                {habits.length === 0 ? "Add your first habit to get started." : subline}
              </p>
            </div>

            <div className="relative flex h-26 w-26 shrink-0 items-center justify-center sm:h-30 sm:w-30">
              <svg className="h-full w-full -rotate-90 transform" viewBox="0 0 100 100">
                <defs>
                  <linearGradient id="todayFlameGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#b4ff3a" />
                    <stop offset="58%" stopColor="#3ae484" />
                    <stop offset="100%" stopColor="#14b87e" />
                  </linearGradient>
                </defs>
                <circle strokeWidth="8" cx="50" cy="50" r={radius} fill="transparent" stroke="var(--c-border)" />
                <circle
                  strokeWidth="8"
                  strokeLinecap="round"
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="transparent"
                  stroke="url(#todayFlameGrad)"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute flex flex-col items-center justify-center">
                <span className="app-mono text-2xl font-bold text-[var(--c-text)]">
                  {progress}%
                </span>
                <span className="app-mono text-[10px] text-[var(--c-muted)]">
                  {completedCount}/{dueCount}
                </span>
              </div>
            </div>
          </div>

          {dueCount > 0 && (
            <div className="mt-6 flex gap-1.5">
              {Array.from({ length: dueCount }).map((_, idx) => (
                <div
                  key={idx}
                  className="app-seg"
                  data-on={idx < completedCount}
                />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-6">
          {habits.length === 0 ? (
            <div className="app-tile border-dashed p-10 text-center text-[var(--c-muted)]">
              <Target className="mx-auto mb-3 h-8 w-8 text-[var(--c-accent-text)]" />
              <p className="app-display text-lg font-semibold text-[var(--c-text)]">No habits yet</p>
              <p className="mt-1 text-sm">Add your first habit to start your routine.</p>
              {onAddHabit && (
                <button
                  type="button"
                  onClick={onAddHabit}
                  className="app-btn app-btn-primary mt-5 px-5 py-2.5 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Add a habit
                </button>
              )}
            </div>
          ) : (
            <>
              {isAllDone && (
                <div className="app-tile flex flex-col items-center justify-center p-10 text-center">
                  <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-[#a8fe43]/30 bg-[#a8fe43]/12">
                    <Trophy className="h-8 w-8 text-[var(--c-accent-text)]" />
                  </div>
                  <h3 className="app-display mb-2 text-xl font-bold text-[var(--c-text)]">
                    Perfect Day
                  </h3>
                  <p className="text-sm text-[var(--c-muted)]">
                    Everything scheduled for today is done. Come back tomorrow to keep the chain going.
                  </p>
                </div>
              )}

              {pending.length > 0 && (
                <div className="space-y-3">
                  <h3 className="app-mono text-xs font-semibold uppercase tracking-[0.2em] text-[var(--c-muted)]">
                    To do · {pending.length}
                  </h3>
                  {pending.map((h: any, i: number) => renderRow(h, i === 0, false))}
                </div>
              )}

              {completed.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="app-mono text-xs font-semibold uppercase tracking-[0.2em] text-[var(--c-muted)]">
                      Completed · {completed.length}
                    </h3>
                    <span className="text-xs text-[var(--c-faint)]">
                      Tap to undo or edit count
                    </span>
                  </div>
                  {completed.map((h: any) => renderRow(h, false, false))}
                </div>
              )}

              {restHabits.length > 0 && (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h3 className="app-mono text-xs font-semibold uppercase tracking-[0.2em] text-[var(--c-muted)]">
                      Rest / Weekly Target Met · {restHabits.length}
                    </h3>
                    <span className="text-xs text-[var(--c-faint)]">
                      Optional today
                    </span>
                  </div>
                  {restHabits.map((h: any) => renderRow(h, false, true))}
                </div>
              )}

              {onAddHabit && (
                <button
                  type="button"
                  onClick={onAddHabit}
                  className="flex w-full items-center justify-center gap-2 rounded-[18px] border border-dashed border-[var(--c-border)] bg-[var(--c-inset)] p-4 text-sm font-medium text-[var(--c-muted)] transition hover:border-[var(--c-border-strong)] hover:text-[var(--c-text)] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Add a habit
                </button>
              )}
            </>
          )}
        </section>

        <section>
          <div className="app-tile p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-[var(--c-accent-text)]" />
                <h3 className="app-display text-base font-bold text-[var(--c-text)]">
                  Daily Reflection
                </h3>
              </div>
              <div className="flex items-center gap-3">
                {saveStatus === "saving" && (
                  <span className="text-xs text-amber-400 animate-pulse font-medium">Saving...</span>
                )}
                {saveStatus === "saved" && (
                  <span className="text-xs app-gradient-text font-medium">Saved to database ✓</span>
                )}
                <span className="app-mono text-xs text-[var(--c-faint)]">
                  {noteContent.length}/280
                </span>
              </div>
            </div>
            <textarea
              value={noteContent}
              maxLength={280}
              onChange={(e) => handleNoteChange(e.target.value)}
              placeholder="How did today feel? Any blockers or wins? (Persisted to your journal)"
              className="h-24 w-full resize-none rounded-[14px] border border-[var(--c-border)] bg-[var(--c-inset)] p-3.5 text-sm text-[var(--c-text)] outline-none transition-colors focus:border-[var(--c-accent-text)]/60"
            />
          </div>
        </section>
      </div>

      <aside className="space-y-6">
        <section className="app-tile p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[var(--c-accent-text)]" />
              <h3 className="app-display text-base font-bold text-[var(--c-text)]">
                Daily streaks
              </h3>
            </div>
            <span className="app-mono text-xs font-semibold app-gradient-text">
              {weekRate}%
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {weekOverview.map((d) => {
              const full = d.pct === 100 && d.dayTarget > 0;
              const partial = !full && !d.isFuture && d.pct > 0;
              return (
                <div key={d.label} className={`flex flex-col items-center gap-1.5 ${d.isFuture ? "opacity-40" : ""}`}>
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-[11px] font-semibold transition-all ${
                      full
                        ? "text-[#07140c] shadow-[0_6px_16px_rgba(58,228,132,0.22)]"
                        : d.isToday
                        ? "border border-[#3ae484]/60 bg-[var(--c-inset)] shadow-[0_0_16px_rgba(58,228,132,0.2)]"
                        : partial
                        ? "border border-[#3ae484]/45 bg-[#3ae484]/15 text-[var(--c-accent-text)]"
                        : "border border-[var(--c-border)] bg-[var(--c-inset)] text-[var(--c-muted)]"
                    }`}
                    style={full ? { background: "var(--c-flame)" } : undefined}
                    title={`${d.label}: ${d.done}/${d.dayTarget} done`}
                  >
                    {full ? (
                      <Check className="h-4 w-4" strokeWidth={3} />
                    ) : d.isToday ? (
                      <Image src="/habitly-mark.png" alt="Today" width={16} height={16} className="h-4 w-4 object-contain" />
                    ) : (
                      <span className="app-mono">{d.date}</span>
                    )}
                  </div>
                  <span
                    className={`app-mono text-[10px] uppercase font-medium ${
                      d.isToday ? "app-gradient-text font-semibold" : "text-[var(--c-muted)]"
                    }`}
                  >
                    {d.label.slice(0, 1)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3">
          {[
            { label: "Best streak", value: `${bestStreak}`, icon: Flame, colorClass: "text-[var(--c-accent-text)]" },
            { label: "Perfect days", value: String(perfectDays), icon: Trophy, colorClass: "text-[#3ae484]" },
            { label: "Week check-ins", value: String(weekCheckins), icon: CalendarCheck, colorClass: "text-emerald-400" },
            { label: "Sparks today", value: `+${completedCount * 5}`, icon: Sparkles, colorClass: "text-amber-400" },
          ].map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.label} className="app-tile p-4">
                <Icon className={`h-4 w-4 ${s.colorClass}`} />
                <p className="app-display mt-3 text-2xl font-bold text-[var(--c-text)]">
                  {s.value}
                </p>
                <p className="app-mono mt-0.5 text-[10px] uppercase tracking-wider text-[var(--c-muted)]">
                  {s.label}
                </p>
              </div>
            );
          })}
        </section>

        <section className="app-cta p-5">
          <div className="mb-2 flex items-center gap-2">
            <Zap className="h-4 w-4 text-[var(--c-accent-text)]" />
            <h3 className="app-mono text-[11px] font-semibold uppercase tracking-[0.2em] app-gradient-text">
              Tip of the day
            </h3>
          </div>
          <p className="text-sm leading-relaxed text-[var(--c-text)]">
            {tip}
          </p>
        </section>
      </aside>
    </div>
  );
}
