"use client";

import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import {
  Bell,
  User,
  Sun,
  Moon,
  Zap,
  Shield,
  Sparkles,
  X,
  ChevronRight,
  RotateCcw,
  Calendar,
  Snowflake,
  CheckCircle2,
  Trophy,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import Link from "next/link";
import { useGamificationSummary } from "@repo/query/gamification/useGamificationSummary";
import {
  useUseStreakShield,
  useInventory,
  useRecoverStreak,
} from "@repo/query/gamification/useGamificationMutations";
import {
  useNotifications,
  useMarkNotificationAsRead,
  useMarkNotificationsAsRead,
} from "@repo/query/gamification/useNotifications";
import { useLeaderboard } from "@repo/query/gamification/useLeaderboard";
import { useUserSettings } from "@repo/query/users/useUserMutations";
import { useHabits } from "@repo/query/habits/useHabits";
import { toast } from "react-hot-toast";
import TransactionLedgerModal from "./transaction-ledger-modal";
import { APP_THEME_COLORS } from "./habits/habit-icons";

export default function PlayerStatusBar() {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id;
  const userPlan = (session?.user as any)?.plan || "STARTER";

  const { data: summary, isLoading: summaryLoading } = useGamificationSummary(userId);
  const { data: habits = [] } = useHabits(userId);
  const { data: notifications = [] } = useNotifications(userId);
  const { data: inventory = [] } = useInventory(userId);
  const { data: leaderboardData } = useLeaderboard(userId);
  const { data: userSettings } = useUserSettings(userId);

  const markOneReadMutation = useMarkNotificationAsRead();
  const markReadMutation = useMarkNotificationsAsRead();
  const useShieldMutation = useUseStreakShield();
  const recoverStreakMutation = useRecoverStreak();

  const [shieldModalOpen, setShieldModalOpen] = useState(false);
  const [levelModalOpen, setLevelModalOpen] = useState(false);
  const [ledgerModalOpen, setLedgerModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Sync persisted custom theme across the entire workspace
  useEffect(() => {
    const activeTheme = userSettings?.activeTheme;
    if (activeTheme && APP_THEME_COLORS[activeTheme]) {
      document.documentElement.style.setProperty("--color-primary", APP_THEME_COLORS[activeTheme]!);
    }
  }, [userSettings?.activeTheme]);

  // Power-Up counts
  const getInvCount = (type: string) =>
    inventory.find((i: any) => i.powerUpType === type)?.quantity || 0;
  const shieldCount = summary?.shields ?? getInvCount("STREAK_SHIELD");
  const freezeCount = getInvCount("STREAK_FREEZE");
  const recoveryCount = getInvCount("STREAK_RECOVERY");

  // User rank from leaderboard
  const userRankEntry = leaderboardData?.global?.find((e) => e.isUser || (userId && e.id === userId));

  // Protection Modal Sub-tabs & Historical Date Selection
  const [protectionTab, setProtectionTab] = useState<"SHIELD" | "FREEZE" | "RECOVERY">("SHIELD");
  const [selectedDateOption, setSelectedDateOption] = useState<string>("yesterday");
  const [customDate, setCustomDate] = useState<string>("");

  const getTargetDate = (): Date => {
    const d = new Date();
    if (selectedDateOption === "yesterday") {
      d.setDate(d.getDate() - 1);
    } else if (selectedDateOption === "2days") {
      d.setDate(d.getDate() - 2);
    } else if (selectedDateOption === "3days") {
      d.setDate(d.getDate() - 3);
    } else if (selectedDateOption === "custom" && customDate) {
      return new Date(customDate);
    }
    return d;
  };

  // Theme tracking - default is dark
  const [theme, setTheme] = useState("dark");

  useEffect(() => {
    const storedTheme = localStorage.getItem("theme");
    if (storedTheme === "light") {
      setTheme("light");
      document.documentElement.classList.remove("dark");
    } else {
      setTheme("dark");
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      if (next === "dark") {
        document.documentElement.classList.add("dark");
        localStorage.setItem("theme", "dark");
      } else {
        document.documentElement.classList.remove("dark");
        localStorage.setItem("theme", "light");
      }
      return next;
    });
  };

  // Level & XP calculations (matches server Math.floor(1 + sqrt(xp / 100)))
  const totalXp = summary?.totalXp || 0;
  const level = summary?.level || 1;
  const currentLevelFloorXp = Math.pow(level - 1, 2) * 100;
  const nextLevelXp = Math.pow(level, 2) * 100;
  const xpNeeded = Math.max(1, nextLevelXp - currentLevelFloorXp);
  const xpInCurrentLevel = Math.max(0, totalXp - currentLevelFloorXp);
  const levelProgress = Math.min(100, Math.round((xpInCurrentLevel / xpNeeded) * 100));

  const handleUseShield = (habitId: string) => {
    if (!userId) return;
    const targetDate = getTargetDate();

    useShieldMutation.mutate(
      {
        userId,
        habitId,
        missedDate: targetDate.toISOString(),
        itemType: "STREAK_SHIELD",
      },
      {
        onSuccess: (res: any) => {
          toast.success(res.data?.message || "Streak Shield activated!");
          setShieldModalOpen(false);
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || "Could not apply Streak Shield.");
        },
      }
    );
  };

  const handleUseFreeze = () => {
    if (!userId) return;
    if (freezeCount <= 0) {
      toast.error("You do not have any Streak Freezes in your inventory.");
      return;
    }
    const today = new Date();
    useShieldMutation.mutate(
      {
        userId,
        missedDate: today.toISOString(),
        itemType: "STREAK_FREEZE",
      },
      {
        onSuccess: () => {
          toast.success("Streak Freeze activated! All routines paused for 24h ❄️");
          setShieldModalOpen(false);
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || "Could not activate Streak Freeze.");
        },
      }
    );
  };

  const handleRecoverStreak = (habitId: string) => {
    if (!userId) return;
    if (recoveryCount <= 0 && shieldCount <= 0) {
      toast.error("You need a Streak Recovery Kit or Streak Shield to restore broken streaks.");
      return;
    }
    const targetDate = getTargetDate();

    recoverStreakMutation.mutate(
      {
        userId,
        habitId,
        missedDate: targetDate.toISOString(),
      },
      {
        onSuccess: (res: any) => {
          toast.success(res.data?.message || "Broken streak successfully restored! 🔄");
          setShieldModalOpen(false);
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || "Could not restore streak.");
        },
      }
    );
  };

  const unreadCount = summary?.unreadNotifications ?? notifications.filter((n) => !n.readAt).length;

  return (
    <>
      <div className="sticky top-0 z-30 flex h-16 w-full items-center justify-end gap-2 sm:gap-3 border-b border-[var(--c-border)] bg-white/95 dark:bg-[#0c0d11]/85 px-4 sm:px-6 backdrop-blur-md transition-colors duration-300">
        {/* ACTIVE XP BOOST INDICATOR */}
        {summary?.isBoostActive && (
          <div
            title={`XP Boost Active! All habits award ${summary.boostMultiplier || 2}× XP`}
            aria-label={`XP Boost active: ${summary.boostMultiplier || 2}x`}
            className="hidden sm:flex h-9 items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/15 px-3 text-xs font-bold text-amber-400 animate-pulse shadow-[0_0_12px_rgba(251,191,36,0.25)]"
          >
            <Zap size={14} className="fill-amber-400 text-amber-400" />
            <span className="font-mono">{summary.boostMultiplier || 2}× XP</span>
          </div>
        )}

        {/* SPARKS BUTTON */}
        {summaryLoading && userId ? (
          <div className="h-9 w-28 animate-pulse rounded-full bg-white/10" aria-label="Loading Sparks balance" />
        ) : (
          <button
            type="button"
            onClick={() => setLedgerModalOpen(true)}
            aria-label={`Sparks balance: ${summary?.sparksBalance ?? 0}. Click to open ledger.`}
            title="Click to view Sparks & XP transaction ledger"
            className="app-gradient-btn group relative flex h-9 items-center justify-center gap-1.5 sm:gap-2 rounded-full border border-[#3ae484]/60 px-3 sm:px-4 text-sm font-bold text-[#07140c] shadow-xs transition-all duration-300 hover:scale-105"
          >
            <Zap className="relative z-10 h-4 w-4 fill-[#07140c] text-[#07140c]" />
            <span className="relative z-10 font-mono tracking-wide text-[#07140c]">
              {summary?.sparksBalance ?? 0} <span className="hidden sm:inline">Sparks</span>
            </span>
          </button>
        )}

        {/* STREAK SHIELDS BUTTON */}
        {summaryLoading && userId ? (
          <div className="h-9 w-16 animate-pulse rounded-full bg-white/10" aria-label="Loading Shield count" />
        ) : (
          <button
            type="button"
            onClick={() => setShieldModalOpen(true)}
            aria-label={`Streak Shields: ${shieldCount}`}
            title="Streak Defense & Shield Inventory"
            className="group relative flex h-9 items-center justify-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/10 px-3 sm:px-3.5 text-sm font-bold text-blue-500 dark:text-blue-400 shadow-xs transition-all duration-300 hover:scale-105 hover:bg-blue-500/20"
          >
            <Shield className="h-4 w-4 fill-blue-500/20 text-blue-500 dark:text-blue-400" />
            <span className="font-mono tracking-wide">{shieldCount}</span>
          </button>
        )}

        {/* LEVEL BUTTON */}
        {summaryLoading && userId ? (
          <div className="h-9 w-20 animate-pulse rounded-full bg-white/10" aria-label="Loading Level" />
        ) : (
          <button
            type="button"
            onClick={() => setLevelModalOpen(true)}
            aria-label={`Player Level ${level}`}
            title="Player Level & Progression"
            className="flex h-9 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 sm:px-3.5 text-sm font-bold text-slate-800 shadow-xs transition-all duration-300 hover:scale-105 hover:bg-slate-100 dark:border-[var(--c-border)] dark:bg-[var(--c-surface-soft)] dark:text-[var(--c-text)] dark:hover:bg-[var(--c-surface)]"
          >
            <span className="text-xs font-black uppercase tracking-wider text-slate-400 dark:text-[var(--c-muted)]">LVL</span>
            <span className="font-mono">{level}</span>
          </button>
        )}

        {/* LEADERBOARD RANK PILL (shown only when real rank exists) */}
        {userRankEntry && (
          <Link
            href="/leaderboard"
            aria-label={`Global leaderboard rank #${userRankEntry.rank}`}
            title={`Global Rank #${userRankEntry.rank} (${userRankEntry.totalXp.toLocaleString()} XP)`}
            className="hidden sm:flex h-9 items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 text-xs font-bold text-amber-400 transition-all hover:scale-105 hover:bg-amber-500/20"
          >
            <Trophy className="h-3.5 w-3.5" />
            <span className="font-mono">#{userRankEntry.rank}</span>
            {userRankEntry.trend === "up" && <ChevronUp className="h-3 w-3 text-emerald-400" />}
            {userRankEntry.trend === "down" && <ChevronDown className="h-3 w-3 text-rose-400" />}
          </Link>
        )}

        {/* THEME TOGGLE */}
        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-all hover:bg-slate-100 hover:text-slate-900 dark:text-[var(--c-muted)] dark:hover:bg-white/[0.05] dark:hover:text-[var(--c-text)]"
          aria-label="Toggle dark or light theme"
        >
          {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>

        {/* NOTIFICATIONS */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-all hover:bg-slate-100 hover:text-slate-900 dark:text-[var(--c-muted)] dark:hover:bg-white/[0.05] dark:hover:text-[var(--c-text)]"
            aria-label={`Notifications (${unreadCount} unread)`}
            aria-expanded={notifOpen}
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-[#0c0d11]">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div
              className="absolute right-0 top-11 z-50 w-80 sm:w-96 rounded-2xl border border-[var(--c-border)] bg-[var(--c-surface)] p-4 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-200"
              style={{ backgroundColor: "var(--c-surface)" }}
            >
              <div className="flex items-center justify-between pb-3 border-b border-[var(--c-border)]/50">
                <span className="font-bold text-sm text-[var(--c-text)]">
                  Notifications {unreadCount > 0 ? `(${unreadCount} unread)` : ""}
                </span>
                {unreadCount > 0 && userId && (
                  <button
                    type="button"
                    onClick={() => markReadMutation.mutate(userId)}
                    className="text-xs app-gradient-text hover:underline font-medium"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="mt-3 max-h-72 overflow-y-auto space-y-2.5 custom-scrollbar">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[var(--c-muted)]">
                    No new notifications. Keep compounding your daily habits!
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      type="button"
                      key={n.id}
                      onClick={() => {
                        if (!n.readAt && userId) {
                          markOneReadMutation.mutate({ userId, notificationId: n.id });
                        }
                      }}
                      className={`w-full text-left p-3 rounded-xl border text-xs transition-colors ${
                        n.readAt
                          ? "border-[var(--c-border)]/40 bg-[var(--c-surface-soft)]/40 text-[var(--c-muted)]"
                          : "border-[#3ae484]/40 bg-[#3ae484]/10 text-[var(--c-text)] hover:border-[#3ae484]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm flex items-center gap-1.5">
                          {!n.readAt && <span className="h-2 w-2 rounded-full bg-[image:var(--c-flame)] shrink-0" />}
                          {n.title}
                        </span>
                        <span className="text-[10px] text-[var(--c-muted)] shrink-0">
                          {new Date(n.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })}
                        </span>
                      </div>
                      <p className="mt-1 text-[var(--c-muted)] leading-relaxed">{n.body}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* AVATAR */}
        <Link
          href="/profile"
          aria-label="Open profile"
          className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-[#07140c] transition-all hover:border-[#3ae484] dark:border-[var(--c-border)] dark:bg-[var(--c-surface-soft)] dark:text-[#3ae484] dark:hover:border-[#3ae484]"
        >
          <User className="h-5 w-5" />
          {userPlan === "ELITE" && (
            <span className="absolute -top-1.5 -right-1 text-[11px]" title="Elite Member">👑</span>
          )}
        </Link>
      </div>

      {/* ================= STREAK SHIELD & PROTECTION MODAL ================= */}
      {shieldModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={() => setShieldModalOpen(false)}
          style={{ backgroundColor: "rgba(0,0,0,0.75)", backdropFilter: "blur(12px)" }}
        >
          <div
            className="relative w-full max-w-[480px] overflow-hidden rounded-[28px] text-white"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "linear-gradient(165deg, #0F1D17 0%, #0A1410 40%, #0D1A14 100%)",
              border: "1px solid rgba(59,130,246,0.2)",
              boxShadow: "0 0 80px rgba(59,130,246,0.1), 0 25px 60px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.05)",
            }}
          >
            <div
              style={{
                position: "absolute", top: 0, left: 0, right: 0, height: "130px",
                background: "radial-gradient(ellipse 70% 80% at 30% 0%, rgba(59,130,246,0.15) 0%, transparent 70%)",
                pointerEvents: "none",
              }}
            />

            <button
              type="button"
              onClick={() => setShieldModalOpen(false)}
              aria-label="Close Streak Defense modal"
              className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full transition-all duration-200"
              style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.08)" }}
            >
              <X className="h-4 w-4 text-white/50" />
            </button>

            <div className="relative px-7 pt-7 pb-2">
              <div className="flex items-start gap-4">
                <div className="relative flex-shrink-0">
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-2xl"
                    style={{
                      background: "linear-gradient(135deg, rgba(59,130,246,0.25) 0%, rgba(59,130,246,0.08) 100%)",
                      border: "1px solid rgba(59,130,246,0.3)",
                      boxShadow: "0 0 20px rgba(59,130,246,0.2), inset 0 1px 0 rgba(255,255,255,0.08)",
                    }}
                  >
                    <Shield className="h-7 w-7 text-blue-400" />
                  </div>
                </div>

                <div className="min-w-0 flex-1 pt-0.5">
                  <h3 className="text-[18px] font-bold tracking-tight text-white">Streak Defense Center</h3>
                  <p className="text-[12px] text-white/50">
                    Defend, freeze, or restore habits to protect your compounding streaks.
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-[11px] text-emerald-300">
                <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-400" />
                <span>
                  <strong>Auto-Streak Defense Active:</strong> Nightly cron automatically deploys available shields if an active streak (&ge;2 days) misses a scheduled day.
                </span>
              </div>

              <div className="mt-4 flex rounded-xl border border-white/10 bg-white/5 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setProtectionTab("SHIELD")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 transition-all ${
                    protectionTab === "SHIELD"
                      ? "bg-blue-500/30 text-blue-300 shadow-xs border border-blue-500/40"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  <Shield className="h-3.5 w-3.5" />
                  <span>Shield ({shieldCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setProtectionTab("FREEZE")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 transition-all ${
                    protectionTab === "FREEZE"
                      ? "bg-emerald-500/30 text-emerald-300 shadow-xs border border-emerald-500/40"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  <Snowflake className="h-3.5 w-3.5" />
                  <span>Freeze ({freezeCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setProtectionTab("RECOVERY")}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 transition-all ${
                    protectionTab === "RECOVERY"
                      ? "bg-purple-500/30 text-purple-300 shadow-xs border border-purple-500/40"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Recover ({recoveryCount})</span>
                </button>
              </div>
            </div>

            {protectionTab !== "FREEZE" && (
              <div className="px-7 pt-2 pb-1">
                <div className="mb-2 flex items-center justify-between text-[11px] text-white/50">
                  <span className="flex items-center gap-1 font-semibold uppercase tracking-wider">
                    <Calendar className="h-3 w-3" /> Select Target Date
                  </span>
                  <span className="font-mono text-white/70">
                    {getTargetDate().toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { id: "yesterday", label: "Yesterday" },
                    { id: "2days", label: "2 Days Ago" },
                    { id: "3days", label: "3 Days Ago" },
                    { id: "custom", label: "Custom..." },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedDateOption(opt.id)}
                      className={`rounded-lg py-1.5 text-[11px] font-medium border transition-all ${
                        selectedDateOption === opt.id
                          ? "border-blue-400 bg-blue-500/20 text-blue-200"
                          : "border-white/10 bg-white/5 text-white/60 hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {selectedDateOption === "custom" && (
                  <div className="mt-2">
                    <input
                      type="date"
                      value={customDate}
                      onChange={(e) => setCustomDate(e.target.value)}
                      max={new Date().toISOString().split("T")[0]}
                      className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-1.5 text-xs text-white outline-hidden focus:border-blue-400"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="px-7 pt-3 pb-2">
              {protectionTab === "FREEZE" ? (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-400/15 text-emerald-300">
                    <Snowflake className="h-6 w-6" />
                  </div>
                  <h4 className="text-base font-bold text-white">24-Hour Streak Freeze</h4>
                  <p className="mt-1 text-xs text-emerald-200/80 leading-relaxed">
                    Going on vacation or recovering from illness? A Streak Freeze halts all routines for 24 hours without breaking streaks.
                  </p>
                  <div className="mt-4 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleUseFreeze}
                      disabled={freezeCount <= 0 || useShieldMutation.isPending}
                      className={`flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition-all ${
                        freezeCount > 0
                          ? "border border-emerald-400/50 bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-md"
                          : "cursor-not-allowed border border-white/10 bg-white/5 text-white/40"
                      }`}
                    >
                      <Snowflake className="h-4 w-4" />
                      {useShieldMutation.isPending ? "Freezing..." : `Freeze All Routines (${freezeCount} Available)`}
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <div className="mb-2 text-[10px] uppercase font-bold tracking-wider text-white/40">
                    {protectionTab === "SHIELD" ? "Select habit to protect (up to 7 days back):" : "Select habit streak to recover (up to 14 days back):"}
                  </div>

                  {habits.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl py-8 border border-dashed border-white/10 bg-white/5">
                      <Shield className="h-8 w-8 mb-2 text-white/20" />
                      <p className="text-xs text-white/40">No active habits found</p>
                    </div>
                  ) : (
                    <div className="max-h-48 space-y-2 overflow-y-auto pr-0.5">
                      {habits.map((h: any) => (
                        <div
                          key={h.id}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 hover:border-white/20 transition-all"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white/10 text-xs font-bold text-white/70">
                              {(h.title || h.name || "?").charAt(0).toUpperCase()}
                            </div>
                            <span className="truncate text-xs font-medium text-white/90">
                              {h.title || h.name}
                            </span>
                          </div>

                          {protectionTab === "SHIELD" ? (
                            <button
                              type="button"
                              onClick={() => handleUseShield(h.id)}
                              disabled={shieldCount <= 0 || useShieldMutation.isPending}
                              className={`flex-shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                                shieldCount > 0
                                  ? "border border-blue-500/40 bg-blue-500/20 text-blue-300 hover:bg-blue-500/30"
                                  : "cursor-not-allowed border border-white/10 bg-white/5 text-white/30"
                              }`}
                            >
                              {useShieldMutation.isPending ? "..." : "Protect"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRecoverStreak(h.id)}
                              disabled={(recoveryCount <= 0 && shieldCount <= 0) || recoverStreakMutation.isPending}
                              className={`flex-shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                                recoveryCount > 0 || shieldCount > 0
                                  ? "border border-purple-500/40 bg-purple-500/20 text-purple-300 hover:bg-purple-500/30"
                                  : "cursor-not-allowed border border-white/10 bg-white/5 text-white/30"
                              }`}
                            >
                              {recoverStreakMutation.isPending ? "..." : "Recover"}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div
              className="mt-3 flex items-center justify-between px-7 py-4"
              style={{ borderTop: "1px solid rgba(255,255,255,0.08)", background: "rgba(0,0,0,0.2)" }}
            >
              <Link
                href="/habits"
                onClick={() => setShieldModalOpen(false)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>Shop Power-Ups</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setShieldModalOpen(false)}
                className="rounded-lg bg-white/10 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= LEVEL & XP POPUP MODAL ================= */}
      {levelModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={() => setLevelModalOpen(false)}
          style={{ backgroundColor: "rgba(0,0,0,0.78)", backdropFilter: "blur(12px)" }}
        >
          <div
            className="app-spotlight relative w-full max-w-[420px] overflow-hidden rounded-[28px] text-[var(--c-text)]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLevelModalOpen(false)}
              className="absolute right-4 top-4 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-[var(--c-border-strong)] bg-[var(--c-inset)] text-[var(--c-muted)] transition-all hover:text-[var(--c-text)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative flex flex-col items-center px-7 pt-8 pb-0">
              <div className="relative mb-4">
                <svg width="96" height="96" viewBox="0 0 96 96" className="rotate-[-90deg]">
                  <circle cx="48" cy="48" r="42" fill="none" stroke="var(--c-border)" strokeWidth="5" />
                  <circle
                    cx="48"
                    cy="48"
                    r="42"
                    fill="none"
                    stroke="url(#levelGradient)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 42}`}
                    strokeDashoffset={`${2 * Math.PI * 42 * (1 - levelProgress / 100)}`}
                    style={{ transition: "stroke-dashoffset 1s ease-out" }}
                  />
                  <defs>
                    <linearGradient id="levelGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#14b87e" />
                      <stop offset="50%" stopColor="#3ae484" />
                      <stop offset="100%" stopColor="#a8fe43" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="app-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--c-faint)]">
                    LVL
                  </span>
                  <span className="app-streak-num app-display text-[28px] font-bold leading-none">{level}</span>
                </div>
              </div>

              <h3 className="app-display text-[19px] font-semibold tracking-tight text-[var(--c-text)]">
                Player Progression
              </h3>
              <p className="mt-1 text-[13px] font-medium text-[var(--c-muted)]">
                {totalXp.toLocaleString()} Lifetime XP earned
              </p>
            </div>

            <div className="mx-7 mt-6">
              <div className="app-inset p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[12px] font-medium text-[var(--c-muted)]">Progress to Level {level + 1}</span>
                  <span className="app-mono text-[13px] font-bold app-gradient-text">{levelProgress}%</span>
                </div>

                <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[var(--c-heat-0)]">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full"
                    style={{
                      width: `${levelProgress}%`,
                      background: "var(--c-flame-h)",
                      transition: "width 1s ease-out",
                    }}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-[11px] font-medium text-[var(--c-faint)] app-mono">
                  <span>{xpInCurrentLevel.toLocaleString()} XP</span>
                  <span>{xpNeeded.toLocaleString()} XP needed</span>
                </div>
              </div>
            </div>

            <div className="mx-7 mt-4 grid grid-cols-2 gap-3">
              <div className="app-inset flex items-center gap-3 p-3.5">
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-400/10">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                </div>
                <div>
                  <span className="block text-[14px] font-bold text-[var(--c-text)]">+10 XP</span>
                  <span className="block text-[11px] text-[var(--c-faint)]">per habit</span>
                </div>
              </div>

              <div className="app-inset flex items-center gap-3 p-3.5">
                <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-[#3ae484]/25 bg-[#3ae484]/10">
                  <Zap className="h-4 w-4 text-[#3ae484]" />
                </div>
                <div>
                  <span className="block text-[14px] font-bold text-[var(--c-text)]">+5 Sparks</span>
                  <span className="block text-[11px] text-[var(--c-faint)]">per completion</span>
                </div>
              </div>
            </div>

            <div className="mx-7 mt-5 mb-2">
              <div className="flex items-center gap-2 mb-3">
                <div className="h-px flex-1 bg-[var(--c-border)]" />
                <span className="app-mono text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--c-faint)]">
                  Level Roadmap
                </span>
                <div className="h-px flex-1 bg-[var(--c-border)]" />
              </div>

              <div className="flex items-center justify-between px-1">
                {[1, 5, 10, 25, 50].map((milestone) => (
                  <div key={milestone} className="flex flex-col items-center gap-1.5">
                    <div
                      className={`app-mono flex h-8 w-8 items-center justify-center rounded-lg border text-[11px] font-bold ${
                        level >= milestone
                          ? "border-[#3ae484]/40 bg-[#3ae484]/15"
                          : "border-[var(--c-border)] bg-[var(--c-inset)] text-[var(--c-faint)]"
                      }`}
                    >
                      <span className={level >= milestone ? "app-gradient-text" : ""}>{milestone}</span>
                    </div>
                    <span
                      className={`text-[10px] font-medium ${
                        level >= milestone ? "app-gradient-text font-semibold" : "text-[var(--c-faint)]"
                      }`}
                    >
                      {milestone === 1
                        ? "Start"
                        : milestone === 5
                          ? "Rising"
                          : milestone === 10
                            ? "Solid"
                            : milestone === 25
                              ? "Elite"
                              : "Legend"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 flex justify-end border-t border-[var(--c-border)] bg-[var(--c-inset)] px-7 py-4">
              <button
                type="button"
                onClick={() => setLevelModalOpen(false)}
                className="app-btn app-btn-primary px-6 py-2.5 text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      <TransactionLedgerModal isOpen={ledgerModalOpen} onClose={() => setLedgerModalOpen(false)} />
    </>
  );
}
