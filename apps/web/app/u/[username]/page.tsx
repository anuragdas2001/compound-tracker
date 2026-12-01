"use client";

import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { toast } from "react-hot-toast";
import {
  usePublicProfile,
  useAddFriend,
} from "@repo/query/users/useUserMutations";
import {
  Zap,
  Flame,
  Trophy,
  Share2,
  UserPlus,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Sparkles,
  Calendar,
  Award,
  Rss,
} from "lucide-react";

export default function PublicProfilePage() {
  const params = useParams();
  const rawUsername = params?.username as string;
  const username = decodeURIComponent(rawUsername || "");

  const { data: session } = useSession();
  const currentUserId = (session?.user as any)?.id;

  const { data: profile, isLoading, error } = usePublicProfile(username);
  const addFriendMutation = useAddFriend();

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const title = `${profile?.name || username}'s Habit Profile on Compound`;
    const text = `Check out ${profile?.name || username}'s discipline journey and habits on Compound! Level ${profile?.level || 1} • ${profile?.totalXp?.toLocaleString() || 0} XP`;

    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
      toast.success("Profile link copied to clipboard! 📋");
    }
  };

  const handleConnect = (relationType: "FRIEND" | "FOLLOW") => {
    if (!currentUserId) {
      toast.error("Please sign in to connect with users.");
      return;
    }

    addFriendMutation.mutate(
      { userId: currentUserId, friendEmailOrUsername: username, relationType },
      {
        onSuccess: (res: any) => {
          toast.success(
            res.data?.message ||
              (relationType === "FOLLOW" ? "Now following user!" : "Friend request sent! 👥")
          );
        },
        onError: (err: any) => {
          toast.error(err.response?.data?.message || "Could not connect with user.");
        },
      }
    );
  };

  if (isLoading) {
    return (
      <main className="min-h-screen text-[var(--c-text)] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#a8fe43] border-t-transparent" />
          <p className="app-mono text-sm text-[var(--c-muted)]">
            Loading player profile...
          </p>
        </div>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="min-h-screen text-[var(--c-text)] flex items-center justify-center p-6">
        <div className="app-spotlight max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[16px] bg-red-500/10 text-red-400">
            <Lock className="h-7 w-7" />
          </div>
          <h2 className="app-display text-2xl font-bold text-[var(--c-text)]">
            Profile Not Found
          </h2>
          <p className="mt-2 text-sm text-[var(--c-muted)] leading-relaxed">
            We couldn&apos;t find a public profile for &ldquo;{username}&rdquo;.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/leaderboard"
              className="app-btn app-btn-ghost px-4 py-2.5 text-xs"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Leaderboard</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (profile.isPrivate) {
    return (
      <main className="min-h-screen text-[var(--c-text)] flex items-center justify-center p-6">
        <div className="app-spotlight max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-[16px] bg-amber-500/10 text-amber-400">
            <Lock className="h-7 w-7" />
          </div>
          <h2 className="app-display text-2xl font-bold text-[var(--c-text)]">
            Private Profile
          </h2>
          <p className="mt-2 text-sm text-[var(--c-muted)] leading-relaxed">
            {profile.name}&apos;s profile is currently set to private.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              href="/leaderboard"
              className="app-btn app-btn-ghost px-4 py-2.5 text-xs"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Leaderboard</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const isSelf = currentUserId === profile.id;

  return (
    <main className="min-h-screen text-[var(--c-text)] pb-24">
      <div className="mx-auto max-w-4xl px-6 pt-12 pb-20 space-y-8">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--c-muted)] hover:text-[var(--c-text)] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Leaderboard</span>
          </Link>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleShare}
              className="app-btn app-btn-ghost px-3.5 py-2 text-xs cursor-pointer"
            >
              <Share2 className="h-4 w-4 text-[var(--c-accent-text)]" />
              <span>Share Profile</span>
            </button>

            {!isSelf && currentUserId && (
              <>
                <button
                  type="button"
                  onClick={() => handleConnect("FOLLOW")}
                  disabled={addFriendMutation.isPending}
                  className="app-btn border border-blue-500/35 bg-blue-500/12 hover:bg-blue-500/20 px-3.5 py-2 text-xs text-blue-300 cursor-pointer"
                >
                  <Rss className="h-4 w-4" />
                  <span>Follow</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleConnect("FRIEND")}
                  disabled={addFriendMutation.isPending}
                  className="app-btn app-btn-primary px-3.5 py-2 text-xs cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{addFriendMutation.isPending ? "Sending..." : "Add Friend"}</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* PROFILE HERO CARD */}
        <div className="app-spotlight relative overflow-hidden p-8 sm:p-10">
          <div
            className="absolute -right-20 -top-20 h-64 w-64 rounded-full opacity-15 blur-3xl pointer-events-none"
            style={{ backgroundColor: "#3ae484" }}
          />

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="relative">
                <div className="flex h-24 w-24 items-center justify-center rounded-[24px] border-2 border-[#3ae484]/40 bg-[var(--c-inset)] text-3xl font-bold shadow-xl overflow-hidden">
                  {profile.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.image} alt={profile.name} className="h-full w-full object-cover" />
                  ) : (
                    <span className="app-gradient-text">{profile.name.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <div
                  className="app-mono absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-xl text-[#07140c] font-bold text-xs shadow-md"
                  style={{ background: "var(--c-flame)" }}
                >
                  {profile.level || 1}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="app-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--c-text)]">
                    {profile.name}
                  </h1>
                  {profile.plan === "ELITE" && (
                    <span className="app-mono rounded-full bg-amber-400/20 border border-amber-400/40 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                      👑 ELITE
                    </span>
                  )}
                  {profile.plan === "PRO" && (
                    <span className="app-mono rounded-full bg-[#3ae484]/15 border border-[#3ae484]/35 px-2 py-0.5 text-[11px] font-bold">
                      <span className="app-gradient-text">PRO</span>
                    </span>
                  )}
                </div>
                <p className="app-mono text-sm app-gradient-text font-semibold mt-1">
                  {profile.emailPrefix || `@${username}`}
                </p>
                <div className="mt-3 flex items-center gap-2 text-xs text-[var(--c-muted)]">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>
                    Compounding since{" "}
                    {profile.joinedAt
                      ? new Date(profile.joinedAt).toLocaleDateString([], { month: "short", year: "numeric" })
                      : "2024"}
                  </span>
                </div>
              </div>
            </div>

            <div className="app-inset flex flex-col items-start sm:items-end p-4">
              <span className="app-mono text-[10px] uppercase font-bold tracking-wider text-[var(--c-muted)]">
                Longest Streak
              </span>
              <span className="app-display text-2xl font-bold mt-1 flex items-center gap-1.5">
                <Flame className="h-5 w-5 text-amber-400" />
                <span className="app-gradient-text">{profile.longestStreak || 0} Days</span>
              </span>
              <span className="app-mono text-xs text-[var(--c-muted)] mt-0.5">
                {(profile.totalXp || 0).toLocaleString()} Lifetime XP
              </span>
            </div>
          </div>
        </div>

        {/* 4 STATS CARDS */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="app-tile p-5">
            <div className="flex items-center gap-2 text-amber-400 mb-2">
              <Zap className="h-5 w-5" />
              <span className="app-mono text-[11px] font-bold uppercase tracking-wider">Lifetime XP</span>
            </div>
            <span className="app-display text-2xl font-bold text-[var(--c-text)]">
              {(profile.totalXp || 0).toLocaleString()}
            </span>
            <p className="mt-1 text-[11px] text-[var(--c-muted)]">Total earned experience</p>
          </div>

          <div className="app-tile p-5">
            <div className="flex items-center gap-2 text-amber-400 mb-2">
              <Sparkles className="h-5 w-5" />
              <span className="app-mono text-[11px] font-bold uppercase tracking-wider">Sparks</span>
            </div>
            <span className="app-display text-2xl font-bold text-amber-400">
              {(profile.sparks || 0).toLocaleString()}
            </span>
            <p className="mt-1 text-[11px] text-[var(--c-muted)]">Rewards wallet balance</p>
          </div>

          <div className="app-tile p-5">
            <div className="flex items-center gap-2 text-blue-400 mb-2">
              <Flame className="h-5 w-5" />
              <span className="app-mono text-[11px] font-bold uppercase tracking-wider">Routines</span>
            </div>
            <span className="app-display text-2xl font-bold text-[var(--c-text)]">
              {profile.totalHabits ?? 0}
            </span>
            <p className="mt-1 text-[11px] text-[var(--c-muted)]">Configured habit tracks</p>
          </div>

          <div className="app-tile p-5">
            <div className="flex items-center gap-2 text-[var(--c-accent-text)] mb-2">
              <CheckCircle2 className="h-5 w-5" />
              <span className="app-mono text-[11px] font-bold uppercase tracking-wider app-gradient-text">Check-Ins</span>
            </div>
            <span className="app-display text-2xl font-bold app-gradient-text">
              {profile.totalCheckIns ?? 0}
            </span>
            <p className="mt-1 text-[11px] text-[var(--c-muted)]">Total logged completions</p>
          </div>
        </div>

        {/* UNLOCKED ACHIEVEMENTS */}
        <section className="app-tile p-6 sm:p-8">
          <div className="mb-6 flex items-center justify-between border-b border-[var(--c-border)] pb-4">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-400" />
              <h2 className="app-display text-lg font-bold text-[var(--c-text)]">
                Unlocked Badges &amp; Trophies ({profile.achievementsCount ?? profile.achievements?.length ?? 0})
              </h2>
            </div>
            <span className="app-mono text-xs text-[var(--c-muted)]">Verified on Database</span>
          </div>

          {!profile.achievements || profile.achievements.length === 0 ? (
            <div className="app-inset flex flex-col items-center justify-center py-12 text-center">
              <Trophy className="h-10 w-10 text-[var(--c-faint)] mb-3" />
              <p className="text-sm font-semibold text-[var(--c-muted)]">No badges unlocked yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {profile.achievements.map((ach) => (
                <div
                  key={ach.key}
                  className="app-note items-start gap-4 p-4"
                >
                  <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-[14px] bg-amber-400/12 border border-amber-400/30 text-amber-300">
                    <Award className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-[var(--c-text)] truncate">{ach.title}</h3>
                    <p className="text-xs text-[var(--c-muted)] mt-0.5 line-clamp-2 leading-relaxed">
                      {ach.description}
                    </p>
                    <span className="app-mono inline-block text-[10px] app-gradient-text font-semibold mt-2">
                      Unlocked on{" "}
                      {new Date(ach.unlockedAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
