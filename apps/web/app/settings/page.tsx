'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import { toast } from 'react-hot-toast';
import { 
  Settings, 
  User, 
  Bell, 
  Palette, 
  Shield, 
  Smartphone,
  LogOut,
  ChevronRight,
  Monitor,
  Moon,
  Sun,
  CheckCircle2,
  AlertTriangle,
  Mail,
  Edit3
} from 'lucide-react';
import { useUserSettings, useUpdateSettings, useDeleteAccount } from '@repo/query/users/useUserMutations';
import EditProfileModal from '../../components/edit-profile-modal';

const fontDisplay = { fontFamily: "var(--font-display), ui-sans-serif, system-ui, sans-serif", letterSpacing: "-0.025em" };

const SETTINGS_TABS = [
  { id: 'preferences', label: 'Preferences', icon: Palette, desc: 'Themes & UI' },
  { id: 'notifications', label: 'Notifications', icon: Bell, desc: 'Alerts & Emails' },
  { id: 'privacy', label: 'Privacy & Security', icon: Shield, desc: 'Data control' },
  { id: 'account', label: 'Account Info', icon: User, desc: 'Personal details' },
  { id: 'integrations', label: 'Integrations', icon: Smartphone, desc: 'Connect apps' },
];

export default function SettingsPage() {
  const { data: session } = useSession();
  const userId = (session?.user as any)?.id;

  const { data: dbSettings } = useUserSettings(userId);
  const updateSettingsMutation = useUpdateSettings();
  const deleteAccountMutation = useDeleteAccount();

  const [activeTab, setActiveTab] = useState('preferences');
  const [theme, setTheme] = useState('dark');
  const [dayCutoffHour, setDayCutoffHour] = useState<number>(0);
  const [timezone, setTimezone] = useState<string>('UTC');
  const [streakStyle, setStreakStyle] = useState<string>('flame');
  const [dashboardPrefs, setDashboardPrefs] = useState<{
    showGamificationRow: boolean;
    showHeatmap: boolean;
    showSuggestions: boolean;
    showWeeklyChart: boolean;
  }>({
    showGamificationRow: true,
    showHeatmap: true,
    showSuggestions: true,
    showWeeklyChart: true,
  });
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const detectedTz =
    typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' : 'UTC';
  const TIMEZONE_OPTIONS = Array.from(
    new Set([
      detectedTz,
      'UTC',
      'America/New_York',
      'America/Chicago',
      'America/Los_Angeles',
      'Europe/London',
      'Europe/Berlin',
      'Asia/Kolkata',
      'Asia/Singapore',
      'Asia/Tokyo',
      'Australia/Sydney',
    ])
  );

  // Sync from DB settings
  useEffect(() => {
    if (dbSettings) {
      if (typeof dbSettings.dayCutoffHour === 'number') {
        setDayCutoffHour(dbSettings.dayCutoffHour);
      }
      if (dbSettings.timezone) setTimezone(dbSettings.timezone);
      if (dbSettings.streakStyle) setStreakStyle(dbSettings.streakStyle);
      if (dbSettings.dashboardPrefs) {
        setDashboardPrefs((prev) => ({ ...prev, ...dbSettings.dashboardPrefs }));
      }
    }
  }, [dbSettings]);

  const handleTimezoneChange = (tz: string) => {
    setTimezone(tz);
    if (!userId) return;
    updateSettingsMutation.mutate(
      { userId, data: { timezone: tz } },
      {
        onSuccess: () => toast.success(`Timezone updated to ${tz}`),
        onError: () => toast.error('Failed to update timezone.'),
      }
    );
  };

  const handleStreakStyleChange = (style: string) => {
    setStreakStyle(style);
    if (!userId) return;
    updateSettingsMutation.mutate(
      { userId, data: { streakStyle: style } },
      {
        onSuccess: () => toast.success('Streak display style saved!'),
        onError: () => toast.error('Failed to update streak style.'),
      }
    );
  };

  const handleDashboardPrefToggle = (key: keyof typeof dashboardPrefs) => {
    const next = { ...dashboardPrefs, [key]: !dashboardPrefs[key] };
    setDashboardPrefs(next);
    if (!userId) return;
    updateSettingsMutation.mutate(
      { userId, data: { dashboardPrefs: next } },
      {
        onSuccess: () => toast.success('Dashboard layout preference saved!'),
        onError: () => toast.error('Failed to save dashboard preference.'),
      }
    );
  };

  const handleSignOut = async () => {
    try {
      await signOut({ callbackUrl: '/login', redirect: false });
    } catch (err) {
      console.error('Sign out failed:', err);
    }
    window.location.href = '/login';
  };

  const handleCutoffChange = (hour: number) => {
    setDayCutoffHour(hour);
    if (!userId) return;

    updateSettingsMutation.mutate(
      { userId, data: { dayCutoffHour: hour } },
      {
        onSuccess: () => {
          toast.success('Day reset window updated!');
        },
        onError: () => {
          toast.error('Failed to update day reset window.');
        },
      }
    );
  };

  useEffect(() => {
    const stored = localStorage.getItem('theme');
    if (stored) {
      setTheme(stored);
    }
  }, []);

  const handleThemeChange = (newTheme: string) => {
    setTheme(newTheme);
    if (newTheme === 'dark') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else if (newTheme === 'light') {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    } else if (newTheme === 'system') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      if (isDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      localStorage.removeItem('theme');
    }
  };

  const handleToggleSetting = (field: 'emailStreakReminder' | 'emailWeeklyDigest' | 'isPublicProfile') => {
    if (!userId) return;
    const currentVal = dbSettings ? dbSettings[field] : true;
    const nextVal = !currentVal;

    updateSettingsMutation.mutate(
      { userId, data: { [field]: nextVal } },
      {
        onSuccess: () => {
          toast.success('Setting saved to account!');
        },
        onError: () => {
          toast.error('Failed to save setting.');
        },
      }
    );
  };

  const handleDeleteAccount = () => {
    if (!userId) return;

    deleteAccountMutation.mutate(userId, {
      onSuccess: async () => {
        toast.success('Account deleted successfully.');
        await handleSignOut();
      },
      onError: () => {
        toast.error('Failed to delete account. Please try again.');
      },
    });
  };

  const emailStreakReminder = dbSettings?.emailStreakReminder ?? true;
  const emailWeeklyDigest = dbSettings?.emailWeeklyDigest ?? true;
  const isPublicProfile = dbSettings?.isPublicProfile ?? true;

  return (
    <main className="min-h-screen text-[var(--c-text)] pb-24 relative">
      <div className="mx-auto max-w-6xl space-y-8 px-6 pt-16 pb-10 lg:py-10 relative z-10">
        
        {/* Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center justify-between pb-6 border-b border-[var(--c-border)]">
          <div>
            <p className="app-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--c-faint)]">
              ENVIRONMENT &amp; ACCOUNT
            </p>
            <h1 className="app-display mt-2 text-4xl font-semibold text-[var(--c-text)] sm:text-5xl">
              Settings
            </h1>
            <p className="mt-2 text-[15px] text-[var(--c-muted)] max-w-xl">
              Configure your habit environment, notification schedule, and account preferences.
            </p>
          </div>
        </header>

        {/* Layout Grid */}
        <div className="flex flex-col lg:flex-row gap-8 items-start">
          
          {/* Navigation Sidebar */}
          <div className="w-full lg:w-72 shrink-0 space-y-1.5">
            {SETTINGS_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`group flex items-center justify-between p-3.5 rounded-[16px] border transition-all duration-200 w-full text-left cursor-pointer ${
                    isActive 
                      ? 'border-[#3ae484]/40 bg-[var(--c-surface)] shadow-sm' 
                      : 'border-transparent bg-transparent hover:bg-[var(--c-surface)]/60 hover:border-[var(--c-border)]'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className={`flex items-center justify-center h-9 w-9 rounded-[11px] transition-colors ${
                      isActive 
                        ? 'app-gradient-btn border border-[#3ae484]/60 text-[#07140c]' 
                        : 'bg-[var(--c-inset)] text-[var(--c-muted)] group-hover:text-[var(--c-text)]'
                    }`}>
                      <Icon size={17} />
                    </div>
                    <div>
                      <h4 className={`font-semibold text-sm ${isActive ? 'app-gradient-text' : 'text-[var(--c-muted)] group-hover:text-[var(--c-text)]'}`}>
                        {tab.label}
                      </h4>
                      <p className="text-xs text-[var(--c-faint)]">{tab.desc}</p>
                    </div>
                  </div>
                  
                  <ChevronRight size={16} className={`transition-transform ${isActive ? 'text-[var(--c-accent-text)]' : 'text-[var(--c-faint)] opacity-0 group-hover:opacity-60'}`} />
                </button>
              );
            })}

            <div className="mt-6 pt-5 border-t border-[var(--c-border)]">
              <button 
                onClick={handleSignOut}
                className="group flex items-center gap-3.5 p-3.5 rounded-[16px] border border-transparent hover:border-red-500/25 hover:bg-red-500/8 transition-all w-full cursor-pointer text-red-400"
              >
                <div className="flex items-center justify-center h-9 w-9 rounded-[11px] bg-red-500/10">
                  <LogOut size={17} />
                </div>
                <span className="font-semibold text-sm">Sign Out</span>
              </button>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="flex-1 min-w-0">
            {/* Preferences Tab Content */}
            <div className={`space-y-12 animate-in fade-in slide-in-from-bottom-8 duration-700 ${activeTab !== 'preferences' ? 'hidden' : 'block'}`}>
              
              <div>
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[var(--c-border)]/40">
                  <Palette className="text-[var(--c-accent-text)] opacity-85" size={24} />
                  <h3 className="text-3xl font-semibold text-[var(--c-text)]" style={fontDisplay}>Appearance</h3>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    { id: 'light', icon: Sun, label: 'Light Theme' },
                    { id: 'dark', icon: Moon, label: 'Dark Theme' },
                    { id: 'system', icon: Monitor, label: 'System Sync' }
                  ].map(t => {
                    const isSelected = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => handleThemeChange(t.id)}
                        className={`app-tile group relative flex flex-col justify-between h-36 p-5 cursor-pointer transition-all duration-300 ${
                          isSelected 
                            ? 'border-[#3ae484]/55 -translate-y-0.5' 
                            : ''
                        }`}
                      >
                        <div className="flex justify-between w-full relative z-10">
                          <div className={`p-2.5 rounded-[14px] transition-colors ${isSelected ? 'app-gradient-btn border border-[#3ae484]/60 text-[#07140c]' : 'bg-[var(--c-inset)] text-[var(--c-muted)] border border-[var(--c-border)]'}`}>
                            <t.icon size={20} />
                          </div>
                          
                          <div className={`flex items-center justify-center h-6 w-6 rounded-full border-2 transition-colors ${isSelected ? 'app-gradient-btn border-[#3ae484] text-[#07140c]' : 'border-[var(--c-border-strong)] bg-transparent'}`}>
                             {isSelected && <CheckCircle2 size={14} />}
                          </div>
                        </div>
                        
                        <span className={`app-display text-left font-semibold text-base relative z-10 ${isSelected ? 'app-gradient-text' : 'text-[var(--c-muted)] group-hover:text-[var(--c-text)]'}`}>
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[var(--c-border)]/40">
                  <Settings className="text-[var(--c-accent-text)] opacity-85" size={24} />
                  <h3 className="text-3xl font-semibold text-[var(--c-text)]" style={fontDisplay}>General</h3>
                </div>
                
                <div className="space-y-4">
                  {/* Day Reset Cutoff Window */}
                  <div className="group flex flex-col sm:flex-row sm:items-center justify-between p-6 rounded-[24px] border border-[var(--c-border)]/50 bg-[var(--c-surface)]/50 hover:bg-[var(--c-surface)] transition-all duration-300 gap-6">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h4 className="font-semibold text-lg text-[var(--c-text)]">Day Reset Cutoff Window</h4>
                        <span className="rounded-full border border-[#3ae484]/30 bg-[#3ae484]/12 px-2.5 py-0.5 text-xs font-semibold">
                          <span className="app-gradient-text">Database Persisted</span>
                        </span>
                      </div>
                      <p className="text-sm text-[var(--c-muted)] mt-1 max-w-xl">
                        When does your day end? Habits completed anytime before this hour count towards your daily streak without resetting at midnight.
                      </p>
                    </div>
                    <div className="relative">
                      <select
                        value={dayCutoffHour}
                        onChange={(e) => handleCutoffChange(Number(e.target.value))}
                        disabled={updateSettingsMutation.isPending}
                        className="appearance-none bg-[var(--c-surface-soft)] border border-[var(--c-border)] text-[var(--c-text)] rounded-[16px] pl-5 pr-12 py-3.5 outline-none focus:border-[var(--c-primary)]/50 focus:ring-1 focus:ring-[var(--c-primary)]/50 transition-all min-w-[240px] font-semibold cursor-pointer shadow-sm group-hover:border-[var(--c-border-hover)] disabled:opacity-50"
                      >
                        <option value={0}>12:00 AM (Midnight Standard)</option>
                        <option value={3}>3:00 AM (Night Owl — Recommended)</option>
                        <option value={4}>4:00 AM (Late Shift)</option>
                        <option value={5}>5:00 AM (Early Riser)</option>
                      </select>
                      <ChevronRight size={16} className="absolute right-5 top-1/2 -translate-y-1/2 text-[var(--c-muted)] pointer-events-none rotate-90" />
                    </div>
                  </div>

                  {/* User Timezone */}
                  <div className="group flex flex-col sm:flex-row sm:items-center justify-between p-6 rounded-[24px] border border-[var(--c-border)]/50 bg-[var(--c-surface)]/50 hover:bg-[var(--c-surface)] transition-all duration-300 gap-6">
                    <div>
                      <h4 className="font-semibold text-lg text-[var(--c-text)]">Local Timezone</h4>
                      <p className="text-sm text-[var(--c-muted)] mt-1 max-w-xl">
                        Used to evaluate daily habit boundaries, Streak Shields, and cron reminders in your local time.
                      </p>
                    </div>
                    <div className="relative">
                      <select
                        value={timezone}
                        onChange={(e) => handleTimezoneChange(e.target.value)}
                        disabled={updateSettingsMutation.isPending}
                        className="appearance-none bg-[var(--c-surface-soft)] border border-[var(--c-border)] text-[var(--c-text)] rounded-[16px] pl-5 pr-12 py-3.5 outline-none focus:border-[var(--c-primary)]/50 transition-all min-w-[240px] font-semibold cursor-pointer"
                      >
                        {TIMEZONE_OPTIONS.map((tz) => (
                          <option key={tz} value={tz}>{tz}</option>
                        ))}
                      </select>
                      <ChevronRight size={16} className="absolute right-5 top-1/2 -translate-y-1/2 text-[var(--c-muted)] pointer-events-none rotate-90" />
                    </div>
                  </div>

                  {/* Streak Display Style */}
                  <div className="p-6 rounded-[24px] border border-[var(--c-border)]/50 bg-[var(--c-surface)]/50 space-y-4">
                    <div>
                      <h4 className="font-semibold text-lg text-[var(--c-text)]">Streak Display Style</h4>
                      <p className="text-sm text-[var(--c-muted)] mt-1">Choose how streak counters appear across your Habits and Dashboard cards.</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { id: 'flame', label: 'Flame Classic', preview: '🔥 14d' },
                        { id: 'numeric', label: 'Numeric Box', preview: '14d' },
                        { id: 'minimal', label: 'Minimal Text', preview: '14d streak' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleStreakStyleChange(opt.id)}
                          className={`flex items-center justify-between p-4 rounded-2xl border text-left transition-all ${
                            streakStyle === opt.id
                              ? 'border-[var(--c-primary)] bg-[var(--c-primary)]/10 text-[var(--c-text)]'
                              : 'border-[var(--c-border)] bg-[var(--c-surface-soft)] text-[var(--c-muted)] hover:text-[var(--c-text)]'
                          }`}
                        >
                          <span className="text-sm font-semibold">{opt.label}</span>
                          <span className="app-mono text-xs px-2 py-0.5 rounded-full bg-[var(--c-surface)] border border-[var(--c-border)]">
                            {opt.preview}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Dashboard Customization Preferences */}
                  <div className="p-6 rounded-[24px] border border-[var(--c-border)]/50 bg-[var(--c-surface)]/50 space-y-4">
                    <div>
                      <h4 className="font-semibold text-lg text-[var(--c-text)]">Dashboard Widgets</h4>
                      <p className="text-sm text-[var(--c-muted)] mt-1">Customize which modules appear on your daily Dashboard command center.</p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        { key: 'showGamificationRow' as const, label: 'XP, Shields & Challenge Cards' },
                        { key: 'showHeatmap' as const, label: '18-Week Contribution Heatmap' },
                        { key: 'showSuggestions' as const, label: 'Suggested Starter Habits' },
                        { key: 'showWeeklyChart' as const, label: 'Weekly Progress Chart' },
                      ].map((item) => (
                        <div key={item.key} className="flex items-center justify-between rounded-2xl border border-[var(--c-border)]/50 bg-[var(--c-surface)] px-4 py-3">
                          <span className="text-sm font-medium text-[var(--c-text)]">{item.label}</span>
                          <ToggleSwitch
                            active={dashboardPrefs[item.key]}
                            onChange={() => handleDashboardPrefToggle(item.key)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

            </div>

            {/* Notifications Tab Content */}
            <div className={`space-y-12 animate-in fade-in slide-in-from-bottom-8 duration-700 ${activeTab !== 'notifications' ? 'hidden' : 'block'}`}>
              <div>
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[var(--c-border)]/40">
                  <Bell className="text-[var(--c-primary)] opacity-80" size={24} />
                  <h3 className="text-3xl font-semibold text-[var(--c-text)]" style={fontDisplay}>Notifications</h3>
                </div>
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-6 rounded-[24px] border border-[var(--c-border)]/50 bg-[var(--c-surface)] hover:border-[var(--c-border)] transition-all duration-300">
                    <div>
                      <h4 className="font-semibold text-lg text-[var(--c-text)]">Streak Warning Reminders</h4>
                      <p className="text-sm text-[var(--c-muted)] mt-1">Receive automated email alerts before your streak resets.</p>
                    </div>
                    <ToggleSwitch 
                      active={emailStreakReminder} 
                      onChange={() => handleToggleSetting('emailStreakReminder')} 
                    />
                  </div>
                  
                  <div className="flex items-center justify-between p-6 rounded-[24px] border border-[var(--c-border)]/50 bg-[var(--c-surface)] hover:border-[var(--c-border)] transition-all duration-300">
                    <div>
                      <h4 className="font-semibold text-lg text-[var(--c-text)]">Weekly Progress Digest</h4>
                      <p className="text-sm text-[var(--c-muted)] mt-1">Get an analytical compounding summary of your week sent to your email.</p>
                    </div>
                    <ToggleSwitch 
                      active={emailWeeklyDigest} 
                      onChange={() => handleToggleSetting('emailWeeklyDigest')} 
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Privacy Tab Content */}
            <div className={`space-y-12 animate-in fade-in slide-in-from-bottom-8 duration-700 ${activeTab !== 'privacy' ? 'hidden' : 'block'}`}>
              <div>
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[var(--c-border)]/40">
                  <Shield className="text-[var(--c-primary)] opacity-80" size={24} />
                  <h3 className="text-3xl font-semibold text-[var(--c-text)]" style={fontDisplay}>Privacy Controls</h3>
                </div>
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-6 rounded-[24px] border border-[var(--c-border)]/50 bg-[var(--c-surface)] hover:border-[var(--c-border)] transition-all duration-300">
                    <div>
                      <h4 className="font-semibold text-lg text-[var(--c-text)]">Public Profile & Sharing</h4>
                      <p className="text-sm text-[var(--c-muted)] mt-1">Allow peers and friends to view your public profile, badges, and streaks.</p>
                    </div>
                    <ToggleSwitch 
                      active={isPublicProfile} 
                      onChange={() => handleToggleSetting('isPublicProfile')} 
                    />
                  </div>
                </div>
              </div>
              
              <div>
                 <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[var(--c-border)]/40">
                   <AlertTriangle className="text-[#EF4444] opacity-80" size={24} />
                   <h3 className="text-3xl font-semibold text-[var(--c-text)]" style={fontDisplay}>Danger Zone</h3>
                 </div>
                 
                 <div className="p-8 rounded-[28px] border-2 border-[#EF4444]/20 bg-[#EF4444]/5 relative overflow-hidden">
                   <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                     <div>
                       <h4 className="font-bold text-xl text-[#EF4444]">Delete Account</h4>
                       <p className="text-[var(--c-muted)] mt-2 font-medium max-w-md">
                         Permanently remove your account, habits, streaks, and transaction ledger. This action cannot be undone.
                       </p>
                     </div>
                     <button 
                       onClick={() => setDeleteConfirmOpen(true)}
                       className="px-6 py-3.5 rounded-[16px] bg-[#EF4444]/10 text-[#EF4444] font-bold shadow-sm hover:bg-[#EF4444] hover:text-white transition-all duration-300 shrink-0 border border-[#EF4444]/20 hover:border-[#EF4444]"
                     >
                       Delete my account
                     </button>
                   </div>
                 </div>
              </div>
            </div>

            {/* Account Info Tab */}
            {activeTab === 'account' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[var(--c-border)]/40">
                  <User className="text-[var(--c-accent-text)] opacity-85" size={24} />
                  <h3 className="text-3xl font-semibold text-[var(--c-text)]" style={fontDisplay}>Account Information</h3>
                </div>

                <div className="p-8 rounded-[28px] border border-[var(--c-border)]/60 bg-[var(--c-surface)] space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-[var(--c-border)]/40 gap-4">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--c-muted)]">Full Name</span>
                      <p className="text-xl font-bold text-[var(--c-text)] mt-1">{session?.user?.name || 'Habit Explorer'}</p>
                    </div>
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--c-muted)]">Membership Plan</span>
                      <div className="mt-1 flex items-center gap-3">
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#3ae484]/12 border border-[#3ae484]/35">
                          <span className="app-gradient-text">{((session?.user as any)?.plan || 'STARTER')} PLAN</span>
                        </span>
                        {((session?.user as any)?.plan || 'STARTER') !== 'ELITE' && (
                          <Link href="/pricing" className="text-xs font-bold app-gradient-text hover:underline flex items-center gap-1">
                            Upgrade Plan &rarr;
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-[var(--c-border)]/40 gap-4">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--c-muted)]">Email Address</span>
                      <p className="text-lg font-medium text-[var(--c-text)] mt-1 flex items-center gap-2">
                        <Mail size={16} className="text-[var(--c-muted)]" />
                        {session?.user?.email || 'explorer@compound.app'}
                      </p>
                    </div>
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[var(--c-muted)]">Account ID</span>
                      <p className="text-xs font-mono text-[var(--c-muted)] mt-1">{(session?.user as any)?.id || 'local-session'}</p>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => setEditProfileOpen(true)}
                      className="app-btn app-btn-primary flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs shadow-sm"
                    >
                      <Edit3 size={14} /> Edit Profile & Password
                    </button>

                    <button
                      onClick={handleSignOut}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500 hover:text-white border border-red-500/20 text-red-500 font-bold text-xs transition-all duration-300 cursor-pointer"
                    >
                      <LogOut size={14} /> Sign Out
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Integrations Tab */}
            {activeTab === 'integrations' && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
                <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[var(--c-border)]/40">
                  <Smartphone className="text-[var(--c-accent-text)] opacity-85" size={24} />
                  <h3 className="text-3xl font-semibold text-[var(--c-text)]" style={fontDisplay}>Integrations & Sync</h3>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between p-6 rounded-[24px] border border-[var(--c-border)]/50 bg-[var(--c-surface)]">
                    <div>
                      <h4 className="font-semibold text-lg text-[var(--c-text)]">Google Calendar Sync</h4>
                      <p className="text-sm text-[var(--c-muted)] mt-1">Sync daily habit completion blocks into Google Calendar.</p>
                    </div>
                    <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[var(--c-surface-soft)] text-[var(--c-muted)] border border-[var(--c-border)]">Active via Sync API</span>
                  </div>

                  <div className="flex items-center justify-between p-6 rounded-[24px] border border-[var(--c-border)]/50 bg-[var(--c-surface)]">
                    <div>
                      <h4 className="font-semibold text-lg text-[var(--c-text)]">Data Export (JSON / CSV)</h4>
                      <p className="text-sm text-[var(--c-muted)] mt-1">Export your complete habit logging history anytime.</p>
                    </div>
                    <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-[#3ae484]/12 border border-[#3ae484]/25"><span className="app-gradient-text">Available in Habits &gt; Settings</span></span>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      </div>

      {/* Edit Profile Modal */}
      <EditProfileModal
        isOpen={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
      />

      {/* Delete Account Confirmation Modal */}
      {deleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-in fade-in duration-200">
          <div className="max-w-md w-full rounded-3xl border border-red-500/30 bg-[var(--c-surface)] p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-red-500 mb-3">
              <AlertTriangle size={24} />
              <h3 className="text-xl font-bold text-[var(--c-text)]" style={fontDisplay}>
                Confirm Account Deletion
              </h3>
            </div>
            <p className="text-sm text-[var(--c-muted)] leading-relaxed">
              Are you absolutely sure you want to delete your account? All habits, streaks, power-ups, achievements, and transaction history will be permanently erased.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--c-muted)] hover:text-[var(--c-text)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleteAccountMutation.isPending}
                className="px-5 py-2.5 rounded-xl bg-red-600 text-white font-bold text-xs hover:bg-red-700 active:scale-95 transition-all shadow-md"
              >
                {deleteAccountMutation.isPending ? 'Deleting...' : 'Yes, Delete My Account'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function ToggleSwitch({ active, onChange }: { active: boolean, onChange: () => void }) {
  return (
    <button 
      onClick={onChange}
      className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors duration-300 ease-in-out focus:outline-none border cursor-pointer ${
        active ? 'app-gradient-btn border-[#3ae484]' : 'bg-[var(--c-inset)] border-[var(--c-border-strong)]'
      }`}
    >
      <span
        className={`inline-block h-6 w-6 transform rounded-full shadow-md transition-all duration-300 ease-in-out ${
          active ? 'translate-x-[26px] bg-[#07140c]' : 'translate-x-1 bg-[var(--c-muted)] opacity-70'
        }`}
      />
    </button>
  );
}
