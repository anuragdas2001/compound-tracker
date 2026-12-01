'use client';

import { useSession, signOut } from 'next-auth/react';
import { useState, useMemo } from 'react';
import { useGamificationSummary } from '@repo/query/gamification/useGamificationSummary';
import { useHabits } from '@repo/query/habits/useHabits';
import { useLeaderboard } from '@repo/query/gamification/useLeaderboard';
import { habitStreak } from '../../components/habits/utils';
import { useShieldUsages } from '@repo/query/gamification/useGamificationMutations';
import {
  useUserFriends,
  useRespondFriendRequest,
  useRemoveFriend,
} from '@repo/query/users/useUserMutations';
import Link from 'next/link';

import {
  MapPin,
  CalendarDays,
  Edit3,
  Zap,
  Flame,
  Target,
  Trophy,
  Activity,
  CheckCircle2,
  Medal,
  Star,
  Award,
  ChevronRight,
  TrendingUp,
  Shield,
  LogOut,
  Share2,
  Users,
  UserCheck,
  UserX,
  Trash2,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import EditProfileModal from '../../components/edit-profile-modal';

function Crown(props: any) {
  return (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14" />
    </svg>
  );
}

export default function ProfilePage() {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id;
  const userPlan = (session?.user as any)?.plan || 'STARTER';
  const dayCutoffHour = (session?.user as any)?.dayCutoffHour ?? 0;

  const [isVerifying, setIsVerifying] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  const { data: summary } = useGamificationSummary(userId);
  const { data: habits = [] } = useHabits(userId);
  const { data: shieldUsages = [] } = useShieldUsages(userId);
  const { data: leaderboardData } = useLeaderboard(userId);
  const { data: friendsData } = useUserFriends(userId);
  const respondFriendMutation = useRespondFriendRequest();
  const removeFriendMutation = useRemoveFriend();

  const handleVerify = async () => {
    setIsVerifying(true);
    try {
      const res = await fetch('/api/auth/verify-email', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        toast.success(data.message || 'Verification link sent to your email!');
      } else {
        toast.error(data.error || 'Failed to send verification email.');
      }
    } catch {
      toast.error('Network error sending verification email.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut({ callbackUrl: '/login', redirect: false });
    } catch (err) {
      console.error('Sign out failed:', err);
    }
    window.location.href = '/login';
  };

  const name = session?.user?.name || session?.user?.email?.split('@')[0] || 'Habit Explorer';
  const email = session?.user?.email || 'explorer@compound.app';
  const shareHandle = session?.user?.email?.split('@')[0] || userId || 'me';
  const initials = name
    .split(' ')
    .filter(Boolean)
    .map((n: string) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase() || 'HE';
  const isVerified = (session?.user as any)?.emailVerified;

  // Level & XP calculations
  const totalXp = summary?.totalXp ?? 0;
  const level = summary?.level ?? 1;
  const currentLevelFloorXp = Math.pow(level - 1, 2) * 100;
  const nextLevelXp = Math.pow(level, 2) * 100;
  const xpNeeded = Math.max(1, nextLevelXp - currentLevelFloorXp);
  const xpInCurrentLevel = Math.max(0, totalXp - currentLevelFloorXp);
  const levelProgress = Math.min(100, Math.round((xpInCurrentLevel / xpNeeded) * 100));

  const totalLogsCount = useMemo(() => {
    return habits.reduce((acc: number, h: any) => acc + (h.logs?.length || 0), 0);
  }, [habits]);

  const maxStreak = useMemo(() => {
    let best = 0;
    for (const h of habits) {
      const s = habitStreak(h.logs || [], shieldUsages, h.id, dayCutoffHour, h);
      if (s > best) best = s;
    }
    return best;
  }, [habits, shieldUsages, dayCutoffHour]);

  const userRank = useMemo(() => {
    const entry = leaderboardData?.global?.find((e: any) => e.isUser || e.id === userId);
    return entry ? `#${entry.rank}` : '—';
  }, [leaderboardData, userId]);

  // Real 28-day heatmap + dynamic month-over-month percentage delta
  const { heatmapData, activeDaysCount, monthlyDeltaLabel } = useMemo(() => {
    const daysMap = new Map<string, number>();
    const now = new Date();
    const twentyEightDaysAgo = new Date(now.getTime() - 28 * 86400_000);
    const fiftySixDaysAgo = new Date(now.getTime() - 56 * 86400_000);
    let last28Count = 0;
    let prev28Count = 0;

    for (const h of habits) {
      for (const log of h.logs || []) {
        const dt = new Date(log.completedAt);
        const dateKey = dt.toISOString().split('T')[0];
        if (dateKey) {
          daysMap.set(dateKey, (daysMap.get(dateKey) || 0) + 1);
        }
        if (dt >= twentyEightDaysAgo) last28Count++;
        else if (dt >= fiftySixDaysAgo) prev28Count++;
      }
    }

    const data = [];
    let activeDays = 0;

    for (let i = 27; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split('T')[0] || '';
      const count = daysMap.get(key) || 0;
      if (count > 0) activeDays++;

      let intensity = 0;
      if (count >= 4) intensity = 4;
      else if (count === 3) intensity = 3;
      else if (count === 2) intensity = 2;
      else if (count === 1) intensity = 1;

      data.push({ id: 27 - i, date: key, intensity, count });
    }

    let deltaLabel = `${last28Count} check-ins (28d)`;
    if (prev28Count > 0) {
      const pctChange = Math.round(((last28Count - prev28Count) / prev28Count) * 100);
      deltaLabel = `${pctChange >= 0 ? '+' : ''}${pctChange}% vs prior 28d`;
    } else if (last28Count > 0) {
      deltaLabel = `+${last28Count} new this month`;
    }

    return { heatmapData: data, activeDaysCount: activeDays, monthlyDeltaLabel: deltaLabel };
  }, [habits]);

  const recentActivity = useMemo(() => {
    const list: Array<{ text: string; time: string; type: string; date: Date }> = [];

    for (const h of habits) {
      for (const log of h.logs || []) {
        const logDate = new Date(log.completedAt);
        const diffMs = Date.now() - logDate.getTime();
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffHours / 24);

        let timeStr = 'Just now';
        if (diffHours < 1) timeStr = 'Recent';
        else if (diffHours < 24) timeStr = `${diffHours}h ago`;
        else if (diffDays === 1) timeStr = 'Yesterday';
        else timeStr = `${diffDays} days ago`;

        list.push({
          text: `Completed "${h.title || 'Habit'}"`,
          time: timeStr,
          type: 'habit',
          date: logDate,
        });
      }
    }

    for (const s of shieldUsages) {
      const shieldDate = new Date(s.createdAt);
      list.push({
        text: 'Streak defense successfully activated',
        time: 'Protected day',
        type: 'shield',
        date: shieldDate,
      });
    }

    list.sort((a, b) => b.date.getTime() - a.date.getTime());
    return list.slice(0, 6);
  }, [habits, shieldUsages]);

  const badges = useMemo(() => {
    return [
      {
        title: 'Bronze Pioneer',
        desc: 'Completed first habit',
        unlocked: totalLogsCount >= 1,
        color: '#CD7F32',
        icon: Award,
        date: totalLogsCount >= 1 ? 'Unlocked' : 'Locked',
      },
      {
        title: 'Silver Streak',
        desc: '7-day habit streak',
        unlocked: maxStreak >= 7,
        color: '#C0C0C0',
        icon: Medal,
        date: maxStreak >= 7 ? 'Unlocked' : 'In Progress',
      },
      {
        title: 'Gold Standard',
        desc: '30-day consistency streak',
        unlocked: maxStreak >= 30,
        color: '#FFD700',
        icon: Trophy,
        date: maxStreak >= 30 ? 'Unlocked' : 'In Progress',
      },
      {
        title: 'Shield Guardian',
        desc: 'Equipped Streak Shield',
        unlocked: (summary?.shields ?? 0) > 0 || shieldUsages.length > 0,
        color: '#3B82F6',
        icon: Shield,
        date: (summary?.shields ?? 0) > 0 || shieldUsages.length > 0 ? 'Unlocked' : 'Locked',
      },
    ];
  }, [totalLogsCount, maxStreak, summary, shieldUsages]);

  const userStats = [
    { label: 'Total Sparks', value: (summary?.sparksBalance ?? 150).toLocaleString(), icon: Zap, color: '#F59E0B' },
    { label: 'Longest Streak', value: `${maxStreak} Days`, icon: Flame, color: '#EF4444' },
    { label: 'Habits Done', value: totalLogsCount.toLocaleString(), icon: Target, color: 'var(--c-primary)' },
    { label: 'Global Rank', value: userRank, icon: Crown, color: '#FFD700' },
  ];

  const userTitles = [
    level >= 10 ? 'Master' : level >= 5 ? 'Disciplined' : 'Explorer',
    maxStreak >= 7 ? 'Consistent' : 'Beginner',
    userPlan === 'ELITE' ? '👑 Elite Founder' : userPlan === 'PRO' ? 'Pro Builder' : 'Habit Builder',
  ];

  const getHeatmapColor = (intensity: number) => {
    switch (intensity) {
      case 4: return 'bg-[var(--c-heat-4)] shadow-[0_0_8px_rgba(168,254,67,0.3)]';
      case 3: return 'bg-[var(--c-heat-3)]';
      case 2: return 'bg-[var(--c-heat-2)]';
      case 1: return 'bg-[var(--c-heat-1)]';
      default: return 'bg-[var(--c-heat-0)] border border-[var(--c-border)]';
    }
  };

  const acceptedFriends = friendsData?.accepted || [];
  const incomingRequests = friendsData?.incomingRequests || [];
  const followingList = friendsData?.following || [];

  return (
    <main className="min-h-screen text-[var(--c-text)] pb-24">
      <div className="mx-auto max-w-7xl space-y-6 px-6 pt-10 pb-10 lg:py-10">
        {/* HERO SECTION */}
        <div className="app-spotlight relative overflow-hidden">
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-[#a8fe43] opacity-[0.08] blur-[100px]" />
            <div className="absolute -right-20 top-10 h-80 w-80 rounded-full bg-[#3ae484] opacity-[0.08] blur-[80px]" />
          </div>

          <div className="relative p-7 sm:p-10 z-10 flex flex-col md:flex-row gap-8 items-center md:items-start text-center md:text-left">
            <div className="relative shrink-0 group">
              <div className="relative h-36 w-36 sm:h-40 sm:w-40 rounded-[28px] bg-[var(--c-inset)] border border-[var(--c-border-strong)] p-1.5 shadow-xl transition-transform duration-500">
                <div className="h-full w-full rounded-[22px] bg-[var(--c-surface)] flex items-center justify-center overflow-hidden">
                  {session?.user?.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={session.user.image} alt={name} className="h-full w-full object-cover" />
                  ) : (
                    <span className="app-display text-5xl font-bold text-[var(--c-accent-text)]">
                      {initials}
                    </span>
                  )}
                </div>
              </div>
              <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-[var(--c-bg)] p-1 rounded-xl shadow-lg border border-[var(--c-border)] z-20">
                <div className="px-3 py-1 rounded-lg" style={{ background: 'var(--c-flame)' }}>
                  <span className="app-mono text-[#07140c] font-bold text-xs tracking-wide">LVL {level}</span>
                </div>
              </div>
            </div>

            <div className="flex-1 mt-3 md:mt-0 flex flex-col items-center md:items-start w-full">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between w-full gap-6">
                <div>
                  <div className="flex items-center justify-center md:justify-start gap-3 flex-wrap">
                    <h1 className="app-display text-3xl sm:text-5xl font-bold text-[var(--c-text)] tracking-[-0.03em]">
                      {name}
                    </h1>
                    {userPlan === 'ELITE' && (
                      <span className="app-mono inline-flex items-center gap-1 rounded-full bg-amber-400/20 border border-amber-400/40 px-3 py-1 text-xs font-bold text-amber-300">
                        👑 ELITE
                      </span>
                    )}
                    {userPlan === 'PRO' && (
                      <span className="app-mono inline-flex items-center rounded-full bg-[#3ae484]/15 border border-[#3ae484]/35 px-2.5 py-0.5 text-xs font-bold">
                        <span className="app-gradient-text">PRO</span>
                      </span>
                    )}
                    {isVerified ? (
                      <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#3ae484]/12 text-[var(--c-accent-text)] border border-[#3ae484]/30" title="Verified">
                        <CheckCircle2 size={16} />
                      </div>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-center md:justify-start gap-3 mt-2 text-[var(--c-muted)] font-medium text-sm sm:text-base">
                    <span>{email}</span>
                    <span className="h-1 w-1 rounded-full bg-[var(--c-border-strong)]" />
                    <span className="flex items-center gap-1"><MapPin size={14} />Earth</span>
                  </div>
                </div>

                <div className="flex gap-2.5 items-center flex-wrap sm:flex-nowrap">
                  {!isVerified && (
                    <button
                      onClick={handleVerify}
                      disabled={isVerifying}
                      className="app-btn border border-orange-500/45 bg-orange-500/10 text-orange-400 hover:bg-orange-500/20 px-4 py-2.5 text-xs w-full sm:w-auto shrink-0 cursor-pointer"
                    >
                      {isVerifying ? 'Verifying...' : 'Verify Email'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const shareUrl = `${window.location.origin}/u/${encodeURIComponent(shareHandle)}`;
                      navigator.clipboard.writeText(shareUrl);
                      toast.success('Public profile link copied to clipboard! 📋');
                    }}
                    className="app-btn app-btn-ghost px-4 py-2.5 text-xs w-full sm:w-auto shrink-0 cursor-pointer"
                    title="Share Public Profile"
                  >
                    <Share2 size={15} />
                    Share
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditProfileOpen(true)}
                    className="app-btn app-btn-ghost px-4 py-2.5 text-xs w-full sm:w-auto shrink-0 cursor-pointer"
                  >
                    <Edit3 size={15} />
                    Edit Profile
                  </button>
                  <Link href="/settings" className="app-btn app-btn-ghost px-4 py-2.5 text-xs w-full sm:w-auto shrink-0">
                    Settings
                  </Link>
                  <button
                    onClick={handleSignOut}
                    className="app-btn px-4 py-2.5 text-xs bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500 hover:text-white cursor-pointer w-full sm:w-auto shrink-0"
                    title="Sign Out"
                  >
                    <LogOut size={15} />
                    Sign Out
                  </button>
                </div>
              </div>

              <p className="text-[var(--c-muted)] text-base leading-relaxed mt-5 max-w-2xl text-center md:text-left">
                Building consistent daily habits. 1% better every day. Striving for steady compounding growth.
              </p>

              <div className="app-inset w-full mt-7 flex flex-col xl:flex-row xl:items-center gap-6 justify-between p-5">
                <div className="w-full xl:max-w-md">
                  <div className="flex justify-between text-xs mb-2 font-semibold">
                    <span className="text-[var(--c-accent-text)] flex items-center gap-1"><Zap size={14} /> <span className="app-gradient-text font-semibold">Progress to Lv {level + 1}</span></span>
                    <span className="app-mono text-[var(--c-text)]">{xpInCurrentLevel} <span className="text-[var(--c-muted)]">/ {xpNeeded} XP</span></span>
                  </div>
                  <div className="h-2.5 w-full bg-[var(--c-heat-0)] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${levelProgress}%`, background: 'var(--c-flame-h)' }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                  {userTitles.map((title, idx) => (
                    <span key={idx} className="app-mono flex items-center gap-1.5 bg-[var(--c-surface)] border border-[var(--c-border)] text-[var(--c-text)] px-3 py-1.5 rounded-[10px] text-xs font-semibold">
                      <Star size={12} className="text-[var(--c-accent-text)]" />
                      {title}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* STATS ROW */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {userStats.map((stat, idx) => (
            <div key={idx} className="app-tile group relative p-6 hover:border-[var(--c-border-strong)] transition-all overflow-hidden flex flex-col justify-between">
              <div className="flex justify-between items-start z-10 mb-4">
                <div className="app-inset p-3 rounded-[14px]" style={{ color: stat.color }}>
                  <stat.icon size={22} />
                </div>
                <ArrowUpRightIcon />
              </div>

              <div className="z-10">
                <p className="app-display text-3xl font-bold text-[var(--c-text)] tracking-tight mb-1">{stat.value}</p>
                <p className="app-mono text-[11px] text-[var(--c-muted)] font-semibold uppercase tracking-widest">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* MAIN LAYOUT: HEATMAP, BADGES & ACTIVITY */}
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-6">
            <div className="app-tile p-6 sm:p-8">
              <div className="flex items-center justify-between mb-6 gap-2 flex-wrap">
                <div>
                  <h3 className="app-display text-xl font-bold text-[var(--c-text)]">Consistency</h3>
                  <p className="text-sm text-[var(--c-muted)] mt-1">{activeDaysCount} active days (28d)</p>
                </div>
                <div className="app-mono flex items-center gap-1.5 text-xs font-semibold bg-[var(--c-inset)] border border-[var(--c-border)] px-3 py-1.5 rounded-[10px] text-[var(--c-accent-text)]">
                  <TrendingUp size={14} />
                  <span className="app-gradient-text">{monthlyDeltaLabel}</span>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-2">
                {heatmapData.map((cell) => (
                  <div
                    key={cell.id}
                    className={`aspect-square rounded-[6px] ${getHeatmapColor(cell.intensity)} transition-all hover:scale-110`}
                    title={`${cell.count} check-ins on ${cell.date}`}
                  />
                ))}
              </div>
            </div>

            <div className="app-tile p-6 sm:p-8">
              <div className="flex items-center justify-between mb-5">
                <h3 className="app-display text-xl font-bold text-[var(--c-text)]">Badges</h3>
                <Link href="/achievements" className="text-xs font-semibold text-[var(--c-accent-text)] hover:underline inline-flex items-center gap-1">
                  <span className="app-gradient-text">All Badges</span> <ChevronRight size={13} />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {badges.map((badge, idx) => (
                  <div key={idx} className="app-inset p-4 text-center flex flex-col items-center justify-center gap-2.5">
                    <div className={`flex h-12 w-12 rounded-2xl bg-[var(--c-surface)] border ${badge.unlocked ? 'border-[var(--c-border-strong)]' : 'border-dashed border-[var(--c-border)] opacity-45'} items-center justify-center`}>
                      <badge.icon size={22} color={badge.unlocked ? badge.color : 'var(--c-faint)'} />
                    </div>
                    <div>
                      <span className={`block font-semibold text-sm line-clamp-1 ${badge.unlocked ? 'text-[var(--c-text)]' : 'text-[var(--c-muted)]'}`}>{badge.title}</span>
                      <span className="app-mono text-[11px] text-[var(--c-faint)] mt-0.5 block">{badge.date}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="app-tile p-6 sm:p-8">
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-[var(--c-border)]">
                <div className="flex items-center gap-3">
                  <div className="app-inset flex h-10 w-10 items-center justify-center rounded-xl text-[var(--c-accent-text)]">
                    <Activity size={20} />
                  </div>
                  <div>
                    <h3 className="app-display text-xl font-semibold text-[var(--c-text)]">Activity Timeline</h3>
                    <p className="text-xs text-[var(--c-muted)] mt-0.5">Your recent actions across the platform.</p>
                  </div>
                </div>
              </div>

              {recentActivity.length === 0 ? (
                <div className="app-inset text-center py-10 text-[var(--c-muted)]">
                  <p className="text-sm font-medium text-[var(--c-text)]">No completions logged yet.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentActivity.map((activity, idx) => {
                    const iconColor = activity.type === 'shield' ? '#38BDF8' : 'var(--c-accent-text)';
                    const Icon = activity.type === 'shield' ? Shield : CheckCircle2;

                    return (
                      <div key={idx} className="app-note items-center justify-between">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--c-surface)] border border-[var(--c-border)]">
                            <Icon size={17} color={iconColor} />
                          </div>
                          <p className="text-sm font-semibold text-[var(--c-text)] truncate">{activity.text}</p>
                        </div>
                        <span className="app-mono text-xs text-[var(--c-faint)] flex items-center gap-1.5 shrink-0">
                          <CalendarDays size={12} />
                          {activity.time}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* SOCIAL CIRCLE, FRIEND REQUESTS & FOLLOWING */}
            <div className="app-tile p-6 sm:p-8">
              <div className="flex items-center justify-between mb-5 pb-4 border-b border-[var(--c-border)]">
                <div className="flex items-center gap-3">
                  <div className="app-inset flex h-10 w-10 items-center justify-center rounded-xl text-[var(--c-accent-text)]">
                    <Users size={20} />
                  </div>
                  <div>
                    <h3 className="app-display text-xl font-semibold text-[var(--c-text)]">Your Circle &amp; Connections</h3>
                    <p className="text-xs text-[var(--c-muted)] mt-0.5">
                      {acceptedFriends.length} friends · {followingList.length} following · {incomingRequests.length} pending requests
                    </p>
                  </div>
                </div>
                <Link href="/leaderboard" className="text-xs font-semibold app-gradient-text hover:underline">
                  Find Peers &rarr;
                </Link>
              </div>

              {incomingRequests.length > 0 && (
                <div className="mb-5 space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-400">Pending Friend Requests</p>
                  {incomingRequests.map((req) => (
                    <div key={req.friendshipId} className="flex items-center justify-between rounded-xl border border-amber-500/30 bg-amber-500/5 px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--c-text)] truncate">{req.name}</p>
                        <p className="text-xs text-[var(--c-muted)]">Level {req.level} · {req.totalXp} XP</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            userId &&
                            respondFriendMutation.mutate(
                              { userId, friendshipId: req.friendshipId, action: 'ACCEPT' },
                              { onSuccess: () => toast.success(`Connected with ${req.name}!`) }
                            )
                          }
                          className="app-gradient-btn inline-flex items-center gap-1 rounded-lg border border-[#3ae484]/60 px-3 py-1.5 text-xs font-bold text-[#07140c]"
                        >
                          <UserCheck size={13} /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            userId &&
                            respondFriendMutation.mutate(
                              { userId, friendshipId: req.friendshipId, action: 'DECLINE' },
                              { onSuccess: () => toast.success('Request declined') }
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-400"
                        >
                          <UserX size={13} /> Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {acceptedFriends.length === 0 && followingList.length === 0 ? (
                <div className="app-inset p-6 text-center text-xs text-[var(--c-muted)]">
                  No friends or following connections yet. Visit the Leaderboard to add peers!
                </div>
              ) : (
                <div className="space-y-2">
                  {[...acceptedFriends, ...followingList].map((peer) => (
                    <div key={peer.friendshipId} className="flex items-center justify-between rounded-xl border border-[var(--c-border)] bg-[var(--c-surface-soft)] px-4 py-3">
                      <div className="min-w-0">
                        <Link
                          href={`/u/${encodeURIComponent((peer.username || peer.id).replace('@', ''))}`}
                          className="text-sm font-semibold text-[var(--c-text)] hover:text-[var(--c-accent-text)] transition-colors"
                        >
                          {peer.name} {peer.plan === 'ELITE' ? '👑' : ''}
                        </Link>
                        <p className="text-xs text-[var(--c-muted)]">
                          {peer.relationType === 'FOLLOW' ? 'Following' : 'Friend'} · LVL {peer.level} · {peer.totalXp.toLocaleString()} XP
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          userId &&
                          removeFriendMutation.mutate(
                            { userId, friendId: peer.id },
                            { onSuccess: () => toast.success(`Removed ${peer.name}`) }
                          )
                        }
                        title="Remove connection"
                        className="rounded-lg p-1.5 text-[var(--c-muted)] hover:bg-red-500/10 hover:text-red-400 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <EditProfileModal isOpen={editProfileOpen} onClose={() => setEditProfileOpen(false)} />
    </main>
  );
}

function ArrowUpRightIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--c-muted)] opacity-30 group-hover:opacity-100 group-hover:text-[var(--c-primary)] transition-all duration-300 group-hover:-translate-y-1 group-hover:translate-x-1">
      <path d="M7 17L17 7" />
      <path d="M7 7h10v10" />
    </svg>
  );
}
