'use client';

import { useMemo } from 'react';
import { useSession } from 'next-auth/react';
import { useHabits } from '@repo/query/habits/useHabits';
import { useGamificationSummary } from '@repo/query/gamification/useGamificationSummary';
import { useShieldUsages, useAchievements } from '@repo/query/gamification/useGamificationMutations';
import { habitStreak } from '../../components/habits/utils';
import { toast } from 'react-hot-toast';

import {
  Award,
  Target,
  Zap,
  CheckCircle2,
  Clock,
  Trophy,
  Star,
  Lock,
  Medal,
  Shield,
  Sparkles,
  Crown,
  Share2,
} from 'lucide-react';


const ICON_MAP: Record<string, any> = {
  Trophy,
  Medal,
  Star,
  Zap,
  Crown,
  Shield,
  Sparkles,
  Target,
  Award,
  CheckCircle2,
};

export default function AchievementsPage() {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id;
  const dayCutoffHour = (session?.user as any)?.dayCutoffHour ?? 0;

  const { data: habits = [] } = useHabits(userId);
  const { data: summary } = useGamificationSummary(userId);
  const { data: shieldUsages = [] } = useShieldUsages(userId);
  const { data: serverAchievements = [] } = useAchievements(userId);

  const activeHabits = useMemo(() => habits.filter((h: any) => !h.archived), [habits]);

  const { totalLogs, firstLogDate } = useMemo(() => {
    let count = 0;
    let earliest: Date | null = null;
    for (const h of habits) {
      for (const log of h.logs || []) {
        count++;
        const d = new Date(log.completedAt);
        if (!earliest || d.getTime() < earliest.getTime()) {
          earliest = d;
        }
      }
    }
    return {
      totalLogs: count,
      firstLogDate: earliest
        ? earliest.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : null,
    };
  }, [habits]);

  const maxStreak = useMemo(() => {
    let best = 0;
    for (const h of activeHabits) {
      const s = habitStreak(h.logs || [], shieldUsages, h.id, dayCutoffHour, h);
      if (s > best) best = s;
    }
    return best;
  }, [activeHabits, shieldUsages, dayCutoffHour]);

  const achievements = useMemo(() => {
    if (serverAchievements.length > 0) {
      return serverAchievements.map((item) => ({
        id: item.key,
        title: item.title,
        description: item.description,
        icon: ICON_MAP[item.icon] || Trophy,
        unlockedAt: item.isUnlocked
          ? item.unlockedAt
            ? new Date(item.unlockedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            : 'Unlocked'
          : null,
        category: item.category,
        rarity: item.rarity,
        color: item.color,
        xpReward: item.xpReward,
        sparksReward: item.sparksReward,
        progress: item.progress,
      }));
    }

    const playerLevel = summary?.level ?? 1;
    const hasShield = (summary?.shields ?? 0) > 0 || shieldUsages.length > 0;

    return [
      {
        id: 'FIRST_HABIT',
        title: 'Bronze Pioneer',
        description: 'Complete your first habit in the platform.',
        icon: Trophy,
        unlockedAt: totalLogs >= 1 ? firstLogDate || 'Unlocked' : null,
        category: 'Milestones',
        rarity: 'Common',
        color: '#CD7F32',
        xpReward: 50,
        sparksReward: 25,
        progress: `${Math.min(1, totalLogs)} / 1`,
      },
      {
        id: 'STREAK_7',
        title: 'Silver Streak',
        description: 'Maintain a 7-day streak on any habit.',
        icon: Medal,
        unlockedAt: maxStreak >= 7 ? 'Unlocked' : null,
        category: 'Streaks',
        rarity: 'Uncommon',
        color: '#C0C0C0',
        xpReward: 100,
        sparksReward: 50,
        progress: `${Math.min(7, maxStreak)} / 7 days`,
      },
      {
        id: 'STREAK_30',
        title: 'Gold Standard',
        description: 'Reach a 30-day streak of compounding habits.',
        icon: Trophy,
        unlockedAt: maxStreak >= 30 ? 'Unlocked' : null,
        category: 'Streaks',
        rarity: 'Rare',
        color: '#FFD700',
        xpReward: 250,
        sparksReward: 100,
        progress: `${Math.min(30, maxStreak)} / 30 days`,
      },
      {
        id: 'CENTURION_100',
        title: 'Centurion Master',
        description: 'Log 100 total habit check-in sessions.',
        icon: Target,
        unlockedAt: totalLogs >= 100 ? 'Unlocked' : null,
        category: 'Volume',
        rarity: 'Epic',
        color: '#A855F7',
        xpReward: 500,
        sparksReward: 250,
        progress: `${Math.min(100, totalLogs)} / 100`,
      },
      {
        id: 'LEVEL_5',
        title: 'Ascending Habitier',
        description: 'Advance your player progression to Level 5.',
        icon: Zap,
        unlockedAt: playerLevel >= 5 ? 'Unlocked' : null,
        category: 'Level',
        rarity: 'Uncommon',
        color: '#3B82F6',
        xpReward: 100,
        sparksReward: 50,
        progress: `${Math.min(5, playerLevel)} / 5`,
      },
      {
        id: 'SHIELD_PROTECTOR',
        title: 'Aegis Defender',
        description: 'Protect a habit streak using a Streak Shield or Freeze.',
        icon: Shield,
        unlockedAt: hasShield ? 'Unlocked' : null,
        category: 'Shields',
        rarity: 'Common',
        color: '#38BDF8',
        xpReward: 50,
        sparksReward: 25,
        progress: hasShield ? '1 / 1' : '0 / 1',
      },
    ];
  }, [serverAchievements, totalLogs, firstLogDate, maxStreak, summary, shieldUsages]);

  const unlockedCount = achievements.filter((a) => a.unlockedAt).length;
  const totalCount = achievements.length;
  const progress = Math.round((unlockedCount / Math.max(1, totalCount)) * 100);

  const recentUnlock = achievements.find((a) => a.unlockedAt);

  const handleShareBadge = async (title: string, description: string, badgeId: string) => {
    const emailPrefix = session?.user?.email?.split('@')[0] || userId || 'me';
    const url = `${window.location.origin}/u/${encodeURIComponent(emailPrefix)}?badge=${encodeURIComponent(badgeId)}`;
    const shareText = `🏆 Unlocked "${title}" on Compound! ${description}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: `${title} — Compound Badge`, text: shareText, url });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(`${shareText} — ${url}`);
      toast.success(`"${title}" share link copied to clipboard!`);
    }
  };

  return (
    <main className="min-h-screen text-[var(--c-text)] pb-24">
      <div className="mx-auto max-w-7xl space-y-8 px-6 pt-10 pb-10 lg:py-10">
        <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="app-mono text-[11px] uppercase tracking-[0.18em] app-gradient-text font-semibold">
              Milestones &amp; Trophies
            </p>
            <div className="mt-2 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--c-border)] bg-[var(--c-inset)] text-[var(--c-accent-text)]">
                <Award size={20} />
              </div>
              <h1 className="app-display text-3xl font-bold tracking-[-0.03em] text-[var(--c-text)] sm:text-5xl">
                Achievements &amp; Badges
              </h1>
            </div>
            <p className="mt-3 text-sm sm:text-base text-[var(--c-muted)] max-w-xl leading-relaxed">
              Celebrate your consistency. Permanent database badges with automatic XP &amp; Sparks bonuses earned through your compounding routines.
            </p>
          </div>

          <div className="app-inset px-4 py-3 flex flex-col items-start sm:items-end">
            <span className="app-mono text-xs font-medium text-[var(--c-muted)] mb-2">
              {unlockedCount} / {totalCount} UNLOCKED ({progress}%)
            </span>
            <div className="h-2 w-48 bg-[var(--c-heat-0)] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-1000"
                style={{ width: `${progress}%`, background: 'var(--c-flame)' }}
              />
            </div>
          </div>
        </header>

        {recentUnlock && (
          <div className="app-spotlight group relative p-6 sm:p-9">
            <div
              className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full opacity-20 blur-3xl transition-opacity group-hover:opacity-30"
              style={{ backgroundColor: recentUnlock.color }}
            />

            <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                <div
                  className="flex h-20 w-20 sm:h-24 sm:w-24 flex-none items-center justify-center rounded-[22px] bg-[var(--c-inset)]"
                  style={{ border: `1px solid ${recentUnlock.color}40` }}
                >
                  <recentUnlock.icon size={44} color={recentUnlock.color} className="drop-shadow-md" />
                </div>

                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <span className="app-mono text-[11px] uppercase tracking-[0.16em] app-gradient-text font-semibold">
                      Active Milestone
                    </span>
                    <span className="app-mono text-xs text-[var(--c-muted)] bg-[var(--c-inset)] border border-[var(--c-border)] px-2.5 py-0.5 rounded-full">
                      {recentUnlock.unlockedAt}
                    </span>
                  </div>
                  <h2 className="app-display text-2xl sm:text-3xl font-bold text-[var(--c-text)] mt-2">
                    {recentUnlock.title}
                  </h2>
                  <p className="mt-1.5 text-sm sm:text-base text-[var(--c-muted)]">
                    {recentUnlock.description}
                  </p>
                  <div className="app-mono mt-3 flex items-center gap-3 text-xs">
                    <span className="text-amber-400 font-semibold">+{recentUnlock.xpReward} XP</span>
                    <span className="app-gradient-text font-semibold">+{recentUnlock.sparksReward} Sparks</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleShareBadge(recentUnlock.title, recentUnlock.description, recentUnlock.id)}
                className="app-btn app-btn-ghost text-xs shrink-0 self-start sm:self-center"
              >
                <Share2 size={14} className="text-[var(--c-accent-text)]" />
                <span>Share Badge</span>
              </button>
            </div>
          </div>
        )}

        <div className="mt-10">
          <h3 className="app-display text-xl font-bold text-[var(--c-text)] mb-6">
            Badge Gallery
          </h3>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {achievements.map((item) => {
              const isUnlocked = !!item.unlockedAt;
              const Icon = item.icon;

              return (
                <div
                  key={item.id}
                  className={`group relative flex flex-col justify-between overflow-hidden p-6 transition-all duration-300 ${
                    isUnlocked
                      ? 'app-tile hover:border-[var(--c-border-strong)]'
                      : 'rounded-[28px] border border-[var(--c-border)] bg-[var(--c-inset)] opacity-65'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[var(--c-inset)] transition-transform duration-300 group-hover:scale-105"
                      style={{ border: `1px solid ${isUnlocked ? item.color + '40' : 'var(--c-border)'}` }}
                    >
                      {isUnlocked ? (
                        <Icon size={24} color={item.color} />
                      ) : (
                        <Lock size={20} className="text-[var(--c-muted)]" />
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isUnlocked && (
                        <button
                          type="button"
                          onClick={() => handleShareBadge(item.title, item.description, item.id)}
                          title="Share Achievement"
                          aria-label={`Share ${item.title}`}
                          className="rounded-[9px] border border-[var(--c-border)] bg-[var(--c-inset)] p-1.5 text-[var(--c-muted)] hover:text-[var(--c-accent-text)] hover:border-[var(--c-border-strong)] transition-colors"
                        >
                          <Share2 size={12} />
                        </button>
                      )}
                      <span
                        className="app-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-[8px]"
                        style={{
                          color: isUnlocked ? item.color : 'var(--c-muted)',
                          backgroundColor: isUnlocked ? `${item.color}15` : 'transparent',
                          border: `1px solid ${isUnlocked ? item.color + '30' : 'var(--c-border)'}`,
                        }}
                      >
                        {item.rarity}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6">
                    <h4 className="app-display text-lg font-bold text-[var(--c-text)]">{item.title}</h4>
                    <p className="mt-1.5 text-xs text-[var(--c-muted)] leading-relaxed">{item.description}</p>
                    <div className="app-mono mt-2.5 flex items-center gap-2 text-[11px]">
                      <span className="text-amber-400 font-semibold">+{item.xpReward} XP</span>
                      <span className="app-gradient-text font-semibold">+{item.sparksReward} Sparks</span>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-[var(--c-border)] pt-4 text-xs">
                    <span className="app-mono text-[var(--c-muted)]">{item.progress}</span>
                    {isUnlocked ? (
                      <span className="flex items-center gap-1 font-semibold text-[var(--c-accent-text)]">
                        <CheckCircle2 size={14} />
                        <span className="app-gradient-text">{item.unlockedAt}</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[var(--c-faint)]">
                        <Clock size={14} />
                        Locked
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}
