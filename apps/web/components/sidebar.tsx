'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Target,
  BarChart2,
  Award,
  Swords,
  Trophy,
  Settings,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  LogOut,
  User,
  BadgeCheck,
  Zap,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { signOut, useSession } from 'next-auth/react';

const navItems = [
  { id: 'dashboard', label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { id: 'habits', label: 'Habits', href: '/habits', icon: Target },
  { id: 'analytics', label: 'Analytics', href: '/analytics', icon: BarChart2 },
  { id: 'achievements', label: 'Achievements', href: '/achievements', icon: Award },
  { id: 'challenges', label: 'Challenges', href: '/challenges', icon: Swords },
  { id: 'leaderboard', label: 'Leaderboard', href: '/leaderboard', icon: Trophy },
  { id: 'profile', label: 'Profile', href: '/profile', icon: User },
  { id: 'settings', label: 'Settings', href: '/settings', icon: Settings },
  { id: 'pricing', label: 'Pricing', href: '/pricing', icon: CreditCard },
];

export function AppSidebar({
  isCollapsed,
  setIsCollapsed,
}: {
  isCollapsed: boolean;
  setIsCollapsed: (val: boolean) => void;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: session } = useSession();
  const [isVerifying, setIsVerifying] = useState(false);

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

  // Close mobile menu when pathname changes
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const userPlan = ((session?.user as any)?.plan || 'STARTER') as string;

  return (
    <>
      {/* MOBILE HEADER BUTTON */}
      <div className="fixed top-4 left-4 z-50 lg:hidden">
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--c-border-strong)] bg-[var(--c-surface)] text-[var(--c-text)] shadow-lg backdrop-blur-md transition hover:border-[var(--c-border-hover)]"
          aria-label="Toggle Navigation"
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {/* MOBILE BACKDROP */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 flex flex-col border-r border-[var(--c-border)] bg-[var(--c-bg)]/95 backdrop-blur-xl transition-all duration-300 ease-in-out ${
          isCollapsed ? 'w-20' : 'w-64'
        } ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* DESKTOP COLLAPSE BUTTON */}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="hidden lg:flex absolute -right-3.5 top-5 z-50 h-7 w-7 items-center justify-center rounded-full border border-[var(--c-border-strong)] bg-[var(--c-surface)] text-[var(--c-muted)] shadow-md transition-all hover:border-[var(--c-primary)] hover:text-[var(--c-accent-text)] hover:scale-105 cursor-pointer"
          aria-label={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>

        {/* LOGO AREA */}
        <div
          className={`flex h-[72px] items-center border-b border-[var(--c-border)] px-4 transition-all ${
            isCollapsed ? 'justify-center' : 'px-5'
          }`}
        >
          <Link
            href="/"
            className="group inline-flex items-center gap-2.5 overflow-hidden rounded-xl py-1.5 transition-opacity"
            aria-label="Habitly home"
          >
            <div className="relative h-9 w-9 flex-none transition-transform duration-300 group-hover:scale-105">
              <Image
                src="/habitly-mark.png"
                alt="Habitly Mark"
                width={64}
                height={64}
                className="app-flame h-full w-full object-contain"
                data-lit="true"
                priority
              />
            </div>
            {!isCollapsed && (
              <Image
                src="/habitly-wordmark.png"
                alt="Habitly"
                width={126}
                height={28}
                className="h-6 w-auto object-contain brightness-[0.12] dark:brightness-100 transition-opacity duration-200 group-hover:opacity-90"
                priority
              />
            )}
          </Link>
        </div>

        {/* NAVIGATION LINKS */}
        <nav className="no-scrollbar flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {!isCollapsed && (
            <p className="app-mono px-3 pb-2 text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--c-faint)]">
              Workspace
            </p>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname?.startsWith(item.href);

            return (
              <Link
                key={item.id}
                href={item.href}
                className={`group relative flex items-center rounded-[14px] border text-[14px] transition-all duration-200 ${
                  isCollapsed
                    ? 'mx-auto h-11 w-11 justify-center'
                    : 'gap-3 px-3.5 py-2.5'
                } ${
                  isActive
                    ? 'border-[#16a34a]/30 bg-gradient-to-r from-[#65c914]/12 via-[#16a34a]/12 to-[#0d9466]/12 font-semibold shadow-xs dark:border-[#3ae484]/35 dark:from-[#b4ff3a]/12 dark:via-[#3ae484]/12 dark:to-[#14b87e]/12'
                    : 'border-transparent text-[var(--c-muted)] hover:border-[var(--c-border)] hover:bg-[var(--c-surface)] hover:text-[var(--c-text)]'
                }`}
                title={isCollapsed ? item.label : undefined}
              >
                <Icon
                  size={18}
                  strokeWidth={isActive ? 2.25 : 1.9}
                  className={`flex-none transition-transform duration-200 group-hover:scale-105 ${
                    isActive
                      ? 'text-[var(--c-accent-text)]'
                      : 'text-[var(--c-muted)] group-hover:text-[var(--c-text)]'
                  }`}
                />
                {!isCollapsed && (
                  <span className={`truncate ${isActive ? 'app-gradient-text' : ''}`}>{item.label}</span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* SUBSCRIPTION PLAN CARD */}
        {!isCollapsed && (
          <Link
            href="/pricing"
            className="app-cta mx-3 mb-3 block rounded-[20px] p-4 text-[var(--c-text)] transition-all hover:border-[var(--c-border-hover)] group"
          >
            <div className="flex items-center justify-between gap-2 mb-2 relative z-10">
              <div className="flex items-center gap-2 font-semibold text-[13px] text-[var(--c-text)]">
                <Zap
                  size={15}
                  className="text-[var(--c-accent-text)] fill-[var(--c-accent-text)]"
                />
                <span className="app-display">Your Plan</span>
              </div>
              <span className="app-mono rounded-full border border-[#3ae484]/35 bg-[#3ae484]/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                <span className="app-gradient-text">{userPlan}</span>
              </span>
            </div>

            <p className="text-[12px] text-[var(--c-muted)] leading-relaxed relative z-10">
              Active on <strong className="text-[var(--c-text)] font-medium capitalize">{userPlan.toLowerCase()}</strong>.{' '}
              {userPlan === 'STARTER' ? (
                <span className="app-gradient-text font-medium group-hover:underline">
                  Upgrade &rarr;
                </span>
              ) : (
                <span>All perks active.</span>
              )}
            </p>
          </Link>
        )}

        {/* BOTTOM USER PROFILE */}
        <div
          className={`border-t border-[var(--c-border)] p-3 ${
            isCollapsed ? 'flex flex-col items-center gap-2.5' : ''
          }`}
        >
          {isCollapsed ? (
            <>
              <Link
                href="/profile"
                className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-[var(--c-border)] bg-[var(--c-surface)] text-[var(--c-accent-text)] transition-colors hover:border-[var(--c-border-hover)]"
                title={session?.user?.name || 'Profile'}
              >
                <User size={18} />
              </Link>
              <button
                onClick={handleSignOut}
                className="flex h-10 w-10 items-center justify-center rounded-[12px] border border-transparent text-[var(--c-muted)] hover:border-red-500/25 hover:bg-red-500/10 hover:text-red-400 transition-all cursor-pointer"
                title="Sign Out"
              >
                <LogOut size={17} />
              </button>
            </>
          ) : (
            <div className="app-inset flex items-center justify-between p-2.5 transition-colors hover:border-[var(--c-border-strong)]">
              <Link href="/profile" className="flex items-center gap-2.5 overflow-hidden min-w-0 flex-1">
                <div className="flex h-9 w-9 flex-none items-center justify-center rounded-[11px] border border-[var(--c-border-strong)] bg-[var(--c-surface)] text-[var(--c-accent-text)]">
                  <User size={17} />
                </div>
                <div className="min-w-0 truncate">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[13px] font-semibold text-[var(--c-text)] truncate">
                      {session?.user?.name || 'Explorer'}
                    </p>
                    {(session?.user as any)?.emailVerified ? (
                      <span title="Verified" className="inline-flex items-center">
                        <BadgeCheck size={14} className="text-[var(--c-emerald)] flex-none" />
                      </span>
                    ) : null}
                  </div>
                  {!(session?.user as any)?.emailVerified ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        handleVerify();
                      }}
                      disabled={isVerifying}
                      className="text-[11px] font-medium text-amber-400 hover:text-amber-300 truncate transition-colors block cursor-pointer"
                    >
                      {isVerifying ? 'Sending...' : 'Verify email'}
                    </button>
                  ) : (
                    <p className="text-[11px] text-[var(--c-faint)] truncate">View profile</p>
                  )}
                </div>
              </Link>

              <button
                onClick={handleSignOut}
                className="p-2 text-[var(--c-muted)] hover:text-red-400 transition-all rounded-[10px] hover:bg-red-500/10 cursor-pointer flex-none"
                title="Sign Out"
              >
                <LogOut size={16} />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
