"use client";

import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSparksState } from "../../store/gamification";
import { Plus } from "lucide-react";
import { useSession } from "next-auth/react";
import { useHabits } from "@repo/query/habits/useHabits";
import {
  useCreateHabit,
  useDeleteHabit,
  useToggleHabit,
  useUpdateHabit,
  useArchiveHabit,
} from "@repo/query/habits/useMutations";
import { useInventory, useShieldUsages } from "@repo/query/gamification/useGamificationMutations";
import { useUserSettings, useUpdateSettings } from "@repo/query/users/useUserMutations";
import { gamificationQueryKeys } from "@repo/query/gamification/queryKeys";
import { toast } from "react-hot-toast";

import { AddHabitModal } from "../../components/habits/add-habit-modal";
import { ArchivedView } from "../../components/habits/archived-view";
import { weekDays } from "../../components/habits/constants";
import type { HabitTabId } from "../../components/habits/constants";
import { APP_THEME_COLORS } from "../../components/habits/habit-icons";
import { HabitTabs } from "../../components/habits/habit-tabs";
import { InsightsView } from "../../components/habits/insights-view";
import { SettingsView } from "../../components/habits/settings-view";
import { StoreView } from "../../components/habits/store-view";
import { TodayView } from "../../components/habits/today-view";
import type { Habit, HabitRow } from "../../components/habits/types";
import { baseMonday, getGreeting, getWeek, habitStreak } from "../../components/habits/utils";

type FetchedHabit = {
  id: string;
  title?: string | null;
  name?: string | null;
  description?: string | null;
  time?: string | null;
  logs?: Habit["logs"] | null;
  color?: string | null;
  icon?: string | null;
  category?: string | null;
  mode?: string | null;
  days?: number[] | null;
  perWeek?: number | null;
  goal?: string | null;
  target?: number | null;
  unit?: string | null;
  why?: string | null;
  mini?: string | null;
};

