import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  PurchaseItemDto,
  UseShieldDto,
  ActivateBoostDto,
  ClaimChallengeDto,
  RecoverStreakDto,
} from '@repo/api';
import {
  addDaysToDateKey,
  dateKeyToWeekdayIndex,
  diffDateKeysInDays,
  mondayDateKeyFor,
  resolveTargetDateKey,
  safeTimeZone,
  toLogicalDateKey,
} from '../common/date.utils';

export interface StoreCatalogItem {
  itemType: string;
  name: string;
  description: string;
  cost: number;
  category: 'powerup' | 'theme';
  themeId?: string;
  themeColor?: string;
  consumable: boolean;
  minPlan: 'STARTER' | 'PRO' | 'ELITE';
  boostMultiplier?: number;
  boostDurationHours?: number;
}

export const STORE_ITEMS: Record<string, StoreCatalogItem> = {
  STREAK_SHIELD: {
    itemType: 'STREAK_SHIELD',
    name: 'Streak Shield',
    description: 'Protects one active habit streak when you miss a scheduled day.',
    cost: 100,
    category: 'powerup',
    consumable: true,
    minPlan: 'STARTER',
  },
  STREAK_FREEZE: {
    itemType: 'STREAK_FREEZE',
    name: 'Streak Freeze',
    description: 'Freezes all habit streaks in place for 24 hours without breaking chains.',
    cost: 75,
    category: 'powerup',
    consumable: true,
    minPlan: 'STARTER',
  },
  XP_BOOST: {
    itemType: 'XP_BOOST',
    name: 'XP Boost (+50%)',
    description: 'Boosts all habit completion XP by 1.5x for 48 hours after activation.',
    cost: 90,
    category: 'powerup',
    consumable: true,
    minPlan: 'STARTER',
    boostMultiplier: 1.5,
    boostDurationHours: 48,
  },
  DOUBLE_XP: {
    itemType: 'DOUBLE_XP',
    name: 'Double XP 24h Boost',
    description: 'Doubles all XP earned from habit check-ins (2x XP) for 24 hours.',
    cost: 150,
    category: 'powerup',
    consumable: true,
    minPlan: 'STARTER',
    boostMultiplier: 2,
    boostDurationHours: 24,
  },
  STREAK_RECOVERY: {
    itemType: 'STREAK_RECOVERY',
    name: 'Streak Recovery Kit',
    description: 'Repair a broken streak up to 14 days back and restore chain continuity.',
    cost: 200,
    category: 'powerup',
    consumable: true,
    minPlan: 'STARTER',
  },
  ELITE_AURA: {
    itemType: 'ELITE_AURA',
    name: 'Elite Aura Boost (Beta)',
    description: 'Exclusive early-access 3x XP boost for 24 hours for Elite members.',
    cost: 0,
    category: 'powerup',
    consumable: true,
    minPlan: 'ELITE',
    boostMultiplier: 3,
    boostDurationHours: 24,
  },
  THEME_BLUE: {
    itemType: 'THEME_BLUE',
    name: 'Ocean Theme',
    description: 'Unlock cool cobalt-ocean accents across your workspace.',
    cost: 50,
    category: 'theme',
    themeId: 'blue',
    themeColor: '59, 130, 246',
    consumable: false,
    minPlan: 'STARTER',
  },
  THEME_PURPLE: {
    itemType: 'THEME_PURPLE',
    name: 'Amethyst Theme',
    description: 'Unlock royal amethyst accents across your workspace.',
    cost: 100,
    category: 'theme',
    themeId: 'purple',
    themeColor: '168, 85, 247',
    consumable: false,
    minPlan: 'STARTER',
  },
  THEME_ROSE: {
    itemType: 'THEME_ROSE',
    name: 'Rose Theme',
    description: 'Unlock crimson rose accents across your workspace.',
    cost: 150,
    category: 'theme',
    themeId: 'rose',
    themeColor: '244, 63, 94',
    consumable: false,
    minPlan: 'STARTER',
  },
  THEME_GOLD: {
    itemType: 'THEME_GOLD',
    name: 'Obsidian Gold Theme',
    description: 'Custom solar gold palette (Free with Elite, or unlock with Sparks).',
    cost: 250,
    category: 'theme',
    themeId: 'gold',
    themeColor: '245, 158, 11',
    consumable: false,
    minPlan: 'STARTER',
  },
};

export interface AchievementStats {
  totalLogs: number;
  maxStreak: number;
  level: number;
  shieldsUsed: number;
  maxDailyCompletions: number;
  consecutivePerfectDays: number;
  totalPerfectDays: number;
}

export const SYSTEM_ACHIEVEMENTS = [
  {
    key: 'FIRST_HABIT',
    title: 'Bronze Pioneer',
    description: 'Complete your first habit in the platform.',
    category: 'Milestones',
    rarity: 'Common',
    xpReward: 50,
    sparksReward: 25,
    icon: 'Trophy',
    color: '#CD7F32',
    check: (s: AchievementStats) => s.totalLogs >= 1,
    getProgress: (s: AchievementStats) => `${Math.min(1, s.totalLogs)} / 1`,
  },
  {
    key: 'STREAK_7',
    title: 'Silver Streak',
    description: 'Maintain a 7-day streak on any habit.',
    category: 'Streaks',
    rarity: 'Uncommon',
    xpReward: 100,
    sparksReward: 50,
    icon: 'Medal',
    color: '#C0C0C0',
    check: (s: AchievementStats) => s.maxStreak >= 7,
    getProgress: (s: AchievementStats) => `${Math.min(7, s.maxStreak)} / 7 days`,
  },
  {
    key: 'FIVE_IN_ONE_DAY',
    title: 'Daily Powerhouse',
    description: 'Complete at least 5 habit check-ins in a single day.',
    category: 'Daily',
    rarity: 'Uncommon',
    xpReward: 125,
    sparksReward: 75,
    icon: 'Zap',
    color: '#F59E0B',
    check: (s: AchievementStats) => s.maxDailyCompletions >= 5,
    getProgress: (s: AchievementStats) => `${Math.min(5, s.maxDailyCompletions)} / 5 today`,
  },
  {
    key: 'PERFECT_WEEK',
    title: 'Perfect Week',
    description: 'Complete every scheduled habit for 7 consecutive days.',
    category: 'Consistency',
    rarity: 'Rare',
    xpReward: 250,
    sparksReward: 150,
    icon: 'CheckCircle2',
    color: '#22C55E',
    check: (s: AchievementStats) => s.consecutivePerfectDays >= 7,
    getProgress: (s: AchievementStats) => `${Math.min(7, s.consecutivePerfectDays)} / 7 days`,
  },
  {
    key: 'STREAK_30',
    title: 'Gold Standard',
    description: 'Reach a 30-day streak of compounding habits.',
    category: 'Streaks',
    rarity: 'Rare',
    xpReward: 250,
    sparksReward: 100,
    icon: 'Trophy',
    color: '#FFD700',
    check: (s: AchievementStats) => s.maxStreak >= 30,
    getProgress: (s: AchievementStats) => `${Math.min(30, s.maxStreak)} / 30 days`,
  },
  {
    key: 'PERFECT_MONTH',
    title: 'Consistency King',
    description: 'Achieve 30 perfect days across all active scheduled habits.',
    category: 'Consistency',
    rarity: 'Epic',
    xpReward: 600,
    sparksReward: 350,
    icon: 'Crown',
    color: '#10B981',
    check: (s: AchievementStats) => s.consecutivePerfectDays >= 30 || s.totalPerfectDays >= 30,
    getProgress: (s: AchievementStats) => `${Math.min(30, Math.max(s.consecutivePerfectDays, s.totalPerfectDays))} / 30 days`,
  },
  {
    key: 'CENTURION_100',
    title: 'Centurion Master',
    description: 'Log 100 total habit check-ins in your journey.',
    category: 'Volume',
    rarity: 'Epic',
    xpReward: 500,
    sparksReward: 250,
    icon: 'Star',
    color: '#A855F7',
    check: (s: AchievementStats) => s.totalLogs >= 100,
    getProgress: (s: AchievementStats) => `${Math.min(100, s.totalLogs)} / 100`,
  },
  {
    key: 'LEVEL_5',
    title: 'Ascending Habitier',
    description: 'Advance your player progression to Level 5.',
    category: 'Level',
    rarity: 'Uncommon',
    xpReward: 100,
    sparksReward: 50,
    icon: 'Zap',
    color: '#3B82F6',
    check: (s: AchievementStats) => s.level >= 5,
    getProgress: (s: AchievementStats) => `${Math.min(5, s.level)} / 5`,
  },
  {
    key: 'LEVEL_10',
    title: 'Elite Architect',
    description: 'Reach Level 10 through relentless discipline.',
    category: 'Level',
    rarity: 'Legendary',
    xpReward: 500,
    sparksReward: 250,
    icon: 'Crown',
    color: '#EC4899',
    check: (s: AchievementStats) => s.level >= 10,
    getProgress: (s: AchievementStats) => `${Math.min(10, s.level)} / 10`,
  },
  {
    key: 'SHIELD_PROTECTOR',
    title: 'Aegis Defender',
    description: 'Protect a habit streak using a Streak Shield or Freeze.',
    category: 'Shields',
    rarity: 'Common',
    xpReward: 50,
    sparksReward: 25,
    icon: 'Shield',
    color: '#38BDF8',
    check: (s: AchievementStats) => s.shieldsUsed >= 1,
    getProgress: (s: AchievementStats) => `${Math.min(1, s.shieldsUsed)} / 1`,
  },
  {
    key: 'STREAK_100',
    title: 'Diamond Legacy',
    description: 'Achieve a legendary 100-day streak.',
    category: 'Streaks',
    rarity: 'Mythic',
    xpReward: 1500,
    sparksReward: 1000,
    icon: 'Sparkles',
    color: '#06B6D4',
    check: (s: AchievementStats) => s.maxStreak >= 100,
    getProgress: (s: AchievementStats) => `${Math.min(100, s.maxStreak)} / 100 days`,
  },
];

