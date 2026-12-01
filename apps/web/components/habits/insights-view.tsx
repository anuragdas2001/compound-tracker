"use client";

import { useMemo } from "react";
import type { Dispatch, ElementType, SetStateAction } from "react";
import {
  Archive,
  BarChart3,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  MoreHorizontal,
  Pencil,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
} from "lucide-react";

import { monthNames, weekDays } from "./constants";
import type { Habit, HabitRow } from "./types";
import { baseMonday, formatWeekLabel, getMonthWeekOffsets, monthStartOffset } from "./utils";
import { toast } from "react-hot-toast";

function getScheduleBadge(habit: Habit) {
  if (habit.mode === "flex") {
    return `${habit.perWeek || 3}x / week`;
  }
  if (habit.mode !== "days" || !habit.days || habit.days.length === 0) return null;
  const d = [...habit.days].sort((a, b) => a - b);
  if (d.length === 7) return null;
  if (d.length === 5 && d.every((x, i) => x === i)) return "Mon-Fri";
  if (d.length === 2 && d[0] === 5 && d[1] === 6) return "Sat-Sun";
  return d.map((i) => weekDays[i]).join(", ");
}

type InsightsViewProps = {
  habits: Habit[];
  habitRows: HabitRow[];
  weekOffset: number;
  setWeekOffset: Dispatch<SetStateAction<number>>;
  toggleDay: (habitId: string, dayIndex: number, weekOff?: number) => void;
  deleteHabit: (habitId: string) => void;
  editHabit: (habitId: string) => void;
  archiveHabit?: (habitId: string) => void;
  menuOpenId: string | null;
  setMenuOpenId: Dispatch<SetStateAction<string | null>>;
};