export default function MomentumApp() {
  const [activeTab, setActiveTab] = useState<HabitTabId>("Insights");
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id;
  const userPlan = (session?.user as any)?.plan || "STARTER";
  const dayCutoffHour = (session?.user as any)?.dayCutoffHour ?? 0;

  const { data: fetchedHabits = [] } = useHabits(userId);
  const { data: shieldUsages = [] } = useShieldUsages(userId);
  const { data: inventory = [] } = useInventory(userId);
  const { data: userSettings } = useUserSettings(userId);
  const updateSettingsMutation = useUpdateSettings();

  const createHabitMutation = useCreateHabit();
  const deleteHabitMutation = useDeleteHabit();
  const toggleHabitMutation = useToggleHabit();
  const archiveHabitMutation = useArchiveHabit();

  const habits: Habit[] = useMemo(() => {
    return (fetchedHabits as FetchedHabit[]).map((h) => ({
      id: h.id,
      name: h.title || h.name || "",
      category: h.category || h.description || h.time || undefined,
      icon: h.icon || undefined,
      best: 0,
      logs: h.logs || [],
      color: h.color || undefined,
      mode: h.mode || undefined,
      days: h.days || undefined,
      perWeek: h.perWeek || undefined,
      goal: h.goal || undefined,
      target: h.target || undefined,
      unit: h.unit || undefined,
      why: h.why || undefined,
      mini: h.mini || undefined,
    }));
  }, [fetchedHabits]);

  const [sparks, setSparks] = useSparksState();
  const [localActiveTheme, setLocalActiveTheme] = useState<string | null>(null);
  const [localOwnedThemes, setLocalOwnedThemes] = useState<string[]>(["green"]);

  const dbOwnedThemes = useMemo(() => {
    const owned = new Set<string>(["green", ...localOwnedThemes]);
    for (const item of inventory) {
      if (item.powerUpType?.startsWith("THEME_") && item.quantity > 0) {
        owned.add(item.powerUpType.replace("THEME_", "").toLowerCase());
      }
    }
    return Array.from(owned);
  }, [inventory, localOwnedThemes]);

  const activeTheme = localActiveTheme || userSettings?.activeTheme || "green";
  const primaryColor = APP_THEME_COLORS[activeTheme] || "22, 163, 74";

  const [addOpen, setAddOpen] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  const todayIndex = (new Date().getDay() + 6) % 7;
  const [dailyNote, setDailyNote] = useState("");

  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const updateHabitMutation = useUpdateHabit();

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("new") === "true") {
        setEditingHabitId(null);
        setAddOpen(true);
      }
    }
  }, []);

  const toggleDay = (habitId: string, dayIndex: number, weekOff: number = weekOffset) => {
    const habit = habits.find((h) => h.id === habitId);
    const start = baseMonday(weekOff);
    const targetDate = new Date(start);
    targetDate.setDate(start.getDate() + dayIndex);
    targetDate.setHours(12, 0, 0, 0);

    const isAlreadyCompleted = habit && habit.logs?.some((log) => {
      const logDate = new Date(log.completedAt);
      return (
        logDate.getFullYear() === targetDate.getFullYear() &&
        logDate.getMonth() === targetDate.getMonth() &&
        logDate.getDate() === targetDate.getDate()
      );
    });

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const targetDayStart = new Date(targetDate);
    targetDayStart.setHours(0, 0, 0, 0);

    const isPastDay = targetDayStart.getTime() < todayStart.getTime();

    if (!isAlreadyCompleted && isPastDay) {
      toast.error(`"${habit?.name || "This habit"}" cannot be marked complete after its scheduled day has passed.`);
      return;
    }

    if (!isAlreadyCompleted && habit && habit.mode === "days" && habit.days && habit.days.length > 0) {
      if (!habit.days.includes(dayIndex)) {
        toast.error(`"${habit.name}" is not scheduled for ${weekDays[dayIndex]}.`);
        return;
      }
    }

    toggleHabitMutation.mutate(
      { id: habitId, completedAt: targetDate.toISOString() },
      {
        onSuccess: (data: unknown) => {
          const status =
            typeof data === "object" && data !== null && "status" in data
              ? data.status
              : undefined;

          if (status === "completed") setSparks((s) => s + 5);
          else setSparks((s) => Math.max(0, s - 5));

          if (userId) {
            queryClient.invalidateQueries({
              queryKey: gamificationQueryKeys.summary(userId),
            });
          }
        },
        onError: (error: any) => {
          toast.error(error.response?.data?.message || error.message || "Failed to sync habit status.");
        },
      }
    );
  };

  const deleteHabit = (habitId: string) => {
    deleteHabitMutation.mutate(habitId, {
      onSuccess: () => toast.success("Habit deleted successfully!"),
      onError: (error: any) => toast.error(error.response?.data?.message || error.message || "Failed to delete habit."),
    });
    setMenuOpenId(null);
  };

  const handleArchiveHabit = (habitId: string) => {
    archiveHabitMutation.mutate(habitId, {
      onSuccess: () => toast.success("Habit archived! View or restore it anytime in the Archived tab."),
      onError: (error: any) => toast.error(error.response?.data?.message || error.message || "Failed to archive habit."),
    });
    setMenuOpenId(null);
  };

  const saveHabit = (draft: any) => {
    if (editingHabitId) {
      updateHabitMutation.mutate(
        {
          id: editingHabitId,
          data: {
            title: draft.name,
            description: draft.why || undefined,
            color: draft.color,
            icon: draft.icon,
            category: draft.category,
            mode: draft.mode,
            days: draft.days,
            perWeek: draft.perWeek,
            goal: draft.goal,
            target: draft.target,
            unit: draft.unit,
            why: draft.why,
            mini: draft.mini,
          },
        },
        {
          onSuccess: () => {
            setAddOpen(false);
            setEditingHabitId(null);
            toast.success("Habit updated successfully!");
          },
          onError: (error: any) => {
            toast.error(error.response?.data?.message || error.message || "Failed to update habit.");
          },
        }
      );
    } else {
      createHabitMutation.mutate(
        {
          title: draft.name,
          description: draft.why || undefined,
          color: draft.color,
          icon: draft.icon,
          category: draft.category,
          mode: draft.mode,
          days: draft.days,
          perWeek: draft.perWeek,
          goal: draft.goal,
          target: draft.target,
          unit: draft.unit,
          why: draft.why,
          mini: draft.mini,
          userId,
        },
        {
          onSuccess: () => {
            setAddOpen(false);
            toast.success("Habit created successfully!");
          },
          onError: (error: any) => {
            toast.error(error.response?.data?.message || error.message || "Failed to create habit.");
          },
        }
      );
    }
  };

  const openEditModal = (habitId: string) => {
    setEditingHabitId(habitId);
    setAddOpen(true);
    setMenuOpenId(null);
  };

  const habitRows = useMemo<HabitRow[]>(
    () =>
      habits.map((habit) => {
        const week = getWeek(habit, weekOffset, dayCutoffHour);
        const streak = habitStreak(habit.logs, shieldUsages, habit.id, dayCutoffHour, habit);
        return { ...habit, week, streak, best: Math.max(habit.best, streak) };
      }),
    [habits, weekOffset, shieldUsages, dayCutoffHour]
  );

  const greeting = getGreeting();
  const GreetingIcon = greeting.icon;

  const habitViews = {
    Today: (
      <TodayView
        habits={habits}
        todayIndex={todayIndex}
        toggleDay={(id) => toggleDay(id, todayIndex, 0)}
        greeting={greeting.text}
        GreetingIcon={GreetingIcon}
        dailyNote={dailyNote}
        setDailyNote={setDailyNote}
        onAddHabit={() => setAddOpen(true)}
      />
    ),
    Insights: (
      <InsightsView
        habits={habits}
        habitRows={habitRows}
        weekOffset={weekOffset}
        setWeekOffset={setWeekOffset}
        toggleDay={toggleDay}
        deleteHabit={deleteHabit}
        editHabit={openEditModal}
        archiveHabit={handleArchiveHabit}
        menuOpenId={menuOpenId}
        setMenuOpenId={setMenuOpenId}
      />
    ),
    Store: (
      <StoreView
        sparks={sparks}
        setSparks={setSparks}
        ownedThemes={dbOwnedThemes}
        setOwnedThemes={setLocalOwnedThemes}
        activeTheme={activeTheme}
        setActiveTheme={(id) => {
          setLocalActiveTheme(id);
          if (userId) {
            updateSettingsMutation.mutate({ userId, data: { activeTheme: id } });
          }
        }}
      />
    ),
    Archived: <ArchivedView />,
    Settings: <SettingsView habits={habits} deleteHabit={deleteHabit} />,
  } satisfies Record<HabitTabId, ReactNode>;

  return (
    <div
      className="min-h-screen text-[var(--c-text)] transition-colors duration-500"
      style={{
        "--color-primary": primaryColor,
      } as CSSProperties}
    >
      <main className="mx-auto max-w-7xl space-y-8 px-6 pt-10 pb-12 lg:py-10">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="app-mono text-[11px] uppercase tracking-[0.2em] app-gradient-text font-semibold">
              Habit Management
            </p>
            <h1 className="app-display mt-2 text-4xl font-bold tracking-[-0.03em] text-[var(--c-text)] sm:text-5xl">
              Your Chain
            </h1>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => {
                setEditingHabitId(null);
                setAddOpen(true);
              }}
              className="app-btn app-btn-primary group px-5 py-3 text-sm"
            >
              <Plus className="h-4 w-4 transition-transform duration-300 group-hover:rotate-90" />
              <span>New Habit</span>
            </button>
          </div>
        </div>

        <HabitTabs activeTab={activeTab} onTabChange={setActiveTab} views={habitViews} />
      </main>

      {addOpen && (
        <AddHabitModal
          open={addOpen}
          onClose={() => {
            setAddOpen(false);
            setEditingHabitId(null);
          }}
          onCreate={saveHabit}
          isSubmitting={editingHabitId ? updateHabitMutation.isPending : createHabitMutation.isPending}
          userPlan={userPlan}
          habitToEdit={editingHabitId ? habits.find((h) => h.id === editingHabitId) : null}
        />
      )}
    </div>
  );
}