export interface ChallengeStats {
  maxStreak: number;
  totalLogs: number;
  consecutivePerfectDays: number;
  communityTotalLogs: number;
}

export const SYSTEM_CHALLENGES = [
  {
    key: 'SPRINT_7',
    title: '7-Day Momentum Sprint',
    description: 'Complete a habit for 7 consecutive days without breaking your chain.',
    target: 7,
    sparksReward: 500,
    xpReward: 200,
    rewardPowerUp: null as null | { itemType: string; quantity: number; label: string },
    duration: '7 Days',
    difficulty: 'Medium',
    icon: 'Flame',
    color: '#F59E0B',
    isCollective: false,
    calcProgress: (stats: ChallengeStats) => Math.min(7, stats.maxStreak),
  },
  {
    key: 'PERFECT_WEEK_CHALLENGE',
    title: 'Perfect Week Protocol',
    description: 'Complete 100% of all your scheduled habits for 7 consecutive days.',
    target: 7,
    sparksReward: 350,
    xpReward: 300,
    rewardPowerUp: { itemType: 'STREAK_SHIELD', quantity: 1, label: '+1 Streak Shield' },
    duration: '7 Perfect Days',
    difficulty: 'Hard',
    icon: 'CheckCircle2',
    color: '#22C55E',
    isCollective: false,
    calcProgress: (stats: ChallengeStats) => Math.min(7, stats.consecutivePerfectDays),
  },
  {
    key: 'CONSISTENCY_30',
    title: '30-Day Consistency Challenge',
    description: 'Build an unbroken streak of at least 30 consecutive compounding days.',
    target: 30,
    sparksReward: 1500,
    xpReward: 750,
    rewardPowerUp: { itemType: 'DOUBLE_XP', quantity: 1, label: '+1 Double XP Boost' },
    duration: '30 Days',
    difficulty: 'Hard',
    icon: 'Shield',
    color: '#3B82F6',
    isCollective: false,
    calcProgress: (stats: ChallengeStats) => Math.min(30, stats.maxStreak),
  },
  {
    key: 'CENTURION_100',
    title: 'Centurion Milestone',
    description: 'Log 100 total habit completion sessions across your active routines.',
    target: 100,
    sparksReward: 1000,
    xpReward: 500,
    rewardPowerUp: null as null | { itemType: string; quantity: number; label: string },
    duration: '100 Sessions',
    difficulty: 'Hard',
    icon: 'Target',
    color: '#EC4899',
    isCollective: false,
    calcProgress: (stats: ChallengeStats) => Math.min(100, stats.totalLogs),
  },
  {
    key: 'COMMUNITY_COLLECTIVE',
    title: 'Global Community Momentum',
    description: 'Team up with all Compound builders worldwide to hit 100 collective habit completions! Complete at least 1 check-in to qualify.',
    target: 100,
    sparksReward: 750,
    xpReward: 350,
    rewardPowerUp: { itemType: 'XP_BOOST', quantity: 1, label: '+1 XP Boost' },
    duration: 'Community Quest',
    difficulty: 'Legendary',
    icon: 'Users',
    color: '#10B981',
    isCollective: true,
    calcProgress: (stats: ChallengeStats) => Math.min(100, stats.communityTotalLogs),
  },
];

