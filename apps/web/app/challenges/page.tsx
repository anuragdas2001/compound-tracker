'use client';

import { useMemo } from 'react';
import { useSession } from 'next-auth/react';
import { useHabits } from '@repo/query/habits/useHabits';
import { useShieldUsages, useChallenges, useClaimChallenge } from '@repo/query/gamification/useGamificationMutations';
import { habitStreak } from '../../components/habits/utils';
import { toast } from 'react-hot-toast';

import {
  Swords,
  Shield,
  Flame,
  Zap,
  Target,
  CalendarDays,
  Sparkles,
  CheckCircle2,
  Clock,
  Users,
} from 'lucide-react';


const ICON_MAP: Record<string, any> = {
  Flame,
  Shield,
  Target,
  Users,
  Sparkles,
  Zap,
  CheckCircle2,
};

export default function ChallengesPage() {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id;
  const dayCutoffHour = (session?.user as any)?.dayCutoffHour ?? 0;

  const { data: habits = [] } = useHabits(userId);
  const { data: shieldUsages = [] } = useShieldUsages(userId);
  const { data: serverChallenges = [] } = useChallenges(userId);
  const claimChallengeMutation = useClaimChallenge();

  const activeHabits = useMemo(() => habits.filter((h: any) => !h.archived), [habits]);

  const totalLogs = useMemo(() => {
    return habits.reduce((acc: number, h: any) => acc + (h.logs?.length || 0), 0);
  }, [habits]);

  const maxStreak = useMemo(() => {
    let best = 0;
    for (const h of activeHabits) {
      const s = habitStreak(h.logs || [], shieldUsages, h.id, dayCutoffHour, h);
      if (s > best) best = s;
    }
    return best;
  }, [activeHabits, shieldUsages, dayCutoffHour]);

  const challengesList = useMemo(() => {
    if (serverChallenges.length > 0) {
      return serverChallenges.map((ch) => ({
        id: ch.key,
        key: ch.key,
        title: ch.title,
        description: ch.description,
        duration: ch.duration,
        difficulty: ch.difficulty,
        current: ch.progress,
        total: ch.target,
        rewardSparks: ch.sparksReward,
        rewardXp: ch.xpReward,
        rewardPowerUp: ch.rewardPowerUp || null,
        isCollective: Boolean(ch.isCollective),
        userContribution: ch.userContribution,
        participantsCount: ch.participantsCount,
        icon: ICON_MAP[ch.icon] || Flame,
        color: ch.color,
        isCompleted: ch.isCompleted,
        isClaimed: ch.isClaimed,
        claimedAt: ch.claimedAt,
      }));
    }

    return [
      {
        id: 'SPRINT_7',
        key: 'SPRINT_7',
        title: '7-Day Momentum Sprint',
        description: 'Complete a habit for 7 consecutive days without breaking your chain.',
        duration: '7 Days',
        difficulty: 'Medium',
        current: Math.min(7, maxStreak),
        total: 7,
        rewardSparks: 500,
        rewardXp: 200,
        rewardPowerUp: null,
        isCollective: false,
        userContribution: undefined,
        participantsCount: undefined,
        icon: Flame,
        color: '#F59E0B',
        isCompleted: maxStreak >= 7,
        isClaimed: false,
        claimedAt: null,
      },
      {
        id: 'CONSISTENCY_30',
        key: 'CONSISTENCY_30',
        title: '30-Day Consistency Challenge',
        description: 'Build an unbroken streak of at least 30 consecutive compounding days.',
        duration: '30 Days',
        difficulty: 'Hard',
        current: Math.min(30, maxStreak),
        total: 30,
        rewardSparks: 1500,
        rewardXp: 750,
        rewardPowerUp: '+1 Double XP Boost',
        isCollective: false,
        userContribution: undefined,
        participantsCount: undefined,
        icon: Shield,
        color: '#3B82F6',
        isCompleted: maxStreak >= 30,
        isClaimed: false,
        claimedAt: null,
      },
      {
        id: 'CENTURION_100',
        key: 'CENTURION_100',
        title: 'Centurion Milestone',
        description: 'Log 100 total habit completion sessions across your active routines.',
        duration: '100 Sessions',
        difficulty: 'Hard',
        current: Math.min(100, totalLogs),
        total: 100,
        rewardSparks: 1000,
        rewardXp: 500,
        rewardPowerUp: null,
        isCollective: false,
        userContribution: undefined,
        participantsCount: undefined,
        icon: Target,
        color: '#EC4899',
        isCompleted: totalLogs >= 100,
        isClaimed: false,
        claimedAt: null,
      },
      {
        id: 'COMMUNITY_COLLECTIVE',
        key: 'COMMUNITY_COLLECTIVE',
        title: 'Global Community Momentum',
        description: 'Team up with all Compound builders worldwide to reach 100 collective habit completions.',
        duration: 'Community Quest',
        difficulty: 'Legendary',
        current: Math.min(100, totalLogs),
        total: 100,
        rewardSparks: 750,
        rewardXp: 350,
        rewardPowerUp: '+1 XP Boost',
        isCollective: true,
        userContribution: totalLogs,
        participantsCount: 1,
        icon: Users,
        color: '#10B981',
        isCompleted: false,
        isClaimed: false,
        claimedAt: null,
      },
    ];
  }, [serverChallenges, maxStreak, totalLogs]);

  const activeMain = challengesList.find((c) => c.key === 'PERFECT_WEEK_CHALLENGE') || challengesList[0]!;

  const handleClaimReward = (challengeKey: string) => {
    if (!userId) {
      toast.error('Please sign in to claim rewards.');
      return;
    }

    claimChallengeMutation.mutate(
      { userId, challengeKey },
      {
        onSuccess: (res: any) => {
          toast.success(res.data?.message || 'Challenge reward claimed successfully! 🎉');
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || 'Could not claim challenge reward.');
        },
      }
    );
  };

  return (
    <main className="min-h-screen text-[var(--c-text)] pb-24">
      <div className="mx-auto max-w-7xl space-y-8 px-6 pt-10 pb-10 lg:py-10">
        <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="app-mono text-[11px] uppercase tracking-[0.18em] app-gradient-text font-semibold">
              Disciplined Progression
            </p>
            <div className="mt-2 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--c-border)] bg-[var(--c-inset)] text-[var(--c-accent-text)]">
                <Swords size={20} />
              </div>
              <h1 className="app-display text-3xl font-bold tracking-[-0.03em] text-[var(--c-text)] sm:text-5xl">
                Challenges &amp; Quests
              </h1>
            </div>
            <p className="mt-3 text-sm sm:text-base text-[var(--c-muted)] max-w-xl leading-relaxed">
              Push your discipline to the limit. Complete solo, Perfect Week, and global collective quests to claim Sparks, XP, and power-ups.
            </p>
          </div>
        </header>

        {/* Active Challenge Spotlight */}
        <div className="mt-10">
          <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
            <h2 className="app-display text-xl font-bold text-[var(--c-text)]">
              Featured Challenge
            </h2>
            <span className="app-mono flex items-center gap-2 text-sm text-[var(--c-accent-text)] font-medium">
              <Sparkles size={16} />
              <span className="app-gradient-text font-semibold">
                +{activeMain.rewardSparks} Sparks · +{activeMain.rewardXp} XP
                {activeMain.rewardPowerUp ? ` · ${activeMain.rewardPowerUp}` : ''}
              </span>
            </span>
          </div>

          <div className="app-spotlight group relative p-6 sm:p-9">
            <div
              className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-15 blur-3xl transition-opacity group-hover:opacity-25"
              style={{ backgroundColor: activeMain.color }}
            />

            <div className="relative z-10 flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
              <div className="flex items-start sm:items-center gap-5 sm:gap-6">
                <div
                  className="flex h-16 w-16 sm:h-20 sm:w-20 flex-none items-center justify-center rounded-[20px] bg-[var(--c-inset)]"
                  style={{ border: `1px solid ${activeMain.color}40` }}
                >
                  <activeMain.icon size={36} color={activeMain.color} />
                </div>

                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="app-mono text-[11px] uppercase tracking-[0.16em] app-gradient-text font-semibold">
                      Featured Quest
                    </span>
                    {activeMain.isCompleted && (
                      <span className="flex items-center gap-1 text-xs text-[#3ae484] font-semibold bg-[#3ae484]/12 px-2.5 py-0.5 rounded-full">
                        <CheckCircle2 size={12} /> <span className="app-gradient-text">Completed</span>
                      </span>
                    )}
                  </div>
                  <h3 className="app-display text-2xl font-bold text-[var(--c-text)]">
                    {activeMain.title}
                  </h3>
                  <p className="mt-1 text-sm text-[var(--c-muted)] max-w-md leading-relaxed">
                    {activeMain.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5 mt-4 text-xs text-[var(--c-muted)]">
                    <span className="app-mono flex items-center gap-1.5 bg-[var(--c-inset)] border border-[var(--c-border)] px-2.5 py-1 rounded-[10px]">
                      <CalendarDays size={14} className="text-[var(--c-text)]" />
                      Target: {activeMain.total}
                    </span>
                    <span className="app-mono flex items-center gap-1.5 bg-[var(--c-inset)] border border-[var(--c-border)] px-2.5 py-1 rounded-[10px]">
                      <Flame size={14} className="text-[#EF4444]" />
                      Progress: {activeMain.current}
                    </span>
                    {activeMain.rewardPowerUp && (
                      <span className="app-mono flex items-center gap-1.5 bg-blue-500/15 text-blue-300 border border-blue-500/30 px-2.5 py-1 rounded-[10px] font-semibold">
                        <Shield size={13} /> {activeMain.rewardPowerUp}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="w-full md:w-1/3 flex flex-col gap-3">
                <div className="app-mono flex justify-between text-sm font-medium">
                  <span className="text-[var(--c-text)]">
                    {activeMain.current} / {activeMain.total}
                  </span>
                  <span className="text-[var(--c-muted)]">
                    {Math.min(100, Math.round((activeMain.current / activeMain.total) * 100))}%
                  </span>
                </div>
                <div className="h-2.5 w-full bg-[var(--c-heat-0)] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-1000 ease-out"
                    style={{
                      width: `${Math.min(100, Math.round((activeMain.current / activeMain.total) * 100))}%`,
                      background: 'var(--c-flame)',
                    }}
                  />
                </div>

                {activeMain.isCompleted ? (
                  activeMain.isClaimed ? (
                    <div className="flex items-center justify-center gap-2 py-2.5 rounded-[14px] bg-[#3ae484]/12 text-[var(--c-accent-text)] font-bold text-xs border border-[#3ae484]/35">
                      <CheckCircle2 size={16} /> <span className="app-gradient-text">Reward Claimed ✓</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleClaimReward(activeMain.key)}
                      disabled={claimChallengeMutation.isPending}
                      className="app-btn app-btn-primary w-full py-2.5 text-sm"
                    >
                      <Sparkles size={16} /> Claim +{activeMain.rewardSparks} Sparks &amp; +{activeMain.rewardXp} XP
                    </button>
                  )
                ) : (
                  <p className="text-xs text-right text-[var(--c-muted)]">
                    {activeMain.total - activeMain.current} remaining to unlock rewards.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* All Challenges Grid */}
        <div className="mt-14">
          <div className="mb-6">
            <h2 className="app-display text-xl font-bold text-[var(--c-text)]">
              Active &amp; Community Quests
            </h2>
            <p className="text-sm text-[var(--c-muted)] mt-1">
              Live progression tracked automatically from database habit logs across personal and community milestones.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-2">
            {challengesList.map((challenge) => {
              const Icon = challenge.icon;
              const percent = Math.min(100, Math.round((challenge.current / challenge.total) * 100));

              return (
                <div
                  key={challenge.id}
                  className="app-tile group relative flex flex-col justify-between p-6 transition-all duration-300 hover:border-[var(--c-border-strong)]"
                >
                  <div>
                    <div className="flex justify-between items-start mb-4 gap-3">
                      <div
                        className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[var(--c-inset)] transition-colors"
                        style={{ border: `1px solid ${challenge.color}30` }}
                      >
                        <Icon size={24} color={challenge.color} />
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        <span className="app-mono flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-[10px] text-[var(--c-text)] bg-[var(--c-inset)] border border-[var(--c-border)]">
                          <Zap size={14} className="text-[#F59E0B]" />
                          +{challenge.rewardSparks} Sparks · +{challenge.rewardXp} XP
                        </span>
                        {challenge.rewardPowerUp && (
                          <span className="app-mono text-[11px] font-semibold px-2 py-0.5 rounded-[8px] bg-blue-500/15 text-blue-300 border border-blue-500/25">
                            {challenge.rewardPowerUp}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <h3 className="app-display text-lg font-bold text-[var(--c-text)]">{challenge.title}</h3>
                      {challenge.isCompleted ? (
                        challenge.isClaimed ? (
                          <span className="flex items-center gap-1 text-xs text-[var(--c-accent-text)] font-semibold bg-[#3ae484]/12 px-2.5 py-0.5 rounded-full shrink-0">
                            <CheckCircle2 size={12} /> <span className="app-gradient-text">Claimed</span>
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-xs text-[var(--c-accent-text)] font-semibold bg-[#3ae484]/12 px-2.5 py-0.5 rounded-full shrink-0">
                            <CheckCircle2 size={12} /> <span className="app-gradient-text">Ready</span>
                          </span>
                        )
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-[var(--c-faint)] font-medium shrink-0">
                          <Clock size={12} /> In Progress
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-sm leading-relaxed text-[var(--c-muted)]">{challenge.description}</p>

                    {challenge.isCollective && (
                      <div className="app-mono mt-3 flex flex-wrap gap-2 text-xs">
                        <span className="rounded-[10px] border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
                          {challenge.participantsCount || 1} Community Builder{(challenge.participantsCount || 1) === 1 ? '' : 's'}
                        </span>
                        <span className="rounded-[10px] border border-[var(--c-border)] bg-[var(--c-inset)] px-2.5 py-1 text-[var(--c-muted)]">
                          Your contribution: {challenge.userContribution || 0} check-ins
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 pt-4 border-t border-[var(--c-border)] space-y-3">
                    <div className="app-mono flex justify-between text-xs font-semibold">
                      <span className="text-[var(--c-muted)]">
                        {challenge.current} / {challenge.total}
                      </span>
                      <span className="text-[var(--c-text)]">{percent}%</span>
                    </div>
                    <div className="h-2 w-full bg-[var(--c-heat-0)] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{
                          width: `${percent}%`,
                          backgroundColor: challenge.color,
                        }}
                      />
                    </div>

                    {challenge.isCompleted && !challenge.isClaimed && (
                      <button
                        type="button"
                        onClick={() => handleClaimReward(challenge.key)}
                        disabled={claimChallengeMutation.isPending}
                        className="app-btn app-btn-primary w-full mt-2 py-2.5 text-xs"
                      >
                        <Sparkles size={14} /> Claim +{challenge.rewardSparks} Sparks &amp; +{challenge.rewardXp} XP
                        {challenge.rewardPowerUp ? ` (${challenge.rewardPowerUp})` : ''}
                      </button>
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
