"use client";

import { Archive, Flame, RotateCcw, Target, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { useArchivedHabits } from "@repo/query/habits/useHabits";
import { useUnarchiveHabit, useDeleteHabit } from "@repo/query/habits/useMutations";
import { useSession } from "next-auth/react";

import { fontMono } from "./constants";

export function ArchivedView() {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id;

  const { data: archivedHabits = [], isLoading } = useArchivedHabits(userId);
  const unarchiveMutation = useUnarchiveHabit();
  const deleteMutation = useDeleteHabit();

  const handleRestore = (habitId: string, title: string) => {
    unarchiveMutation.mutate(habitId, {
      onSuccess: () => {
        toast.success(`"${title}" restored to active board!`);
      },
      onError: (err: any) => {
        toast.error(err.response?.data?.message || "Failed to restore habit.");
      },
    });
  };

  const handleDelete = (habitId: string, title: string) => {
    if (confirm(`Permanently delete "${title}" and all its logged history? This action cannot be undone.`)) {
      deleteMutation.mutate(habitId, {
        onSuccess: () => {
          toast.success(`"${title}" deleted permanently.`);
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || "Failed to delete habit.");
        },
      });
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="app-spotlight flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 sm:p-7">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-400/10 text-amber-400 border border-amber-400/25">
            <Archive size={22} />
          </div>
          <div>
            <h2 className="app-display text-2xl font-semibold text-[var(--c-text)]">
              Archived Habits
            </h2>
            <p className="text-xs sm:text-sm mt-0.5 text-[var(--c-muted)]">
              Paused routines preserved with their lifetime logging data. Restore them back to active anytime.
            </p>
          </div>
        </div>

        <span
          className="app-inset self-start sm:self-auto px-3.5 py-1.5 rounded-full text-xs font-semibold text-[var(--c-muted)]"
          style={fontMono}
        >
          {archivedHabits.length} {archivedHabits.length === 1 ? "habit" : "habits"}
        </span>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#3ae484] border-t-transparent" />
          <p className="text-xs text-[var(--c-muted)]">Loading archived habits...</p>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && archivedHabits.length === 0 && (
        <div className="app-tile flex flex-col items-center justify-center py-20 px-6 text-center">
          <div className="app-inset flex h-16 w-16 items-center justify-center rounded-2xl text-[var(--c-muted)] mb-4">
            <Archive size={28} />
          </div>
          <h3 className="app-display text-xl font-semibold text-[var(--c-text)]">
            No habits in archive
          </h3>
          <p className="text-xs sm:text-sm max-w-md mt-1.5 text-[var(--c-muted)]">
            When you need to pause a habit without losing its historical check-ins or streaks, click the menu on any habit in Insights and select &ldquo;Archive habit&rdquo;.
          </p>
        </div>
      )}

      {/* List of Archived Habits */}
      {!isLoading && archivedHabits.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {archivedHabits.map((habit) => {
            const logsCount = habit.logs?.length || 0;
            const streakCount = habit.logs?.length || 0;

            return (
              <div
                key={habit.id}
                className="app-tile flex flex-col justify-between p-5 sm:p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: habit.color || "#a8fe43" }}
                      />
                      <h4 className="app-display font-semibold text-base text-[var(--c-text)]">
                        {habit.title}
                      </h4>
                    </div>

                    <span
                      className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border border-amber-400/30 bg-amber-400/10 text-amber-400"
                      style={fontMono}
                    >
                      Archived
                    </span>
                  </div>

                  {habit.description && (
                    <p className="mt-2 text-xs leading-relaxed line-clamp-2 text-[var(--c-muted)]">
                      {habit.description}
                    </p>
                  )}

                  {/* Habit Metrics */}
                  <div className="mt-4 flex items-center gap-3 border-t border-[var(--c-border)] pt-3">
                    <span className="flex items-center gap-1 text-xs text-[var(--c-muted)]" style={fontMono}>
                      <Target size={13} className="text-[var(--c-accent-text)]" />
                      {logsCount} check-in{logsCount === 1 ? "" : "s"}
                    </span>
                    {streakCount > 0 && (
                      <span className="flex items-center gap-1 text-xs text-[var(--c-muted)]" style={fontMono}>
                        <Flame size={13} className="text-orange-400" />
                        {streakCount} streak
                      </span>
                    )}
                    {habit.goal === "count" && habit.target && (
                      <span className="app-inset text-[11px] px-2 py-0.5 rounded-md text-[var(--c-muted)]" style={fontMono}>
                        Target: {habit.target} {habit.unit || "units"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-5 flex items-center gap-2 pt-3 border-t border-[var(--c-border)]">
                  <button
                    type="button"
                    onClick={() => handleRestore(habit.id, habit.title)}
                    disabled={unarchiveMutation.isPending}
                    className="app-btn app-btn-ghost flex-1 py-2.5 px-3 text-xs text-[var(--c-accent-text)]"
                  >
                    <RotateCcw size={14} />
                    Restore Habit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(habit.id, habit.title)}
                    disabled={deleteMutation.isPending}
                    className="flex items-center justify-center gap-1.5 rounded-[14px] py-2.5 px-3.5 text-xs font-semibold text-red-400 border border-red-500/20 bg-red-500/10 hover:bg-red-500/20 transition-all cursor-pointer"
                    title="Delete permanently"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