@Injectable()
export class GamificationService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly REWARDS = {
    HABIT_COMPLETION_XP: 10,
    HABIT_COMPLETION_SPARKS: 5,
  };

  private readonly STREAK_MILESTONES = [
    { days: 7, xp: 50, sparks: 25 },
    { days: 14, xp: 100, sparks: 50 },
    { days: 30, xp: 250, sparks: 100 },
    { days: 50, xp: 400, sparks: 200 },
    { days: 100, xp: 1000, sparks: 500 },
    { days: 365, xp: 3650, sparks: 2000 },
  ];

  calculateLevel(totalXp: number): number {
    return Math.max(1, Math.floor(1 + Math.sqrt(Math.max(0, totalXp) / 100)));
  }

  private async getUserTimeContext(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        plan: true,
        dayCutoffHour: true,
        settings: { select: { timezone: true } },
      },
    });
    return {
      plan: user?.plan || 'STARTER',
      dayCutoffHour: user?.dayCutoffHour ?? 0,
      timeZone: safeTimeZone(user?.settings?.timezone),
    };
  }

  private async createNotificationSafe(
    txOrPrisma: Pick<PrismaService, 'notification'>,
    data: {
      userId: string;
      type: string;
      title: string;
      body: string;
      deduplicationKey?: string;
    },
  ) {
    if (data.deduplicationKey) {
      const existing = await txOrPrisma.notification.findFirst({
        where: { userId: data.userId, deduplicationKey: data.deduplicationKey },
      });
      if (existing) return null;
    }

    return txOrPrisma.notification.create({
      data: {
        userId: data.userId,
        type: data.type,
        title: data.title,
        body: data.body,
        deduplicationKey: data.deduplicationKey,
      },
    });
  }

  calculateStreakForHabit(
    logs: { completedAt: Date; value?: number }[],
    shields: { missedDate: Date | null; relatedHabitId?: string | null }[],
    habitId: string,
    mode: string = 'daily',
    days: number[] = [],
    perWeek: number = 3,
    target: number = 1,
    timeZone: string = 'UTC',
    dayCutoffHour: number = 0,
  ): number {
    const completedDateKeys = new Set<string>();
    for (const l of logs) {
      if ((l.value ?? 1) >= target) {
        completedDateKeys.add(toLogicalDateKey(l.completedAt, timeZone, dayCutoffHour));
      }
    }

    const shieldedDateKeys = new Set<string>();
    for (const s of shields) {
      if (!s.missedDate) continue;
      if (s.relatedHabitId && s.relatedHabitId !== habitId) continue;
      shieldedDateKeys.add(toLogicalDateKey(s.missedDate, timeZone, dayCutoffHour));
    }

    const isDateKeyActive = (dateKey: string): boolean =>
      completedDateKeys.has(dateKey) || shieldedDateKeys.has(dateKey);

    const todayKey = toLogicalDateKey(new Date(), timeZone, dayCutoffHour);

    if (mode === 'flex') {
      let weeksStreak = 0;
      const mondayThisWeek = mondayDateKeyFor(todayKey, 0);
      let thisWeekCount = 0;
      for (let i = 0; i < 7; i++) {
        if (isDateKeyActive(addDaysToDateKey(mondayThisWeek, i))) thisWeekCount++;
      }
      if (thisWeekCount >= perWeek) weeksStreak++;

      for (let w = 1; w < 52; w++) {
        let count = 0;
        const mon = mondayDateKeyFor(todayKey, -w);
        for (let i = 0; i < 7; i++) {
          if (isDateKeyActive(addDaysToDateKey(mon, i))) count++;
        }
        if (count >= perWeek) weeksStreak++;
        else break;
      }
      return weeksStreak;
    }

    if (mode === 'days' && Array.isArray(days) && days.length > 0) {
      let cursor = todayKey;
      const todayWeekday = dateKeyToWeekdayIndex(cursor);
      if (days.includes(todayWeekday) && !isDateKeyActive(cursor)) {
        cursor = addDaysToDateKey(cursor, -1);
      } else if (!days.includes(todayWeekday)) {
        cursor = addDaysToDateKey(cursor, -1);
      }

      let n = 0;
      let safety = 0;
      while (safety < 366) {
        safety++;
        const dayIdx = dateKeyToWeekdayIndex(cursor);
        if (days.includes(dayIdx)) {
          if (isDateKeyActive(cursor)) n++;
          else break;
        }
        cursor = addDaysToDateKey(cursor, -1);
      }
      return n;
    }

    let cursor = todayKey;
    if (!isDateKeyActive(cursor)) {
      cursor = addDaysToDateKey(cursor, -1);
    }

    let n = 0;
    while (isDateKeyActive(cursor) && n < 366) {
      n++;
      cursor = addDaysToDateKey(cursor, -1);
    }
    return n;
  }

  private async computeUserHabitStats(userId: string) {
    const { dayCutoffHour, timeZone } = await this.getUserTimeContext(userId);
    const [userHabits, shields, summary, communityTotalLogs] = await Promise.all([
      this.prisma.habit.findMany({
        where: { userId, archived: false },
        include: { logs: true },
      }),
      this.prisma.powerUpUsage.findMany({ where: { userId } }),
      this.prisma.userGamification.findUnique({ where: { userId } }),
      this.prisma.habitLog.count(),
    ]);

    const totalLogs = userHabits.reduce((acc, h) => acc + (h.logs?.length || 0), 0);
    let maxStreak = 0;
    const dailyCompletions = new Map<string, number>();

    const habitCompletedSets = userHabits.map((h) => {
      const s = this.calculateStreakForHabit(
        h.logs,
        shields,
        h.id,
        h.mode,
        h.days,
        h.perWeek,
        h.target,
        timeZone,
        dayCutoffHour,
      );
      if (s > maxStreak) maxStreak = s;

      const completedSet = new Set<string>();
      for (const l of h.logs) {
        if ((l.value ?? 1) >= (h.target || 1)) {
          const dk = toLogicalDateKey(l.completedAt, timeZone, dayCutoffHour);
          completedSet.add(dk);
          dailyCompletions.set(dk, (dailyCompletions.get(dk) || 0) + 1);
        }
      }
      for (const sh of shields) {
        if (sh.missedDate && (!sh.relatedHabitId || sh.relatedHabitId === h.id)) {
          completedSet.add(toLogicalDateKey(sh.missedDate, timeZone, dayCutoffHour));
        }
      }
      return {
        habit: h,
        createdKey: toLogicalDateKey(h.createdAt, timeZone, dayCutoffHour),
        activeKeys: completedSet,
      };
    });

    let maxDailyCompletions = 0;
    dailyCompletions.forEach((count) => {
      if (count > maxDailyCompletions) maxDailyCompletions = count;
    });

    const todayKey = toLogicalDateKey(new Date(), timeZone, dayCutoffHour);
    const isDayPerfect = (dateKey: string): boolean => {
      const weekdayIdx = dateKeyToWeekdayIndex(dateKey);
      const dueHabits = habitCompletedSets.filter(({ habit, createdKey }) => {
        if (createdKey > dateKey) return false;
        if (habit.mode === 'days' && habit.days?.length) {
          return habit.days.includes(weekdayIdx);
        }
        if (habit.mode === 'flex') return false;
        return true;
      });
      if (dueHabits.length === 0) return false;
      return dueHabits.every(({ activeKeys }) => activeKeys.has(dateKey));
    };

    let consecutivePerfectDays = 0;
    let totalPerfectDays = 0;
    let streakBroken = false;

    for (let i = 0; i < 60; i++) {
      const dk = addDaysToDateKey(todayKey, -i);
      const perfect = isDayPerfect(dk);
      if (perfect) totalPerfectDays++;

      if (!streakBroken) {
        if (perfect) {
          consecutivePerfectDays++;
        } else if (i === 0) {
          // Today isn't finished yet; streak can still continue from yesterday
          continue;
        } else {
          streakBroken = true;
        }
      }
    }

    return {
      totalLogs,
      maxStreak,
      level: summary?.level || 1,
      shieldsUsed: shields.length,
      maxDailyCompletions,
      consecutivePerfectDays,
      totalPerfectDays,
      communityTotalLogs,
    };
  }

  getStoreItems(userPlan: string = 'STARTER') {
    return Object.values(STORE_ITEMS).map((item) => {
      const effectiveCost =
        userPlan === 'ELITE' && item.category === 'theme' ? 0 : item.cost;
      const lockedByPlan =
        item.minPlan === 'ELITE' && userPlan !== 'ELITE'
          ? 'ELITE'
          : item.minPlan === 'PRO' && userPlan === 'STARTER'
            ? 'PRO'
            : null;
      return {
        ...item,
        effectiveCost,
        lockedByPlan,
      };
    });
  }

  async getSummary(userId: string) {
    let summary = await this.prisma.userGamification.findUnique({
      where: { userId },
    });

    if (!summary) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!user) {
        return {
          totalXp: 0,
          level: 1,
          sparksBalance: 150,
          shields: 0,
          unreadNotifications: 0,
          isBoostActive: false,
          boostMultiplier: 1,
          boostExpiresAt: null,
        };
      }

      summary = await this.prisma.userGamification.create({
        data: {
          userId,
          totalXp: 0,
          level: 1,
          sparksBalance: 150,
          boostMultiplier: 1,
          boostExpiresAt: null,
        },
      });
    }

    const shields = await this.prisma.powerUpInventory.findUnique({
      where: { userId_powerUpType: { userId, powerUpType: 'STREAK_SHIELD' } },
    });

    const unreadNotifications = await this.prisma.notification.count({
      where: { userId, readAt: null },
    });

    const now = new Date();
    const isBoostActive = Boolean(summary.boostExpiresAt && new Date(summary.boostExpiresAt) > now);

    return {
      ...summary,
      shields: shields?.quantity || 0,
      unreadNotifications,
      isBoostActive,
      boostMultiplier: isBoostActive ? summary.boostMultiplier : 1,
    };
  }

  async awardHabitCompletion(userId: string, habitId: string, logId: string) {
    const idempotencyKey = `log_${logId}`;

    const existing = await this.prisma.gamificationLedger.findFirst({
      where: { userId, sourceId: idempotencyKey, type: 'EARN' },
    });
    if (existing) return;

    let current = await this.prisma.userGamification.findUnique({ where: { userId } });
    if (!current) {
      current = await this.prisma.userGamification.create({
        data: { userId, totalXp: 0, level: 1, sparksBalance: 150 },
      });
    }

    const now = new Date();
    const isBoostActive = Boolean(current.boostExpiresAt && new Date(current.boostExpiresAt) > now);
    const multiplier = isBoostActive ? Number(current.boostMultiplier || 2) : 1;
    const baseHabitXp = this.REWARDS.HABIT_COMPLETION_XP;
    const finalHabitXp = Math.round(baseHabitXp * multiplier);
    const sparksGained = this.REWARDS.HABIT_COMPLETION_SPARKS;

    const newXp = current.totalXp + finalHabitXp;
    const newLevel = this.calculateLevel(newXp);

    await this.prisma.$transaction(async (tx) => {
      await tx.userGamification.update({
        where: { userId },
        data: {
          totalXp: newXp,
          level: newLevel,
          sparksBalance: { increment: sparksGained },
        },
      });
      await tx.gamificationLedger.create({
        data: {
          userId,
          type: 'EARN',
          amount: sparksGained,
          sourceType: isBoostActive ? 'HABIT_COMPLETION_BOOSTED' : 'HABIT_COMPLETION',
          sourceId: idempotencyKey,
          metadata: { habitId, xpGained: finalHabitXp, multiplier },
        },
      });
    });

    if (newLevel > current.level) {
      await this.createNotificationSafe(this.prisma, {
        userId,
        type: 'LEVEL_UP',
        title: `Level Up! Reached Level ${newLevel}`,
        body: `Congratulations! Your daily compounding effort elevated you to Player Level ${newLevel}!`,
        deduplicationKey: `level_up_${newLevel}`,
      });
    }

    await this.evaluateStreakMilestones(userId, habitId);
    await this.checkAndUnlockAchievements(userId);
    await this.updateChallengesProgress(userId);
  }

  async revokeHabitCompletion(userId: string, habitId: string, logId: string) {
    const earnKey = `log_${logId}`;
    const revokeKey = `revoke_log_${logId}`;

    const earned = await this.prisma.gamificationLedger.findFirst({
      where: { userId, sourceId: earnKey, type: 'EARN' },
    });
    if (!earned) return;

    const alreadyRevoked = await this.prisma.gamificationLedger.findFirst({
      where: { userId, sourceId: revokeKey, type: 'REVOKE' },
    });
    if (alreadyRevoked) return;

    const current = await this.prisma.userGamification.findUnique({ where: { userId } });
    if (!current) return;

    const meta = earned.metadata as any;
    const xpToDeduct = meta?.xpGained || this.REWARDS.HABIT_COMPLETION_XP;
    const sparksDeducted = Math.min(current.sparksBalance, earned.amount || this.REWARDS.HABIT_COMPLETION_SPARKS);
    const newXp = Math.max(0, current.totalXp - xpToDeduct);
    const newLevel = this.calculateLevel(newXp);

    await this.prisma.$transaction(async (tx) => {
      await tx.userGamification.update({
        where: { userId },
        data: {
          totalXp: newXp,
          level: newLevel,
          sparksBalance: { decrement: sparksDeducted },
        },
      });
      await tx.gamificationLedger.create({
        data: {
          userId,
          type: 'REVOKE',
          amount: sparksDeducted,
          sourceType: 'HABIT_UNCOMPLETION',
          sourceId: revokeKey,
          metadata: { habitId, xpLost: xpToDeduct },
        },
      });
    });
  }

  async evaluateStreakMilestones(userId: string, habitId: string) {
    const habit = await this.prisma.habit.findUnique({
      where: { id: habitId },
      include: {
        logs: { orderBy: { completedAt: 'desc' } },
      },
    });
    if (!habit) return;

    const { dayCutoffHour, timeZone } = await this.getUserTimeContext(userId);
    const shields = await this.prisma.powerUpUsage.findMany({ where: { userId } });

    const streak = this.calculateStreakForHabit(
      habit.logs,
      shields,
      habitId,
      habit.mode,
      habit.days,
      habit.perWeek,
      habit.target,
      timeZone,
      dayCutoffHour,
    );

    // For flex mode, streak is counted in weeks (approx 7 days per week)
    const effectiveDays = habit.mode === 'flex' ? streak * 7 : streak;

    for (const milestone of this.STREAK_MILESTONES) {
      if (effectiveDays >= milestone.days) {
        const milestoneKey = `milestone_${userId}_${habitId}_${milestone.days}`;
        const alreadyAwarded = await this.prisma.gamificationLedger.findFirst({
          where: { userId, sourceId: milestoneKey },
        });

        if (!alreadyAwarded) {
          const profile = await this.prisma.userGamification.findUnique({ where: { userId } });
          const updatedXp = (profile?.totalXp || 0) + milestone.xp;
          const updatedLevel = this.calculateLevel(updatedXp);

          await this.prisma.$transaction(async (tx) => {
            await tx.userGamification.update({
              where: { userId },
              data: {
                totalXp: updatedXp,
                level: updatedLevel,
                sparksBalance: { increment: milestone.sparks },
              },
            });
            await tx.gamificationLedger.create({
              data: {
                userId,
                type: 'EARN',
                amount: milestone.sparks,
                sourceType: 'STREAK_MILESTONE',
                sourceId: milestoneKey,
                metadata: {
                  habitId,
                  milestoneDays: milestone.days,
                  xpGained: milestone.xp,
                  habitTitle: habit.title,
                },
              },
            });
          });

          await this.createNotificationSafe(this.prisma, {
            userId,
            type: 'STREAK_MILESTONE',
            title: `${milestone.days}-Day Streak Milestone! 🔥`,
            body: `Incredible dedication! You reached a ${milestone.days}-day milestone on "${habit.title}". +${milestone.xp} XP & +${milestone.sparks} Sparks awarded!`,
            deduplicationKey: milestoneKey,
          });
        }
      }
    }
  }

  async checkAndUnlockAchievements(userId: string) {
    const stats = await this.computeUserHabitStats(userId);

    for (const ach of SYSTEM_ACHIEVEMENTS) {
      if (ach.check(stats)) {
        const existing = await this.prisma.userAchievement.findUnique({
          where: { userId_achievementKey: { userId, achievementKey: ach.key } },
        });

        if (!existing) {
          const currentProfile = await this.prisma.userGamification.findUnique({ where: { userId } });
          const newXp = (currentProfile?.totalXp || 0) + ach.xpReward;
          const newLevel = this.calculateLevel(newXp);
          const dedupKey = `achievement_${userId}_${ach.key}`;

          await this.prisma.$transaction(async (tx) => {
            await tx.userAchievement.create({
              data: {
                userId,
                achievementKey: ach.key,
                title: ach.title,
                description: ach.description,
                xpReward: ach.xpReward,
                sparksReward: ach.sparksReward,
              },
            });
            await tx.userGamification.update({
              where: { userId },
              data: {
                totalXp: newXp,
                level: newLevel,
                sparksBalance: { increment: ach.sparksReward },
              },
            });
            await tx.gamificationLedger.create({
              data: {
                userId,
                type: 'EARN',
                amount: ach.sparksReward,
                sourceType: 'ACHIEVEMENT_UNLOCK',
                sourceId: dedupKey,
                metadata: {
                  achievementKey: ach.key,
                  achievementTitle: ach.title,
                  xpGained: ach.xpReward,
                },
              },
            });
          });

          await this.createNotificationSafe(this.prisma, {
            userId,
            type: 'ACHIEVEMENT_UNLOCKED',
            title: `Achievement Unlocked: ${ach.title}! 🏆`,
            body: `You unlocked "${ach.title}" — ${ach.description} +${ach.xpReward} XP & +${ach.sparksReward} Sparks claimed!`,
            deduplicationKey: dedupKey,
          });
        }
      }
    }
  }

  async getAchievements(userId: string) {
    const [unlocked, stats] = await Promise.all([
      this.prisma.userAchievement.findMany({ where: { userId } }),
      this.computeUserHabitStats(userId),
    ]);
    const unlockedMap = new Map(unlocked.map((u) => [u.achievementKey, u]));

    return SYSTEM_ACHIEVEMENTS.map((ach) => {
      const u = unlockedMap.get(ach.key);
      const isUnlocked = Boolean(u);
      return {
        key: ach.key,
        title: ach.title,
        description: ach.description,
        category: ach.category,
        rarity: ach.rarity,
        icon: ach.icon,
        color: ach.color,
        xpReward: ach.xpReward,
        sparksReward: ach.sparksReward,
        isUnlocked,
        unlockedAt: u ? u.unlockedAt.toISOString() : null,
        progress: ach.getProgress(stats),
      };
    });
  }

  async updateChallengesProgress(userId: string) {
    const stats = await this.computeUserHabitStats(userId);

    for (const ch of SYSTEM_CHALLENGES) {
      const progress = ch.calcProgress(stats);
      const isCompleted = ch.isCollective
        ? progress >= ch.target && stats.totalLogs >= 1
        : progress >= ch.target;

      await this.prisma.userChallenge.upsert({
        where: { userId_challengeKey: { userId, challengeKey: ch.key } },
        create: {
          userId,
          challengeKey: ch.key,
          title: ch.title,
          progress,
          target: ch.target,
          sparksReward: ch.sparksReward,
          xpReward: ch.xpReward,
          isCompleted,
          completedAt: isCompleted ? new Date() : null,
        },
        update: {
          progress,
          isCompleted,
          completedAt: isCompleted ? new Date() : undefined,
        },
      });
    }
  }

  async getChallenges(userId: string) {
    const [stats, claimed, totalParticipants] = await Promise.all([
      this.computeUserHabitStats(userId),
      this.prisma.userChallenge.findMany({ where: { userId } }),
      this.prisma.user.count({ where: { habits: { some: {} } } }),
    ]);

    const claimedMap = new Map(claimed.map((c) => [c.challengeKey, c]));

    return SYSTEM_CHALLENGES.map((ch) => {
      const userCh = claimedMap.get(ch.key);
      const progress = ch.calcProgress(stats);
      const isCompleted = ch.isCollective
        ? progress >= ch.target && stats.totalLogs >= 1
        : progress >= ch.target;
      const isClaimed = userCh?.isClaimed ?? false;
      const claimedAt = userCh?.claimedAt ? userCh.claimedAt.toISOString() : null;

      return {
        key: ch.key,
        title: ch.title,
        description: ch.description,
        target: ch.target,
        progress,
        duration: ch.duration,
        difficulty: ch.difficulty,
        icon: ch.icon,
        color: ch.color,
        sparksReward: ch.sparksReward,
        xpReward: ch.xpReward,
        rewardPowerUp: ch.rewardPowerUp?.label || null,
        isCollective: ch.isCollective,
        userContribution: ch.isCollective ? stats.totalLogs : undefined,
        participantsCount: ch.isCollective ? Math.max(1, totalParticipants) : undefined,
        isCompleted,
        isClaimed,
        claimedAt,
      };
    });
  }

  async claimChallenge(dto: ClaimChallengeDto) {
    const userId = dto.userId!;
    const { challengeKey } = dto;

    const challengeDef = SYSTEM_CHALLENGES.find((c) => c.key === challengeKey);
    if (!challengeDef) {
      throw new BadRequestException('Challenge not found.');
    }

    const existingClaim = await this.prisma.userChallenge.findUnique({
      where: { userId_challengeKey: { userId, challengeKey } },
    });
    if (existingClaim?.isClaimed) {
      throw new BadRequestException('This challenge reward has already been claimed.');
    }

    const stats = await this.computeUserHabitStats(userId);
    const progress = challengeDef.calcProgress(stats);
    const eligible = challengeDef.isCollective
      ? progress >= challengeDef.target && stats.totalLogs >= 1
      : progress >= challengeDef.target;

    if (!eligible) {
      throw new BadRequestException(
        `Challenge requirements not yet met (${progress}/${challengeDef.target}).`,
      );
    }

    const currentProfile = await this.prisma.userGamification.findUnique({ where: { userId } });
    const newXp = (currentProfile?.totalXp || 0) + challengeDef.xpReward;
    const newLevel = this.calculateLevel(newXp);
    const now = new Date();
    const dedupKey = `challenge_${userId}_${challengeKey}`;

    await this.prisma.$transaction(async (tx) => {
      await tx.userChallenge.upsert({
        where: { userId_challengeKey: { userId, challengeKey } },
        create: {
          userId,
          challengeKey,
          title: challengeDef.title,
          progress,
          target: challengeDef.target,
          sparksReward: challengeDef.sparksReward,
          xpReward: challengeDef.xpReward,
          isCompleted: true,
          completedAt: now,
          isClaimed: true,
          claimedAt: now,
        },
        update: {
          isCompleted: true,
          completedAt: now,
          isClaimed: true,
          claimedAt: now,
        },
      });
      await tx.userGamification.update({
        where: { userId },
        data: {
          totalXp: newXp,
          level: newLevel,
          sparksBalance: { increment: challengeDef.sparksReward },
        },
      });
      await tx.gamificationLedger.create({
        data: {
          userId,
          type: 'EARN',
          amount: challengeDef.sparksReward,
          sourceType: 'CHALLENGE_REWARD',
          sourceId: dedupKey,
          metadata: {
            challengeKey,
            challengeTitle: challengeDef.title,
            xpGained: challengeDef.xpReward,
            powerUpGranted: challengeDef.rewardPowerUp?.itemType || null,
          },
        },
      });

      if (challengeDef.rewardPowerUp) {
        await tx.powerUpInventory.upsert({
          where: {
            userId_powerUpType: {
              userId,
              powerUpType: challengeDef.rewardPowerUp.itemType,
            },
          },
          create: {
            userId,
            powerUpType: challengeDef.rewardPowerUp.itemType,
            quantity: challengeDef.rewardPowerUp.quantity,
          },
          update: {
            quantity: { increment: challengeDef.rewardPowerUp.quantity },
          },
        });
      }
    });

    await this.createNotificationSafe(this.prisma, {
      userId,
      type: 'CHALLENGE_CLAIMED',
      title: `Challenge Completed: ${challengeDef.title}! ⚔️`,
      body: `Claimed +${challengeDef.sparksReward} Sparks, +${challengeDef.xpReward} XP${
        challengeDef.rewardPowerUp ? ` & ${challengeDef.rewardPowerUp.label}` : ''
      } for completing ${challengeDef.title}!`,
      deduplicationKey: dedupKey,
    });

    // Level ups from challenge rewards may unlock LEVEL_5 / LEVEL_10 achievements
    await this.checkAndUnlockAchievements(userId);

    const updatedSummary = await this.getSummary(userId);
    return {
      success: true,
      message: `Claimed +${challengeDef.sparksReward} Sparks, +${challengeDef.xpReward} XP${
        challengeDef.rewardPowerUp ? ` & ${challengeDef.rewardPowerUp.label}` : ''
      }!`,
      summary: updatedSummary,
    };
  }

  async purchaseItem(dto: PurchaseItemDto) {
    const userId = dto.userId!;
    const item = STORE_ITEMS[dto.itemType];
    if (!item) {
      throw new BadRequestException(`Unknown store item "${dto.itemType}".`);
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { plan: true },
    });
    const plan = user?.plan || 'STARTER';

    if (item.minPlan === 'ELITE' && plan !== 'ELITE') {
      throw new ForbiddenException(`${item.name} is an exclusive Elite tier benefit.`);
    }
    if (item.minPlan === 'PRO' && plan === 'STARTER') {
      throw new ForbiddenException(`${item.name} requires a Pro or Elite plan.`);
    }

    // Server-authoritative cost calculation (Elite gets custom themes free)
    const authoritativeCost = plan === 'ELITE' && item.category === 'theme' ? 0 : item.cost;

    if (!item.consumable) {
      const existingOwned = await this.prisma.powerUpInventory.findUnique({
        where: { userId_powerUpType: { userId, powerUpType: item.itemType } },
      });
      if (existingOwned && existingOwned.quantity > 0) {
        throw new BadRequestException(`You already own ${item.name}.`);
      }
    }

    const purchaseId = `purchase_${item.itemType}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    await this.prisma.$transaction(async (tx) => {
      if (authoritativeCost > 0) {
        // Atomic debit prevents race-condition double spend / negative balance
        const debitResult = await tx.userGamification.updateMany({
          where: { userId, sparksBalance: { gte: authoritativeCost } },
          data: { sparksBalance: { decrement: authoritativeCost } },
        });
        if (debitResult.count === 0) {
          throw new BadRequestException('Insufficient Sparks balance to complete this purchase.');
        }
      } else {
        const existingProfile = await tx.userGamification.findUnique({ where: { userId } });
        if (!existingProfile) {
          await tx.userGamification.create({
            data: { userId, totalXp: 0, level: 1, sparksBalance: 150 },
          });
        }
      }

      await tx.powerUpInventory.upsert({
        where: { userId_powerUpType: { userId, powerUpType: item.itemType } },
        create: { userId, powerUpType: item.itemType, quantity: 1 },
        update: item.consumable ? { quantity: { increment: 1 } } : { quantity: 1 },
      });

      await tx.gamificationLedger.create({
        data: {
          userId,
          type: 'SPEND',
          amount: authoritativeCost,
          sourceType: 'STORE_PURCHASE',
          sourceId: purchaseId,
          metadata: { itemType: item.itemType, itemName: item.name },
        },
      });
    });

    const updated = await this.getSummary(userId);
    return {
      success: true,
      message:
        authoritativeCost === 0
          ? `${item.name} unlocked!`
          : `Purchased ${item.name} for ${authoritativeCost} Sparks!`,
      summary: updated,
    };
  }

  async activateBoost(dto: ActivateBoostDto) {
    const userId = dto.userId!;
    const { powerUpType } = dto;

    const item = STORE_ITEMS[powerUpType];
    if (!item || !item.boostMultiplier || !item.boostDurationHours) {
      throw new BadRequestException(`"${powerUpType}" is not a valid XP Boost power-up.`);
    }

    const multiplier = item.boostMultiplier;
    const durationHours = item.boostDurationHours;
    const expiresAt = new Date(Date.now() + durationHours * 3600 * 1000);
    const idempotencyKey = `boost_${userId}_${Date.now()}`;

    await this.prisma.$transaction(async (tx) => {
      const consumed = await tx.powerUpInventory.updateMany({
        where: { userId, powerUpType, quantity: { gte: 1 } },
        data: { quantity: { decrement: 1 } },
      });
      if (consumed.count === 0) {
        throw new BadRequestException(`You do not have any ${item.name} power-ups available in inventory.`);
      }

      await tx.userGamification.update({
        where: { userId },
        data: {
          boostMultiplier: multiplier,
          boostExpiresAt: expiresAt,
        },
      });

      await tx.powerUpUsage.create({
        data: {
          userId,
          powerUpType,
          idempotencyKey,
        },
      });

      await tx.gamificationLedger.create({
        data: {
          userId,
          type: 'CONSUME',
          amount: 1,
          sourceType: 'POWER_UP_USAGE',
          sourceId: idempotencyKey,
          metadata: {
            powerUpType,
            multiplier,
            durationHours,
            expiresAt: expiresAt.toISOString(),
          },
        },
      });
    });

    await this.createNotificationSafe(this.prisma, {
      userId,
      type: 'BOOST_ACTIVATED',
      title: `${item.name} Activated! ⚡`,
      body: `${item.name} (${multiplier}x XP) is active for the next ${durationHours} hours!`,
    });

    const summary = await this.getSummary(userId);
    return {
      success: true,
      message: `${item.name} activated for ${durationHours} hours!`,
      summary,
    };
  }

  private async applyStreakProtection(
    userId: string,
    mode: 'SHIELD' | 'FREEZE' | 'RECOVERY',
    missedDateStr: string,
    habitId?: string,
    explicitItemType?: string,
  ) {
    const { dayCutoffHour, timeZone } = await this.getUserTimeContext(userId);
    const todayKey = toLogicalDateKey(new Date(), timeZone, dayCutoffHour);

    let targetDateKey: string;
    try {
      targetDateKey = resolveTargetDateKey(missedDateStr, timeZone, dayCutoffHour);
    } catch {
      throw new BadRequestException('Invalid target date provided.');
    }

    const daysAgo = diffDateKeysInDays(todayKey, targetDateKey);
    if (daysAgo < 0) {
      throw new BadRequestException('Cannot apply streak protection to future dates.');
    }

    if (mode === 'SHIELD' && daysAgo > 7) {
      throw new BadRequestException('Streak Shields can only protect missed days within the last 7 days.');
    }
    if (mode === 'RECOVERY' && (daysAgo < 1 || daysAgo > 14)) {
      throw new BadRequestException('Streak Recovery restores broken streaks from 1 to 14 days ago.');
    }
    if (mode === 'FREEZE' && daysAgo > 1) {
      throw new BadRequestException('Streak Freeze can only be activated for today or yesterday.');
    }

    let allowedTypes: string[];
    if (mode === 'FREEZE') {
      allowedTypes = ['STREAK_FREEZE'];
    } else if (mode === 'RECOVERY') {
      allowedTypes = explicitItemType ? [explicitItemType] : ['STREAK_RECOVERY', 'STREAK_SHIELD'];
    } else {
      allowedTypes = explicitItemType ? [explicitItemType] : ['STREAK_SHIELD'];
    }

    if (mode === 'RECOVERY' && !habitId) {
      throw new BadRequestException('A habitId is required for Streak Recovery.');
    }

    // Verify habit ownership, schedule, and non-completion on target date
    if (habitId && mode !== 'FREEZE') {
      const habit = await this.prisma.habit.findUnique({
        where: { id: habitId },
        include: { logs: true },
      });
      if (!habit) {
        throw new NotFoundException('Habit not found.');
      }
      if (habit.userId !== userId) {
        throw new ForbiddenException('You do not own this habit.');
      }

      if (habit.mode === 'days' && habit.days?.length) {
        const weekdayIdx = dateKeyToWeekdayIndex(targetDateKey);
        if (!habit.days.includes(weekdayIdx)) {
          throw new BadRequestException(`"${habit.title}" was not scheduled on ${targetDateKey}.`);
        }
      }

      const alreadyCompleted = habit.logs.some(
        (l) =>
          (l.value ?? 1) >= (habit.target || 1) &&
          toLogicalDateKey(l.completedAt, timeZone, dayCutoffHour) === targetDateKey,
      );
      if (alreadyCompleted) {
        throw new BadRequestException(`"${habit.title}" was already completed on ${targetDateKey}.`);
      }
    }

    // Prevent double-consuming protection for the same habit/date (including freeze/recovery overlap)
    const existingUsages = await this.prisma.powerUpUsage.findMany({
      where: {
        userId,
        powerUpType: { in: ['STREAK_SHIELD', 'STREAK_FREEZE', 'STREAK_RECOVERY'] },
      },
    });

    const targetHabitFilter = mode === 'FREEZE' ? null : (habitId || null);
    const conflict = existingUsages.find((u) => {
      if (!u.missedDate) return false;
      const uKey = toLogicalDateKey(u.missedDate, timeZone, dayCutoffHour);
      if (uKey !== targetDateKey) return false;
      if (targetHabitFilter === null) return u.relatedHabitId === null;
      return u.relatedHabitId === null || u.relatedHabitId === targetHabitFilter;
    });

    if (conflict) {
      throw new BadRequestException(`Date ${targetDateKey} is already protected.`);
    }

    const inventory = await this.prisma.powerUpInventory.findFirst({
      where: {
        userId,
        powerUpType: { in: allowedTypes },
        quantity: { gt: 0 },
      },
    });

    if (!inventory) {
      const label =
        mode === 'FREEZE'
          ? 'Streak Freezes'
          : mode === 'RECOVERY'
            ? 'Streak Recovery Kits or Shields'
            : 'Streak Shields';
      throw new BadRequestException(`You do not have any ${label} available in inventory.`);
    }

    const targetUtcNoon = new Date(`${targetDateKey}T12:00:00.000Z`);
    const unifiedKey = `protect_${userId}_${targetHabitFilter || 'global'}_${targetDateKey}`;
    const storedType = mode === 'FREEZE' ? 'STREAK_FREEZE' : mode === 'RECOVERY' ? 'STREAK_RECOVERY' : 'STREAK_SHIELD';

    await this.prisma.$transaction(async (tx) => {
      const dec = await tx.powerUpInventory.updateMany({
        where: { id: inventory.id, quantity: { gte: 1 } },
        data: { quantity: { decrement: 1 } },
      });
      if (dec.count === 0) {
        throw new BadRequestException('Insufficient inventory to apply streak protection.');
      }

      await tx.powerUpUsage.create({
        data: {
          userId,
          powerUpType: storedType,
          relatedHabitId: targetHabitFilter,
          missedDate: targetUtcNoon,
          idempotencyKey: unifiedKey,
        },
      });

      await tx.gamificationLedger.create({
        data: {
          userId,
          type: 'CONSUME',
          amount: 1,
          sourceType: 'POWER_UP_USAGE',
          sourceId: unifiedKey,
          metadata: {
            habitId: targetHabitFilter || 'global',
            missedDate: targetDateKey,
            usedItem: storedType,
            inventoryConsumed: inventory.powerUpType,
          },
        },
      });
    });

    await this.createNotificationSafe(this.prisma, {
      userId,
      type: mode === 'FREEZE' ? 'FREEZE_USED' : mode === 'RECOVERY' ? 'STREAK_RECOVERED' : 'SHIELD_USED',
      title:
        mode === 'FREEZE'
          ? 'Streak Freeze Activated ❄️'
          : mode === 'RECOVERY'
            ? 'Streak Restored! 🛡️'
            : 'Streak Shield Activated 🛡️',
      body:
        mode === 'FREEZE'
          ? `All habit streaks have been frozen for 24 hours on ${targetDateKey}!`
          : `Your streak for ${targetDateKey} has been protected!`,
      deduplicationKey: unifiedKey,
    });

    await this.checkAndUnlockAchievements(userId);
    const updated = await this.getSummary(userId);

    return {
      success: true,
      message:
        mode === 'FREEZE'
          ? 'Streak Freeze successfully activated! All streaks frozen for 24 hours.'
          : mode === 'RECOVERY'
            ? `Streak for ${targetDateKey} successfully restored!`
            : 'Streak Shield successfully activated! Your streak is protected.',
      summary: updated,
    };
  }

  async useStreakShield(dto: UseShieldDto) {
    const userId = dto.userId!;
    const mode = dto.itemType === 'STREAK_FREEZE' ? 'FREEZE' : 'SHIELD';
    return this.applyStreakProtection(userId, mode, dto.missedDate, dto.habitId, dto.itemType);
  }

  async autoProtectStreaks(userId: string) {
    const inventory = await this.prisma.powerUpInventory.findFirst({
      where: {
        userId,
        powerUpType: { in: ['STREAK_SHIELD', 'STREAK_FREEZE'] },
        quantity: { gt: 0 },
      },
    });

    if (!inventory) {
      return { success: true, protected: false, count: 0, message: 'No shields in inventory' };
    }

    const { dayCutoffHour, timeZone } = await this.getUserTimeContext(userId);
    const yesterdayKey = addDaysToDateKey(
      toLogicalDateKey(new Date(), timeZone, dayCutoffHour),
      -1,
    );
    const yesterdayWeekday = dateKeyToWeekdayIndex(yesterdayKey);

    const [habits, shields] = await Promise.all([
      this.prisma.habit.findMany({
        where: { userId, archived: false },
        include: { logs: true },
      }),
      this.prisma.powerUpUsage.findMany({ where: { userId } }),
    ]);

    let protectedCount = 0;
    for (const habit of habits) {
      if (habit.mode === 'days' && habit.days?.length && !habit.days.includes(yesterdayWeekday)) {
        continue;
      }

      const hasLogYesterday = habit.logs.some(
        (l) =>
          (l.value ?? 1) >= (habit.target || 1) &&
          toLogicalDateKey(l.completedAt, timeZone, dayCutoffHour) === yesterdayKey,
      );

      const hasShieldYesterday = shields.some((s) => {
        if (!s.missedDate) return false;
        if (s.relatedHabitId && s.relatedHabitId !== habit.id) return false;
        return toLogicalDateKey(s.missedDate, timeZone, dayCutoffHour) === yesterdayKey;
      });

      if (!hasLogYesterday && !hasShieldYesterday) {
        const streak = this.calculateStreakForHabit(
          habit.logs,
          shields,
          habit.id,
          habit.mode,
          habit.days,
          habit.perWeek,
          habit.target,
          timeZone,
          dayCutoffHour,
        );

        if (streak >= 2) {
          await this.useStreakShield({
            userId,
            habitId: inventory.powerUpType === 'STREAK_FREEZE' ? undefined : habit.id,
            missedDate: yesterdayKey,
            itemType: inventory.powerUpType,
          });
          protectedCount++;
          break;
        }
      }
    }

    return { success: true, protected: protectedCount > 0, count: protectedCount };
  }

  async recoverStreak(dto: RecoverStreakDto) {
    return this.applyStreakProtection(dto.userId!, 'RECOVERY', dto.missedDate, dto.habitId);
  }

  async getShieldUsages(userId: string) {
    return this.prisma.powerUpUsage.findMany({
      where: { userId, powerUpType: { in: ['STREAK_SHIELD', 'STREAK_FREEZE', 'STREAK_RECOVERY'] } },
      orderBy: { missedDate: 'desc' },
    });
  }

  async getInventory(userId: string) {
    return this.prisma.powerUpInventory.findMany({
      where: { userId },
      orderBy: { powerUpType: 'asc' },
    });
  }

  async getLedger(userId: string, page: number = 1, limit: number = 50) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));
    const skip = (safePage - 1) * safeLimit;

    const [entries, total] = await Promise.all([
      this.prisma.gamificationLedger.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: safeLimit,
        skip,
      }),
      this.prisma.gamificationLedger.count({
        where: { userId },
      }),
    ]);

    return {
      entries,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.ceil(total / safeLimit),
    };
  }

  async getLeaderboard(currentUserId?: string, metric: string = 'xp') {
    const now = new Date();
    const utcDay = now.getUTCDay();
    const mondayDiff = utcDay === 0 ? -6 : 1 - utcDay;
    const weekStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + mondayDiff, 0, 0, 0, 0),
    );
    const nextWeekReset = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);

    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
    const nextMonthReset = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0));

    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const thirtyDaysAgoKey = addDaysToDateKey(toLogicalDateKey(now, 'UTC', 0), -29);

    const [gamifications, weeklyLedgerRecords, monthlyLedgerRecords, last24hLedger, friendships, completedChallenges] =
      await Promise.all([
        this.prisma.userGamification.findMany({
          take: 100,
          orderBy: [{ totalXp: 'desc' }, { sparksBalance: 'desc' }],
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
                plan: true,
                dayCutoffHour: true,
                settings: { select: { timezone: true, isPublicProfile: true } },
                habits: {
                  where: { archived: false },
                  select: {
                    id: true,
                    mode: true,
                    days: true,
                    perWeek: true,
                    target: true,
                    createdAt: true,
                    logs: {
                      select: { completedAt: true, value: true },
                      orderBy: { completedAt: 'desc' },
                    },
                  },
                },
                powerUpUsage: {
                  where: { powerUpType: { in: ['STREAK_SHIELD', 'STREAK_FREEZE', 'STREAK_RECOVERY'] } },
                  select: { missedDate: true, relatedHabitId: true },
                },
              },
            },
          },
        }),
        this.prisma.gamificationLedger.findMany({
          where: { type: 'EARN', createdAt: { gte: weekStart } },
        }),
        this.prisma.gamificationLedger.findMany({
          where: { type: 'EARN', createdAt: { gte: monthStart } },
        }),
        this.prisma.gamificationLedger.findMany({
          where: { type: 'EARN', createdAt: { gte: oneDayAgo } },
        }),
        currentUserId
          ? this.prisma.friendship.findMany({
              where: {
                OR: [{ userId: currentUserId }, { friendId: currentUserId }],
                status: 'ACCEPTED',
                relationType: 'FRIEND',
              },
            })
          : Promise.resolve([]),
        this.prisma.userChallenge.findMany({
          where: { isCompleted: true },
          select: { userId: true },
        }),
      ]);

    const weeklyXpMap = new Map<string, number>();
    for (const record of weeklyLedgerRecords) {
      const gained = (record.metadata as any)?.xpGained || 0;
      weeklyXpMap.set(record.userId, (weeklyXpMap.get(record.userId) || 0) + gained);
    }

    const monthlyXpMap = new Map<string, number>();
    for (const record of monthlyLedgerRecords) {
      const gained = (record.metadata as any)?.xpGained || 0;
      monthlyXpMap.set(record.userId, (monthlyXpMap.get(record.userId) || 0) + gained);
    }

    const last24hXpMap = new Map<string, number>();
    for (const record of last24hLedger) {
      const gained = (record.metadata as any)?.xpGained || 0;
      last24hXpMap.set(record.userId, (last24hXpMap.get(record.userId) || 0) + gained);
    }

    const challengeCountMap = new Map<string, number>();
    for (const ch of completedChallenges) {
      challengeCountMap.set(ch.userId, (challengeCountMap.get(ch.userId) || 0) + 1);
    }

    const friendIds = new Set<string>();
    if (currentUserId) {
      friendIds.add(currentUserId);
      for (const f of friendships) {
        friendIds.add(f.userId === currentUserId ? f.friendId : f.userId);
      }
    }

    // Calculate yesterday's XP rank for real rank movement deltas
    const yesterdaySorted = [...gamifications]
      .map((g) => ({
        userId: g.userId,
        prevXp: Math.max(0, g.totalXp - (last24hXpMap.get(g.userId) || 0)),
      }))
      .sort((a, b) => b.prevXp - a.prevXp);
    const yesterdayRankMap = new Map(yesterdaySorted.map((item, idx) => [item.userId, idx + 1]));

    const entries = gamifications.map((item, index) => {
      const user = item.user;
      const rawName = user?.name || user?.email?.split('@')[0] || 'Habit Explorer';
      const username = '@' + (user?.email?.split('@')[0] || `user_${item.userId.slice(-4)}`);
      const tz = safeTimeZone(user?.settings?.timezone);
      const cutoff = user?.dayCutoffHour ?? 0;

      let maxStreak = 0;
      let totalScheduled30d = 0;
      let totalCompleted30d = 0;

      if (user?.habits) {
        const shields = user.powerUpUsage || [];
        for (const habit of user.habits) {
          const s = this.calculateStreakForHabit(
            habit.logs || [],
            shields,
            habit.id,
            habit.mode,
            habit.days,
            habit.perWeek,
            habit.target,
            tz,
            cutoff,
          );
          if (s > maxStreak) maxStreak = s;

          const createdKey = toLogicalDateKey(habit.createdAt, tz, cutoff);
          const effectiveStart = createdKey > thirtyDaysAgoKey ? createdKey : thirtyDaysAgoKey;
          const activeDaysCount = Math.max(1, diffDateKeysInDays(toLogicalDateKey(now, tz, cutoff), effectiveStart) + 1);
          const scheduledDaysInPeriod =
            habit.mode === 'days' && habit.days?.length
              ? Math.max(1, Math.round((activeDaysCount / 7) * habit.days.length))
              : habit.mode === 'flex'
                ? Math.max(1, Math.round((activeDaysCount / 7) * (habit.perWeek || 3)))
                : activeDaysCount;

          const completedIn30d = new Set(
            (habit.logs || [])
              .filter((l) => toLogicalDateKey(l.completedAt, tz, cutoff) >= effectiveStart)
              .map((l) => toLogicalDateKey(l.completedAt, tz, cutoff)),
          ).size;

          totalScheduled30d += scheduledDaysInPeriod;
          totalCompleted30d += Math.min(scheduledDaysInPeriod, completedIn30d);
        }
      }

      const completionRate =
        totalScheduled30d > 0
          ? Math.min(100, Math.round((totalCompleted30d / totalScheduled30d) * 100))
          : 0;
      const consistencyScore = Math.min(
        100,
        Math.round(completionRate * 0.65 + Math.min(100, maxStreak * 3.3) * 0.35),
      );
      const challengesCompleted = challengeCountMap.get(item.userId) || 0;

      const currentRank = index + 1;
      const prevRank = yesterdayRankMap.get(item.userId) ?? currentRank;
      const rankDelta = prevRank - currentRank;
      const trend = rankDelta > 0 ? ('up' as const) : rankDelta < 0 ? ('down' as const) : ('same' as const);

      const weeklyXp = weeklyXpMap.get(item.userId) || 0;
      const monthlyXp = monthlyXpMap.get(item.userId) || 0;

      return {
        id: item.userId,
        rank: currentRank,
        rankDelta,
        name: rawName,
        username,
        avatar: user?.image || null,
        plan: user?.plan || 'STARTER',
        sparks: item.sparksBalance,
        totalXp: item.totalXp,
        weeklyXp,
        monthlyXp,
        level: item.level,
        streak: maxStreak,
        completionRate,
        consistencyScore,
        challengesCompleted,
        trend,
        isUser: item.userId === currentUserId,
      };
    });

    const sortByMetric = (list: typeof entries, fallbackField: 'totalXp' | 'weeklyXp' | 'monthlyXp') => {
      const sorted = [...list].sort((a, b) => {
        if (metric === 'consistency') return b.consistencyScore - a.consistencyScore || b.totalXp - a.totalXp;
        if (metric === 'streak') return b.streak - a.streak || b.totalXp - a.totalXp;
        if (metric === 'completionRate') return b.completionRate - a.completionRate || b.totalXp - a.totalXp;
        if (metric === 'challenges') return b.challengesCompleted - a.challengesCompleted || b.totalXp - a.totalXp;
        return (b[fallbackField] || 0) - (a[fallbackField] || 0) || b.sparks - a.sparks;
      });
      return sorted.map((e, idx) => ({ ...e, rank: idx + 1 }));
    };

    return {
      global: sortByMetric(entries, 'totalXp'),
      weekly: sortByMetric(entries, 'weeklyXp'),
      monthly: sortByMetric(entries, 'monthlyXp'),
      friends: sortByMetric(entries.filter((e) => friendIds.has(e.id)), 'totalXp'),
      resetInfo: {
        weeklyResetsAt: nextWeekReset.toISOString(),
        monthlyResetsAt: nextMonthReset.toISOString(),
      },
    };
  }

  async getNotifications(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  async markNotificationAsRead(userId: string, notificationId: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });
    if (!notification) {
      throw new NotFoundException('Notification not found.');
    }
    if (notification.userId !== userId) {
      throw new ForbiddenException('You can only mark your own notifications as read.');
    }
    if (!notification.readAt) {
      await this.prisma.notification.update({
        where: { id: notificationId },
        data: { readAt: new Date() },
      });
    }
    return { success: true };
  }

  async markNotificationsAsRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { success: true };
  }
}