export function InsightsView({
  habits,
  habitRows,
  weekOffset,
  setWeekOffset,
  toggleDay,
  deleteHabit,
  editHabit,
  archiveHabit,
  menuOpenId,
  setMenuOpenId,
}: InsightsViewProps) {
  const monthWeeks = useMemo(() => getMonthWeekOffsets(weekOffset), [weekOffset]);

  const { viewedMonth, viewedYear } = useMemo(() => {
    const v = baseMonday(weekOffset);
    return { viewedMonth: v.getMonth(), viewedYear: v.getFullYear() };
  }, [weekOffset]);

  const weekDates = useMemo(() => {
    const start = baseMonday(weekOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [weekOffset]);

  const totalCompleted = habitRows.reduce(
    (acc, h) => acc + h.week.filter(Boolean).length,
    0
  );
  const totalPossible = habitRows.reduce((acc, h) => {
    if (h.mode === "days" && h.days && h.days.length > 0) {
      return acc + h.days.length;
    }
    return acc + 7;
  }, 0) || 1;
  const completionRate = Math.round((totalCompleted / totalPossible) * 100);
  const overallBest = habitRows.length
    ? Math.max(...habitRows.map((h) => h.best))
    : 0;

  const dailyCompletion = useMemo(
    () =>
      weekDays.map((_, i) => {
        const scheduledHabits = habitRows.filter((h) =>
          h.mode !== "days" || !h.days?.length || h.days.includes(i)
        );
        if (!scheduledHabits.length) return 0;
        const done = scheduledHabits.filter((h) => h.week[i]).length;
        return Math.round((done / scheduledHabits.length) * 100);
      }),
    [habitRows]
  );

  const peakValue = Math.max(...dailyCompletion);
  const topHabits = [...habitRows].sort((a, b) => b.streak - a.streak).slice(0, 3);

  return (
    <div className="space-y-8">
      {/* Global Status */}
      <section>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard label="Active Habits" value={String(habits.length).padStart(2, "0")} icon={Target} />
          <StatCard label="Completion" value={`${completionRate}%`} icon={TrendingUp} highlight />
          <StatCard label="Check-ins" value={String(totalCompleted)} icon={CalendarCheck} />
          <StatCard label="Best Streak" value={`${overallBest}d`} icon={Trophy} />
        </div>
      </section>

      {/* Momentum Board */}
      <section>
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="app-display text-2xl sm:text-3xl font-semibold text-[var(--c-text)]">
              Momentum Board
            </h2>
            <p className="mt-1 text-sm text-[var(--c-muted)]">
              {formatWeekLabel(weekOffset)}
            </p>
          </div>
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className="app-btn app-btn-ghost px-3.5 py-2 text-xs"
            >
              This week
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              className="flex h-9 w-9 items-center justify-center rounded-[12px] border border-[var(--c-border-strong)] bg-[var(--c-surface)] text-[var(--c-muted)] transition hover:border-[var(--c-border-hover)] hover:text-[var(--c-text)] cursor-pointer"
              aria-label="Previous week"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 1)}
              className="flex h-9 w-9 items-center justify-center rounded-[12px] border border-[var(--c-border-strong)] bg-[var(--c-surface)] text-[var(--c-muted)] transition hover:border-[var(--c-border-hover)] hover:text-[var(--c-text)] cursor-pointer"
              aria-label="Next week"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="app-tile overflow-hidden">
          {/* Compact Date Navigator */}
          <div className="flex flex-col gap-4 border-b border-[var(--c-border)] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Year Control */}
              <div className="app-inset inline-flex items-center gap-2 rounded-[12px] p-1">
                <button
                  type="button"
                  onClick={() => setWeekOffset(monthStartOffset(viewedYear - 1, viewedMonth))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--c-muted)] hover:bg-[var(--c-surface)] hover:text-[var(--c-text)] transition cursor-pointer"
                  aria-label="Previous year"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="app-mono px-2 text-xs font-semibold text-[var(--c-text)]">
                  {viewedYear}
                </span>
                <button
                  type="button"
                  onClick={() => setWeekOffset(monthStartOffset(viewedYear + 1, viewedMonth))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--c-muted)] hover:bg-[var(--c-surface)] hover:text-[var(--c-text)] transition cursor-pointer"
                  aria-label="Next year"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Week Pills */}
              <div className="app-inset inline-flex items-center gap-1 rounded-[12px] p-1">
                {monthWeeks.map((offset, i) => {
                  const isActive = offset === weekOffset;
                  return (
                    <button
                      key={offset}
                      type="button"
                      onClick={() => setWeekOffset(offset)}
                      title={formatWeekLabel(offset)}
                      aria-label={`Week ${i + 1}`}
                      className={`app-mono rounded-[9px] px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                        isActive
                          ? "app-gradient-btn text-[#07140c]"
                          : "text-[var(--c-muted)] hover:text-[var(--c-text)]"
                      }`}
                    >
                      Wk {i + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Month Pills */}
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {monthNames.map((name, m) => {
                const isActive = m === viewedMonth;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => setWeekOffset(monthStartOffset(viewedYear, m))}
                    aria-label={`${name} ${viewedYear}`}
                    className={`app-mono flex-none rounded-[10px] border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                      isActive
                        ? "border-[#3ae484]/40 bg-[#3ae484]/15 font-semibold"
                        : "border-transparent bg-[var(--c-inset)] text-[var(--c-muted)] hover:border-[var(--c-border)] hover:text-[var(--c-text)]"
                    }`}
                  >
                    <span className={isActive ? "app-gradient-text font-semibold" : ""}>{name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {habits.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Target className="mx-auto mb-3 h-8 w-8 text-[var(--c-accent-text)]" />
              <p className="font-semibold text-[var(--c-text)]">No habits yet</p>
              <p className="mt-1 text-sm text-[var(--c-muted)]">
                Add your first one to start building a streak.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[680px]">
                {/* Matrix Header */}
                <div className="grid grid-cols-[280px_1fr] border-b border-[var(--c-border)] px-6 py-3.5 bg-[var(--c-inset)]">
                  <div className="app-mono flex items-center text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--c-faint)]">
                    Routine
                  </div>
                  <div className="grid grid-cols-7">
                    {weekDates.map((date, i) => {
                      const isToday =
                        date.toDateString() === new Date().toDateString();
                      return (
                        <div key={i} className="text-center">
                          <div
                            className={`text-xs font-medium ${
                              isToday ? "app-gradient-text font-semibold" : "text-[var(--c-muted)]"
                            }`}
                          >
                            {weekDays[i]}
                          </div>
                          <div
                            className={`app-mono mt-0.5 text-[11px] ${
                              isToday ? "app-gradient-text font-bold" : "text-[var(--c-faint)]"
                            }`}
                          >
                            {date.getDate()}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Habit Rows */}
                {habitRows.map((habit, index) => {
                  const isNearBottom = index >= habitRows.length - 1;
                  return (
                    <div
                      key={habit.id}
                      className={`grid grid-cols-[280px_1fr] items-center border-b border-[var(--c-border)] px-6 py-4 transition-colors last:border-0 hover:bg-[var(--c-inset)] ${
                        menuOpenId === habit.id ? "relative z-30" : "relative z-0"
                      }`}
                    >
                      <div className="flex items-center justify-between pr-5">
                        <div className="min-w-0 pr-2">
                          <h3 className="truncate text-[15px] font-semibold text-[var(--c-text)]" title={habit.name}>
                            {habit.name}
                          </h3>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span className="app-mono inline-flex items-center gap-1 rounded-full border border-[#3ae484]/35 bg-[#3ae484]/12 px-2 py-0.5 text-[11px] font-semibold text-[var(--c-accent-text)]">
                              <Flame className="h-3 w-3" />
                              <span className="app-gradient-text">{habit.streak}</span>
                            </span>
                            <span className="app-mono inline-flex items-center gap-1 rounded-full border border-[var(--c-border)] px-2 py-0.5 text-[11px] text-[var(--c-muted)]">
                              <Trophy className="h-3 w-3" />
                              {habit.best}
                            </span>
                            {getScheduleBadge(habit) && (
                              <span className="app-mono inline-flex items-center rounded-full border border-[var(--c-border)] px-2 py-0.5 text-[11px] text-[var(--c-faint)]">
                                {getScheduleBadge(habit)}
                              </span>
                            )}
                            {habit.goal === "count" && habit.target && (
                              <span className="app-mono inline-flex items-center rounded-full border border-[var(--c-border)] px-2 py-0.5 text-[11px] text-[var(--c-faint)]">
                                {habit.target} {habit.unit || "units"}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={() => setMenuOpenId(menuOpenId === habit.id ? null : habit.id)}
                            className="rounded-lg p-1.5 text-[var(--c-muted)] transition-colors hover:bg-[var(--c-surface-soft)] hover:text-[var(--c-text)] cursor-pointer"
                            aria-label={`Menu for ${habit.name}`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                          {menuOpenId === habit.id && (
                            <div
                              className={`absolute right-0 z-50 w-44 rounded-2xl border border-[var(--c-border-strong)] bg-[var(--c-surface-soft)] p-1.5 shadow-2xl backdrop-blur-xl ${
                                isNearBottom ? "bottom-full mb-2" : "top-full mt-2"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  editHabit(habit.id);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--c-text)] transition-colors hover:bg-[var(--c-inset)] cursor-pointer"
                              >
                                <Pencil className="h-4 w-4 text-[var(--c-muted)]" />
                                Edit habit
                              </button>
                              {archiveHabit && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMenuOpenId(null);
                                    archiveHabit(habit.id);
                                  }}
                                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-amber-400 transition-colors hover:bg-amber-500/10 cursor-pointer"
                                >
                                  <Archive className="h-4 w-4" />
                                  Archive habit
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setMenuOpenId(null);
                                  deleteHabit(habit.id);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-red-400 transition-colors hover:bg-red-500/10 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                                Delete habit
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-7 gap-2">
                        {habit.week.map((done, dayIndex) => {
                          const isPicked =
                            habit.mode !== "days" ||
                            !habit.days?.length ||
                            habit.days.includes(dayIndex);

                          const targetDate = weekDates[dayIndex];
                          const isPast = targetDate
                            ? new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()).getTime() <
                              new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime()
                            : false;

                          const isExpired = isPast && !done;

                          return (
                            <div key={dayIndex} className="flex justify-center">
                              <button
                                type="button"
                                onClick={() => {
                                  if (!isPicked && !done) {
                                    toast.error(`"${habit.name}" is only scheduled for ${getScheduleBadge(habit) || "selected days"}`);
                                    return;
                                  }
                                  if (isExpired) {
                                    toast.error(`"${habit.name}" cannot be marked complete after ${weekDays[dayIndex]} has passed.`);
                                    return;
                                  }
                                  toggleDay(habit.id, dayIndex, weekOffset);
                                }}
                                disabled={(!isPicked && !done) || isExpired}
                                title={
                                  !isPicked
                                    ? `${habit.name} is not scheduled for ${weekDays[dayIndex]}`
                                    : done
                                      ? `Completed on ${weekDays[dayIndex]}`
                                      : isPast
                                        ? `Missed on ${weekDays[dayIndex]} (expired)`
                                        : `Mark complete for ${weekDays[dayIndex]}`
                                }
                                aria-label={`${habit.name} ${weekDays[dayIndex]} ${
                                  done ? "completed" : isExpired ? "expired" : isPicked ? "incomplete" : "not scheduled"
                                }`}
                                className={`h-11 w-11 rounded-[12px] border transition-all flex items-center justify-center ${
                                  (!isPicked && !done) || isExpired
                                    ? "cursor-not-allowed opacity-35 border-dashed border-[var(--c-border)] bg-transparent"
                                    : done
                                      ? "border-transparent text-[#07140c] shadow-[0_0_16px_-4px_rgba(168,254,67,0.45)] hover:scale-105 cursor-pointer"
                                      : "border-[var(--c-border-strong)] bg-[var(--c-inset)] hover:border-[#a8fe43]/60 hover:scale-105 cursor-pointer"
                                }`}
                                style={done ? { background: "var(--c-flame)" } : undefined}
                              >
                                {done ? (
                                  <Check className="h-5 w-5 text-[#07140c]" strokeWidth={3} />
                                ) : !isPicked ? (
                                  <span className="text-xs select-none text-[var(--c-faint)]">—</span>
                                ) : isExpired ? (
                                  <span className="text-xs select-none font-bold text-[var(--c-faint)]">✕</span>
                                ) : null}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Bottom Charts & Top Habits */}
      <div className="grid gap-5 md:grid-cols-2">
        <section className="app-tile p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h3 className="app-display flex items-center gap-2 text-xl font-semibold text-[var(--c-text)]">
              <BarChart3 className="h-5 w-5 text-[var(--c-accent-text)]" />
              Weekly progress
            </h3>
            <span className="app-mono text-xs text-[var(--c-faint)]">{completionRate}% avg</span>
          </div>

          <figure className="relative mt-7">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 flex h-40 flex-col justify-between"
              aria-hidden="true"
            >
              <div className="app-gridline" />
              <div className="app-gridline" />
              <div className="app-gridline" />
              <div className="app-gridline" />
            </div>

            <div className="relative flex h-40 items-end gap-3">
              {dailyCompletion.map((pct, i) => {
                const isPeak = pct === peakValue && pct > 0;
                return (
                  <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="app-mono text-[11px] font-medium text-[var(--c-muted)]">
                      {pct}%
                    </span>
                    <div
                      className="app-bar"
                      style={{ height: `${Math.max(8, pct * 0.8)}%` }}
                      data-peak={isPeak}
                    />
                  </div>
                );
              })}
            </div>

            <div className="mt-2.5 flex gap-3" aria-hidden="true">
              {weekDays.map((day, i) => (
                <span key={i} className="app-mono flex-1 text-center text-[11px] text-[var(--c-faint)]">
                  {day}
                </span>
              ))}
            </div>
          </figure>
        </section>

        <section className="app-tile p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3">
            <h3 className="app-display flex items-center gap-2 text-xl font-semibold text-[var(--c-text)]">
              <Trophy className="h-5 w-5 text-[var(--c-accent-text)]" />
              Top habits
            </h3>
            <span className="app-mono text-xs text-[var(--c-faint)]">By streak</span>
          </div>
          <div className="mt-5 space-y-2.5">
            {topHabits.length === 0 ? (
              <div className="app-inset p-6 text-center text-sm text-[var(--c-muted)]">
                Add a habit to see your top performers.
              </div>
            ) : (
              topHabits.map((habit, i) => (
                <div
                  key={habit.id}
                  className="app-inset flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="app-mono text-xs font-semibold text-[var(--c-faint)]">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="font-semibold text-[var(--c-text)] truncate">{habit.name}</span>
                  </div>
                  <span className="app-mono inline-flex items-center gap-1 rounded-full border border-[#3ae484]/35 bg-[#3ae484]/12 px-3 py-1 text-xs font-semibold text-[var(--c-accent-text)] shrink-0">
                    <Flame className="h-3 w-3" />
                    <span className="app-gradient-text">{habit.streak} days</span>
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {menuOpenId && (
        <div className="fixed inset-0 z-20" onClick={() => setMenuOpenId(null)} />
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  highlight,
}: {
  label: string;
  value: string;
  icon: ElementType;
  highlight?: boolean;
}) {
  return (
    <div className="app-tile rounded-[24px] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="app-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--c-faint)]">
            {label}
          </p>
          <p
            className={`app-display mt-2 text-3xl font-semibold ${
              highlight ? "text-[var(--c-accent-text)]" : "text-[var(--c-text)]"
            }`}
          >
            {value}
          </p>
        </div>
        <div className="app-inset flex h-9 w-9 items-center justify-center rounded-[11px] text-[var(--c-accent-text)]">
          <Icon size={17} />
        </div>
      </div>
    </div>
  );
}
