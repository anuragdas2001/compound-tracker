'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useLeaderboard } from '@repo/query/gamification/useLeaderboard';
import {
  useAddFriend,
  useRemoveFriend,
  useRespondFriendRequest,
  useUserFriends,
} from '@repo/query/users/useUserMutations';
import { toast } from 'react-hot-toast';
import {
  Award,
  BarChart3,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Flame,
  Globe,
  Loader2,
  MapPin,
  Medal,
  Minus,
  Search,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';

const fontDisplay = { fontFamily: 'var(--font-display), ui-sans-serif, system-ui, sans-serif', letterSpacing: '-0.025em' };
const fontMono = { fontFamily: 'var(--font-mono), ui-monospace, monospace' };

interface LeaderboardEntry {
  id: string;
  rank: number;
  rankDelta?: number;
  name: string;
  username: string;
  avatar?: string | null;
  plan?: string;
  sparks: number;
  totalXp: number;
  weeklyXp: number;
  monthlyXp?: number;
  level: number;
  streak: number;
  completionRate?: number;
  consistencyScore?: number;
  challengesCompleted?: number;
  trend: 'up' | 'down' | 'same';
  isUser: boolean;
}

type TabId = 'global' | 'weekly' | 'monthly' | 'friends';
type MetricId = 'xp' | 'consistency' | 'streak' | 'completionRate' | 'challenges';

function formatResetCountdown(iso?: string): string | null {
  if (!iso) return null;
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return null;
  const diffMs = target - Date.now();
  if (diffMs <= 0) return 'Resetting soon';
  const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(totalHours / 24);
  const hours = totalHours % 24;
  if (days > 0) return `Resets in ${days}d ${hours}h`;
  return `Resets in ${Math.max(1, hours)}h`;
}

export default function LeaderboardPage() {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id;

  const [activeTab, setActiveTab] = useState<TabId>('global');
  const [metric, setMetric] = useState<MetricId>('xp');
  const [addFriendOpen, setAddFriendOpen] = useState(false);
  const [friendInput, setFriendInput] = useState('');
  const [relationType, setRelationType] = useState<'FRIEND' | 'FOLLOW'>('FRIEND');

  const { data: leaderboardData, isLoading, refetch } = useLeaderboard(userId, metric);
  const { data: friendsData, refetch: refetchFriends } = useUserFriends(userId);
  const addFriendMutation = useAddFriend();
  const respondRequestMutation = useRespondFriendRequest();
  const removeFriendMutation = useRemoveFriend();

  const leaderboard: LeaderboardEntry[] = (leaderboardData as any)?.[activeTab] || [];
  const resetInfo = (leaderboardData as any)?.resetInfo as
    | { weeklyResetsAt?: string; monthlyResetsAt?: string }
    | undefined;

  const topThree = leaderboard.slice(0, 3);
  const restOfBoard = leaderboard.slice(3);

  const getTrendIcon = (trend: string, rankDelta?: number) => {
    const deltaText = rankDelta && rankDelta !== 0 ? (rankDelta > 0 ? `+${rankDelta}` : `${rankDelta}`) : null;
    switch (trend) {
      case 'up':
        return (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#4ADE80]">
            <ChevronUp size={14} />
            {deltaText}
          </span>
        );
      case 'down':
        return (
          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#EF4444]">
            <ChevronDown size={14} />
            {deltaText}
          </span>
        );
      default:
        return <Minus size={14} className="text-[var(--c-muted)]" />;
    }
  };

  const getMetricDisplay = (user: LeaderboardEntry) => {
    if (metric === 'consistency') {
      return {
        label: 'Consistency',
        value: `${user.consistencyScore ?? 0}%`,
        sub: `Lv ${user.level} • ${user.sparks.toLocaleString()} Sparks`,
      };
    }
    if (metric === 'streak') {
      return {
        label: 'Streak',
        value: `${user.streak}d`,
        sub: `${user.totalXp.toLocaleString()} XP`,
      };
    }
    if (metric === 'completionRate') {
      return {
        label: 'Completion',
        value: `${user.completionRate ?? 0}%`,
        sub: `${user.streak}d streak`,
      };
    }
    if (metric === 'challenges') {
      return {
        label: 'Quests Done',
        value: `${user.challengesCompleted ?? 0}`,
        sub: `${user.totalXp.toLocaleString()} XP`,
      };
    }
    if (activeTab === 'weekly') {
      return {
        label: 'Weekly XP',
        value: `${(user.weeklyXp || 0).toLocaleString()} XP`,
        sub: `${user.sparks.toLocaleString()} Sparks`,
      };
    }
    if (activeTab === 'monthly') {
      return {
        label: 'Monthly XP',
        value: `${(user.monthlyXp || 0).toLocaleString()} XP`,
        sub: `${user.sparks.toLocaleString()} Sparks`,
      };
    }
    return {
      label: 'Total XP',
      value: `${(user.totalXp || 0).toLocaleString()} XP`,
      sub: `${user.sparks.toLocaleString()} Sparks`,
    };
  };

  const renderPlanBadge = (plan?: string) => {
    if (plan === 'ELITE') {
      return (
        <span className="app-mono inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/12 px-2 py-0.5 text-[10px] font-bold text-amber-300">
          👑 ELITE
        </span>
      );
    }
    if (plan === 'PRO') {
      return (
        <span className="app-mono inline-flex items-center rounded-full border border-[#3ae484]/35 bg-[#3ae484]/12 px-2 py-0.5 text-[10px] font-bold">
          <span className="app-gradient-text">PRO</span>
        </span>
      );
    }
    return null;
  };

  const tabs = [
    { id: 'global', label: 'Global (All-Time)', icon: Globe },
    { id: 'weekly', label: 'Weekly Sprint (7D)', icon: MapPin },
    { id: 'monthly', label: 'Monthly (30D)', icon: Trophy },
    { id: 'friends', label: 'Your Circle', icon: Users },
  ] as const;

  const metrics: Array<{ id: MetricId; label: string; icon: typeof Zap }> = [
    { id: 'xp', label: 'XP', icon: Zap },
    { id: 'consistency', label: 'Consistency', icon: TrendingUp },
    { id: 'streak', label: 'Streak', icon: Flame },
    { id: 'completionRate', label: 'Completion %', icon: Target },
    { id: 'challenges', label: 'Challenges', icon: Award },
  ];

  const handleAddFriend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) {
      toast.error('Please sign in first.');
      return;
    }
    if (!friendInput.trim()) {
      toast.error('Please enter an email or username.');
      return;
    }

    addFriendMutation.mutate(
      { userId, friendEmailOrUsername: friendInput.trim(), relationType },
      {
        onSuccess: (res: any) => {
          toast.success(
            res.data?.message ||
              (relationType === 'FOLLOW' ? 'Now following player!' : 'Friend request sent!')
          );
          setFriendInput('');
          setAddFriendOpen(false);
          refetch();
          refetchFriends();
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || 'Could not find or add user.');
        },
      }
    );
  };

  const handleRespondRequest = (friendshipId: string, action: 'ACCEPT' | 'DECLINE') => {
    if (!userId) return;
    respondRequestMutation.mutate(
      { userId, friendshipId, action },
      {
        onSuccess: () => {
          toast.success(action === 'ACCEPT' ? 'Friend request accepted!' : 'Friend request declined');
          refetchFriends();
          refetch();
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || 'Failed to update request.');
        },
      }
    );
  };

  const handleRemoveFriend = (friendId: string, label: string) => {
    if (!userId) return;
    removeFriendMutation.mutate(
      { userId, friendId },
      {
        onSuccess: () => {
          toast.success(`Removed ${label} from your circle`);
          refetchFriends();
          refetch();
        },
        onError: () => {
          toast.error('Failed to remove connection.');
        },
      }
    );
  };

  const activeCountdown =
    activeTab === 'weekly'
      ? formatResetCountdown(resetInfo?.weeklyResetsAt)
      : activeTab === 'monthly'
      ? formatResetCountdown(resetInfo?.monthlyResetsAt)
      : null;

  const incomingRequests = friendsData?.incomingRequests || [];
  const acceptedFriends = friendsData?.accepted || [];
  const followingUsers = friendsData?.following || [];
  const outgoingRequests = friendsData?.outgoingRequests || [];

  return (
    <main className="relative min-h-screen text-[var(--c-text)] pb-24">
      <div className="mx-auto max-w-5xl space-y-6 px-6 pt-16 pb-10 lg:py-10">
        {/* Header & Tabs */}
        <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between text-center sm:text-left">
          <div className="mx-auto sm:mx-0">
            <p className="app-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--c-faint)]">
              COMMUNITY RANKINGS
            </p>
            <h1 className="app-display mt-2 text-4xl font-semibold text-[var(--c-text)] sm:text-5xl">
              Leaderboard
            </h1>
            <p className="mt-2 text-[15px] text-[var(--c-muted)] max-w-xl mx-auto sm:mx-0">
              Ranked competition across cumulative discipline, weekly XP sprints, consistency, and personal circles.
            </p>
          </div>

          <div className="flex items-center justify-center gap-3 flex-wrap">
            <button
              onClick={() => setAddFriendOpen(true)}
              className="app-btn app-btn-ghost px-4 py-2.5 text-xs relative"
            >
              <UserPlus size={15} className="text-[var(--c-accent-text)]" />
              Add Friend
              {incomingRequests.length > 0 && (
                <span className="app-gradient-btn ml-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-[#07140c]">
                  {incomingRequests.length}
                </span>
              )}
            </button>

            <div className="flex bg-[var(--c-surface)] p-1.5 rounded-[16px] border border-[var(--c-border)] w-full sm:w-auto overflow-x-auto no-scrollbar">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center justify-center gap-2 px-3.5 py-2 rounded-[11px] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'app-gradient-btn text-[#07140c]'
                        : 'text-[var(--c-muted)] hover:text-[var(--c-text)] hover:bg-[var(--c-inset)]'
                    }`}
                  >
                    <Icon size={14} />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        {/* Metric Sort Selector + Cycle Countdown */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[20px] border border-[var(--c-border)] bg-[var(--c-surface)] px-4 py-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="app-mono inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[var(--c-faint)] mr-1 shrink-0">
              <BarChart3 size={13} /> Sort by:
            </span>
            {metrics.map((m) => {
              const Icon = m.icon;
              const isSelected = metric === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetric(m.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#3ae484]/12 text-[var(--c-accent-text)] border border-[#3ae484]/35'
                      : 'text-[var(--c-muted)] border border-transparent hover:bg-[var(--c-inset)] hover:text-[var(--c-text)]'
                  }`}
                >
                  <Icon size={12} />
                  <span className={isSelected ? 'app-gradient-text' : ''}>{m.label}</span>
                </button>
              );
            })}
          </div>

          {activeCountdown && (
            <div className="app-mono inline-flex items-center gap-1.5 rounded-full border border-sky-400/25 bg-sky-400/10 px-3 py-1 text-[11px] font-semibold text-sky-300 shrink-0 self-start sm:self-auto">
              <Clock size={12} />
              {activeCountdown}
            </div>
          )}
        </div>

        {/* Circle Management Panel (Incoming Requests + Connections) */}
        {activeTab === 'friends' && userId && (
          <section className="space-y-4">
            {incomingRequests.length > 0 && (
              <div className="rounded-[22px] border border-[#3ae484]/35 bg-[#3ae484]/8 p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <UserCheck size={16} className="text-[var(--c-accent-text)]" />
                    <h2 className="app-display text-lg font-semibold text-[var(--c-text)]">
                      Incoming Friend Requests ({incomingRequests.length})
                    </h2>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {incomingRequests.map((req) => (
                    <div
                      key={req.friendshipId}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--c-border)] bg-[var(--c-surface)] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/u/${(req.username || req.id).replace('@', '')}`}
                            className="text-sm font-semibold text-[var(--c-text)] hover:underline truncate"
                          >
                            {req.name}
                          </Link>
                          {renderPlanBadge(req.plan)}
                        </div>
                        <p className="app-mono text-[11px] text-[var(--c-muted)] truncate">
                          {req.username || `@${req.id.slice(0, 8)}`} • Lv {req.level}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRespondRequest(req.friendshipId, 'ACCEPT')}
                          disabled={respondRequestMutation.isPending}
                          className="app-gradient-btn inline-flex items-center gap-1 rounded-xl border border-[#3ae484]/60 px-3 py-1.5 text-xs font-bold text-[#07140c] transition cursor-pointer"
                        >
                          <Check size={13} /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondRequest(req.friendshipId, 'DECLINE')}
                          disabled={respondRequestMutation.isPending}
                          className="inline-flex items-center rounded-xl border border-[var(--c-border)] px-2.5 py-1.5 text-xs font-semibold text-[var(--c-muted)] hover:text-rose-400 hover:border-rose-400/40 transition cursor-pointer"
                          title="Decline request"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(acceptedFriends.length > 0 || followingUsers.length > 0 || outgoingRequests.length > 0) && (
              <div className="rounded-[22px] border border-[var(--c-border)] bg-[var(--c-surface)] p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="app-display text-lg font-semibold text-[var(--c-text)]">
                    Manage Circle Connections
                  </h2>
                  <span className="app-mono text-[11px] text-[var(--c-faint)]">
                    {acceptedFriends.length} friends • {followingUsers.length} following
                  </span>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {acceptedFriends.map((f) => (
                    <div
                      key={f.friendshipId || f.id}
                      className="inline-flex items-center gap-2 rounded-full border border-[var(--c-border)] bg-[var(--c-inset)] px-3 py-1.5 text-xs"
                    >
                      <Link
                        href={`/u/${(f.username || f.id).replace('@', '')}`}
                        className="font-semibold text-[var(--c-text)] hover:text-[var(--c-accent-text)]"
                      >
                        {f.name}
                      </Link>
                      <span className="app-mono text-[10px] text-[var(--c-faint)]">Friend</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveFriend(f.id, f.name)}
                        disabled={removeFriendMutation.isPending}
                        className="text-[var(--c-muted)] hover:text-rose-400 transition cursor-pointer"
                        title="Remove friend"
                      >
                        <UserMinus size={13} />
                      </button>
                    </div>
                  ))}
                  {followingUsers.map((f) => (
                    <div
                      key={f.friendshipId || f.id}
                      className="inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-sky-400/8 px-3 py-1.5 text-xs"
                    >
                      <Link
                        href={`/u/${(f.username || f.id).replace('@', '')}`}
                        className="font-semibold text-[var(--c-text)] hover:text-[var(--c-accent-text)]"
                      >
                        {f.name}
                      </Link>
                      <span className="app-mono text-[10px] text-sky-300">Following</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveFriend(f.id, f.name)}
                        disabled={removeFriendMutation.isPending}
                        className="text-[var(--c-muted)] hover:text-rose-400 transition cursor-pointer"
                        title="Unfollow"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                  {outgoingRequests.map((f) => (
                    <div
                      key={f.friendshipId || f.id}
                      className="inline-flex items-center gap-2 rounded-full border border-dashed border-[var(--c-border)] px-3 py-1.5 text-xs text-[var(--c-muted)]"
                    >
                      <span>{f.name}</span>
                      <span className="app-mono text-[10px] text-amber-300">Pending</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveFriend(f.id, f.name)}
                        disabled={removeFriendMutation.isPending}
                        className="hover:text-rose-400 transition cursor-pointer"
                        title="Cancel request"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Loading state */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center py-24 gap-4">
            <Loader2 className="h-10 w-10 animate-spin text-[var(--c-primary)]" />
            <p className="text-sm font-medium text-[var(--c-muted)]">Loading live leaderboard rankings...</p>
          </div>
        )}

        {!isLoading && leaderboard.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center rounded-3xl border border-[var(--c-border)] bg-[var(--c-surface)] p-8">
            <Users className="h-12 w-12 text-[var(--c-muted)] mb-3 opacity-40" />
            <h3 className="text-xl font-bold text-[var(--c-text)]">
              {activeTab === 'friends' ? 'Your Circle is Empty' : 'No rankings yet'}
            </h3>
            <p className="text-sm text-[var(--c-muted)] mt-1 max-w-md">
              {activeTab === 'friends'
                ? 'Send a friend request or follow players using their email or username to compete in your private circle!'
                : 'Complete your scheduled habits today to earn XP, collect Sparks, and take the #1 podium!'}
            </p>
            {activeTab === 'friends' && (
              <button
                onClick={() => setAddFriendOpen(true)}
                className="app-btn app-btn-primary mt-4 flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold shadow-md"
              >
                <UserPlus size={15} /> Connect First Friend
              </button>
            )}
          </div>
        )}

        {/* Top 3 Podium */}
        {!isLoading && leaderboard.length > 0 && (
          <div className="mt-16 flex flex-col sm:flex-row items-end justify-center gap-4 sm:gap-6 lg:gap-10 pb-8 border-b border-[var(--c-border)]/50 min-h-[250px]">
            {/* Rank 2 - Silver */}
            {topThree[1] && (() => {
              const m = getMetricDisplay(topThree[1]);
              return (
                <div className="flex flex-col items-center order-2 sm:order-1 w-full sm:w-1/3 max-w-[200px] animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="relative mb-4">
                    <div className="h-20 w-20 rounded-full bg-[var(--c-surface)] border-4 border-[#C0C0C0] flex items-center justify-center shadow-[0_0_20px_rgba(192,192,192,0.3)]">
                      <span className="text-2xl font-bold text-[#C0C0C0]" style={fontDisplay}>2</span>
                    </div>
                    <div className="absolute -bottom-2 -right-2 bg-[#C0C0C0] p-1.5 rounded-full text-[var(--c-bg)]">
                      <Medal size={16} />
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 max-w-full px-2">
                    <Link
                      href={`/u/${topThree[1].username.replace('@', '')}`}
                      className="font-semibold text-lg text-[var(--c-text)] hover:text-[var(--c-accent-text)] line-clamp-1 text-center transition-colors"
                    >
                      {topThree[1].name}
                    </Link>
                    {renderPlanBadge(topThree[1].plan)}
                  </div>
                  <span className="text-xs text-[var(--c-muted)] mb-3">{topThree[1].username}</span>
                  <div className="w-full bg-[var(--c-surface-soft)] border-t-4 border-[#C0C0C0] rounded-t-xl h-24 flex flex-col items-center justify-start pt-3">
                    <span className="flex items-center gap-1.5 text-[#F59E0B] font-semibold text-sm" style={fontMono}>
                      <Zap size={15} />
                      {m.value}
                    </span>
                    <span className="app-mono text-[10px] text-[var(--c-faint)] mt-0.5">{m.sub}</span>
                  </div>
                </div>
              );
            })()}

            {/* Rank 1 - Gold */}
            {topThree[0] && (() => {
              const m = getMetricDisplay(topThree[0]);
              return (
                <div className="flex flex-col items-center order-1 sm:order-2 w-full sm:w-1/3 max-w-[220px] -mt-10 sm:-mt-0 animate-in fade-in slide-in-from-bottom-8 duration-500">
                  <div className="relative mb-4">
                    <Crown className="absolute -top-10 left-1/2 -translate-x-1/2 text-[#FFD700] drop-shadow-[0_0_10px_rgba(255,215,0,0.5)]" size={36} />
                    <div className="h-28 w-28 rounded-full bg-[var(--c-surface)] border-4 border-[#FFD700] flex items-center justify-center shadow-[0_0_30px_rgba(255,215,0,0.4)]">
                      <span className="text-4xl font-bold text-[#FFD700]" style={fontDisplay}>1</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 max-w-full px-2">
                    <Link
                      href={`/u/${topThree[0].username.replace('@', '')}`}
                      className="font-semibold text-xl text-[var(--c-text)] hover:text-[var(--c-accent-text)] line-clamp-1 text-center transition-colors"
                    >
                      {topThree[0].name}
                    </Link>
                    {renderPlanBadge(topThree[0].plan)}
                  </div>
                  <span className="text-xs text-[var(--c-muted)] mb-3">{topThree[0].username}</span>
                  <div className="w-full bg-gradient-to-b from-[#FFD700]/20 to-[var(--c-surface-soft)] border-t-4 border-[#FFD700] rounded-t-2xl h-32 flex flex-col items-center justify-start pt-4 shadow-[0_-10px_20px_rgba(255,215,0,0.1)]">
                    <span className="flex items-center gap-1.5 text-[#FFD700] font-bold text-lg drop-shadow-md" style={fontMono}>
                      <Zap size={18} />
                      {m.value}
                    </span>
                    <span className="app-mono text-[11px] text-[var(--c-muted)] mt-1">{m.sub}</span>
                  </div>
                </div>
              );
            })()}

            {/* Rank 3 - Bronze */}
            {topThree[2] && (() => {
              const m = getMetricDisplay(topThree[2]);
              return (
                <div className="flex flex-col items-center order-3 sm:order-3 w-full sm:w-1/3 max-w-[200px] animate-in fade-in slide-in-from-bottom-2 duration-500">
                  <div className="relative mb-4">
                    <div className="h-20 w-20 rounded-full bg-[var(--c-surface)] border-4 border-[#CD7F32] flex items-center justify-center shadow-[0_0_20px_rgba(205,127,50,0.3)]">
                      <span className="text-2xl font-bold text-[#CD7F32]" style={fontDisplay}>3</span>
                    </div>
                    <div className="absolute -bottom-2 -right-2 bg-[#CD7F32] p-1.5 rounded-full text-[var(--c-bg)]">
                      <Medal size={16} />
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 max-w-full px-2">
                    <Link
                      href={`/u/${topThree[2].username.replace('@', '')}`}
                      className="font-semibold text-lg text-[var(--c-text)] hover:text-[var(--c-accent-text)] line-clamp-1 text-center transition-colors"
                    >
                      {topThree[2].name}
                    </Link>
                    {renderPlanBadge(topThree[2].plan)}
                  </div>
                  <span className="text-xs text-[var(--c-muted)] mb-3">{topThree[2].username}</span>
                  <div className="w-full bg-[var(--c-surface-soft)] border-t-4 border-[#CD7F32] rounded-t-xl h-20 flex flex-col items-center justify-start pt-3">
                    <span className="flex items-center gap-1.5 text-[#F59E0B] font-semibold text-sm" style={fontMono}>
                      <Zap size={15} />
                      {m.value}
                    </span>
                    <span className="app-mono text-[10px] text-[var(--c-faint)] mt-0.5">{m.sub}</span>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* List Rankings */}
        {!isLoading && restOfBoard.length > 0 && (
          <div className="mt-8 space-y-3">
            {restOfBoard.map((user: LeaderboardEntry, index: number) => {
              const rank = user.rank || index + 4;
              const isUser = user.isUser;
              const m = getMetricDisplay(user);

              return (
                <div
                  key={user.id}
                  className={`flex items-center justify-between p-4 sm:p-5 rounded-[20px] border transition-all animate-in fade-in slide-in-from-bottom-2 ${
                    isUser
                      ? 'border-[#3ae484]/45 bg-[#3ae484]/8'
                      : 'border-[var(--c-border)] bg-[var(--c-surface)] hover:border-[var(--c-border-hover)]'
                  }`}
                  style={{ animationDelay: `${index * 40}ms`, animationFillMode: 'both' }}
                >
                  <div className="flex items-center gap-4 sm:gap-6 min-w-0">
                    <div className="flex flex-col items-center justify-center w-10 shrink-0">
                      <span className={`app-display text-lg font-bold ${isUser ? 'app-gradient-text' : 'text-[var(--c-muted)]'}`}>
                        #{rank}
                      </span>
                      {getTrendIcon(user.trend, user.rankDelta)}
                    </div>

                    <div className="flex items-center gap-4 min-w-0">
                      <div
                        className={`hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-bold text-base ${
                          isUser
                            ? 'app-gradient-btn border border-[#3ae484]/60 text-[#07140c]'
                            : 'bg-[var(--c-inset)] border border-[var(--c-border)] text-[var(--c-text)]'
                        }`}
                      >
                        {user.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Link
                            href={`/u/${user.username.replace('@', '')}`}
                            className={`font-semibold text-base sm:text-lg hover:underline transition-all truncate ${
                              isUser ? 'app-gradient-text' : 'text-[var(--c-text)]'
                            }`}
                          >
                            {user.name} {isUser && '(You)'}
                          </Link>
                          {renderPlanBadge(user.plan)}
                        </div>
                        <p className="text-xs text-[var(--c-muted)] truncate">
                          {user.username} • Lv {user.level}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="flex items-center gap-6 sm:gap-10 shrink-0">
                    <div className="hidden sm:flex flex-col items-end">
                      <span className="text-[11px] text-[var(--c-faint)] uppercase tracking-wider mb-1">Streak</span>
                      <span className="app-mono flex items-center gap-1.5 text-sm font-medium text-[var(--c-text)]">
                        <Flame size={14} className="text-[var(--c-accent-text)]" />
                        {user.streak}
                      </span>
                    </div>
                    <div className="flex flex-col items-end min-w-[96px]">
                      <span className="text-[11px] text-[var(--c-faint)] uppercase tracking-wider mb-1">
                        {m.label}
                      </span>
                      <span className="app-mono flex items-center gap-1.5 text-base sm:text-lg font-bold text-amber-400">
                        <Zap size={16} />
                        {m.value}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Friend / Follow Modal */}
      {addFriendOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4 backdrop-blur-md animate-in fade-in duration-200">
          <div className="app-spotlight relative w-full max-w-md rounded-[28px] p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[var(--c-border)]/50">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#3ae484]/15 text-[var(--c-accent-text)]">
                  <UserPlus size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[var(--c-text)]" style={fontDisplay}>
                    Connect with a Player
                  </h3>
                  <p className="text-xs text-[var(--c-muted)]">Add a friend or follow a peer in your circle</p>
                </div>
              </div>
              <button
                onClick={() => setAddFriendOpen(false)}
                className="rounded-full p-2 text-[var(--c-muted)] hover:bg-[var(--c-surface-soft)] hover:text-[var(--c-text)]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAddFriend} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--c-inset)] p-1 border border-[var(--c-border)]">
                <button
                  type="button"
                  onClick={() => setRelationType('FRIEND')}
                  className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                    relationType === 'FRIEND'
                      ? 'app-gradient-btn border border-[#3ae484]/60 text-[#07140c]'
                      : 'text-[var(--c-muted)] hover:text-[var(--c-text)]'
                  }`}
                >
                  Friend Request
                </button>
                <button
                  type="button"
                  onClick={() => setRelationType('FOLLOW')}
                  className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                    relationType === 'FOLLOW'
                      ? 'bg-sky-400 text-[#07140c]'
                      : 'text-[var(--c-muted)] hover:text-[var(--c-text)]'
                  }`}
                >
                  Follow Only
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--c-muted)] mb-1.5 uppercase tracking-wider">
                  Player Email or Username
                </label>
                <div className="relative">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--c-muted)]" />
                  <input
                    type="text"
                    value={friendInput}
                    onChange={(e) => setFriendInput(e.target.value)}
                    placeholder="e.g. friend@example.com or username"
                    className="w-full rounded-xl border border-[var(--c-border)] bg-[var(--c-surface-soft)] pl-10 pr-4 py-2.5 text-sm text-[var(--c-text)] outline-none focus:border-[#3ae484]"
                    autoFocus
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-[var(--c-border)]/50">
                <button
                  type="button"
                  onClick={() => setAddFriendOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--c-muted)] hover:text-[var(--c-text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addFriendMutation.isPending}
                  className="app-btn app-btn-primary flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs shadow-md disabled:opacity-50"
                >
                  <Sparkles size={14} />
                  {addFriendMutation.isPending
                    ? 'Sending...'
                    : relationType === 'FOLLOW'
                    ? 'Follow Player'
                    : 'Send Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
