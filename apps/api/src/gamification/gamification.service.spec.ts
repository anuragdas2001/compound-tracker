import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { GamificationService } from './gamification.service';
import { PrismaService } from '../prisma/prisma.service';

function utcDateKeyOffset(daysOffset: number): string {
  const d = new Date(Date.now() + daysOffset * 86_400_000);
  return d.toISOString().split('T')[0]!;
}

describe('GamificationService', () => {
  let service: GamificationService;
  let prismaMock: any;

  const createPrismaMock = () => {
    const mock: any = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'u1',
          plan: 'STARTER',
          dayCutoffHour: 0,
          settings: { timezone: 'UTC' },
        }),
        count: jest.fn().mockResolvedValue(1),
      },
      userGamification: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ug1',
          userId: 'u1',
          totalXp: 0,
          level: 1,
          sparksBalance: 150,
          streakMultiplier: 1,
          boostMultiplier: 1,
          boostExpiresAt: null,
        }),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'ug1', ...data })),
        update: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'ug1', ...data })),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      gamificationLedger: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'led1', ...data })),
      },
      powerUpInventory: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn().mockResolvedValue({ id: 'inv1', quantity: 1 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      powerUpUsage: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'use1', ...data })),
      },
      notification: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'not1', ...data })),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      habit: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      habitLog: {
        count: jest.fn().mockResolvedValue(0),
      },
      userAchievement: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockImplementation(({ data }: any) => Promise.resolve({ id: 'ua1', ...data })),
      },
      userChallenge: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn().mockImplementation(({ create }: any) => Promise.resolve({ id: 'uc1', ...create })),
      },
      friendship: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    mock.$transaction = jest.fn(async (fn: (tx: any) => Promise<any>) => fn(mock));
    return mock;
  };

  beforeEach(async () => {
    prismaMock = createPrismaMock();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GamificationService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<GamificationService>(GamificationService);
  });

  describe('calculateLevel', () => {
    it('computes level from totalXp using sqrt threshold curve', () => {
      expect(service.calculateLevel(0)).toBe(1);
      expect(service.calculateLevel(99)).toBe(1);
      expect(service.calculateLevel(100)).toBe(2);
      expect(service.calculateLevel(400)).toBe(3);
      expect(service.calculateLevel(900)).toBe(4);
    });
  });

  describe('getStoreItems & purchaseItem', () => {
    it('returns tier-aware effectiveCost and locks Elite items for Starter plan', () => {
      const starterItems = service.getStoreItems('STARTER');
      const goldStarter = starterItems.find((i) => i.itemType === 'THEME_GOLD');
      const eliteAuraStarter = starterItems.find((i) => i.itemType === 'ELITE_AURA');
      expect(goldStarter?.lockedByPlan).toBeNull();
      expect(goldStarter?.effectiveCost).toBe(250);
      expect(eliteAuraStarter?.lockedByPlan).toBe('ELITE');

      const eliteItems = service.getStoreItems('ELITE');
      const goldElite = eliteItems.find((i) => i.itemType === 'THEME_GOLD');
      const eliteAuraElite = eliteItems.find((i) => i.itemType === 'ELITE_AURA');
      expect(goldElite?.lockedByPlan).toBeNull();
      expect(goldElite?.effectiveCost).toBe(0);
      expect(eliteAuraElite?.lockedByPlan).toBeNull();
    });

    it('uses server-authoritative pricing and atomic debit even if client sends tampered cost', async () => {
      await service.purchaseItem({ userId: 'u1', itemType: 'STREAK_SHIELD', cost: 1 });

      expect(prismaMock.userGamification.updateMany).toHaveBeenCalledWith({
        where: { userId: 'u1', sparksBalance: { gte: 100 } },
        data: { sparksBalance: { decrement: 100 } },
      });
      expect(prismaMock.powerUpInventory.upsert).toHaveBeenCalled();
      expect(prismaMock.gamificationLedger.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'u1',
          type: 'SPEND',
          amount: 100,
          sourceType: 'STORE_PURCHASE',
        }),
      });
    });

    it('rejects unknown items, Starter access to Elite items, duplicate themes, and insufficient Sparks', async () => {
      await expect(service.purchaseItem({ userId: 'u1', itemType: 'HACK_ITEM' })).rejects.toThrow(
        BadRequestException,
      );

      await expect(service.purchaseItem({ userId: 'u1', itemType: 'ELITE_AURA' })).rejects.toThrow(
        ForbiddenException,
      );

      prismaMock.user.findUnique.mockResolvedValue({ id: 'u1', plan: 'PRO' });
      prismaMock.powerUpInventory.findUnique.mockResolvedValue({ quantity: 1 });
      await expect(service.purchaseItem({ userId: 'u1', itemType: 'THEME_BLUE' })).rejects.toThrow(
        BadRequestException,
      );

      prismaMock.powerUpInventory.findUnique.mockResolvedValue(null);
      prismaMock.userGamification.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.purchaseItem({ userId: 'u1', itemType: 'STREAK_SHIELD' })).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('awardHabitCompletion & revokeHabitCompletion & activateBoost', () => {
    it('is idempotent when EARN ledger entry already exists for logId', async () => {
      prismaMock.gamificationLedger.findFirst.mockResolvedValue({ id: 'existing-earn' });

      await service.awardHabitCompletion('u1', 'h1', 'log1');
      expect(prismaMock.userGamification.update).not.toHaveBeenCalled();
    });

    it('applies active boostMultiplier when awarding completion XP', async () => {
      prismaMock.userGamification.findUnique.mockResolvedValue({
        id: 'ug1',
        userId: 'u1',
        totalXp: 80,
        level: 1,
        sparksBalance: 100,
        boostMultiplier: 2,
        boostExpiresAt: new Date(Date.now() + 3600_000),
      });

      await service.awardHabitCompletion('u1', 'h1', 'log2');

      expect(prismaMock.userGamification.update).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        data: {
          totalXp: 100,
          level: 2,
          sparksBalance: { increment: 5 },
        },
      });
    });

    it('revokes XP and Sparks safely clamped at zero and creates REVOKE ledger entry', async () => {
      prismaMock.gamificationLedger.findFirst
        .mockResolvedValueOnce({
          id: 'orig-earn',
          amount: 5,
          metadata: { xpGained: 40 },
        })
        .mockResolvedValueOnce(null);

      prismaMock.userGamification.findUnique.mockResolvedValue({
        id: 'ug1',
        userId: 'u1',
        totalXp: 25,
        level: 1,
        sparksBalance: 10,
      });

      await service.revokeHabitCompletion('u1', 'h1', 'log2');

      expect(prismaMock.userGamification.update).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        data: {
          totalXp: 0,
          level: 1,
          sparksBalance: { decrement: 5 },
        },
      });
      expect(prismaMock.gamificationLedger.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ type: 'REVOKE', sourceType: 'HABIT_UNCOMPLETION' }),
      });
    });

    it('activateBoost consumes inventory atomically and enforces server-side multiplier', async () => {
      await service.activateBoost({
        userId: 'u1',
        powerUpType: 'DOUBLE_XP',
        multiplier: 999,
        durationHours: 999,
      });

      expect(prismaMock.powerUpInventory.updateMany).toHaveBeenCalledWith({
        where: { userId: 'u1', powerUpType: 'DOUBLE_XP', quantity: { gte: 1 } },
        data: { quantity: { decrement: 1 } },
      });
      expect(prismaMock.userGamification.update).toHaveBeenCalledWith({
        where: { userId: 'u1' },
        data: expect.objectContaining({
          boostMultiplier: 2,
        }),
      });

      prismaMock.powerUpInventory.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.activateBoost({ userId: 'u1', powerUpType: 'DOUBLE_XP' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Streak Shield, Freeze & Recovery validation', () => {
    it('rejects future dates, stale shields (>7d), missing habitId on recovery, stale recovery (>14d), unscheduled days, completed days, duplicates, and empty inventory', async () => {
      const tomorrow = utcDateKeyOffset(1);
      await expect(
        service.useStreakShield({ userId: 'u1', habitId: 'h1', missedDate: tomorrow }),
      ).rejects.toThrow('Cannot apply streak protection to future dates.');

      const tenDaysAgo = utcDateKeyOffset(-10);
      await expect(
        service.useStreakShield({ userId: 'u1', habitId: 'h1', missedDate: tenDaysAgo }),
      ).rejects.toThrow('Streak Shields can only protect missed days within the last 7 days.');

      const yesterday = utcDateKeyOffset(-1);
      await expect(
        service.recoverStreak({ userId: 'u1', habitId: '', missedDate: yesterday }),
      ).rejects.toThrow('A habitId is required for Streak Recovery.');

      const twentyDaysAgo = utcDateKeyOffset(-20);
      await expect(
        service.recoverStreak({ userId: 'u1', habitId: 'h1', missedDate: twentyDaysAgo }),
      ).rejects.toThrow('Streak Recovery restores broken streaks from 1 to 14 days ago.');

      const yDate = new Date(Date.now() - 86_400_000);
      const yWeekday = (yDate.getUTCDay() + 6) % 7;
      const otherWeekday = (yWeekday + 1) % 7;
      prismaMock.habit.findUnique.mockResolvedValue({
        id: 'h1',
        userId: 'u1',
        title: 'Gym',
        mode: 'days',
        days: [otherWeekday],
        target: 1,
        logs: [],
      });
      await expect(
        service.useStreakShield({ userId: 'u1', habitId: 'h1', missedDate: yesterday }),
      ).rejects.toThrow('was not scheduled');

      prismaMock.habit.findUnique.mockResolvedValue({
        id: 'h1',
        userId: 'u1',
        title: 'Gym',
        mode: 'daily',
        days: [],
        target: 1,
        logs: [{ completedAt: new Date(`${yesterday}T12:00:00Z`), value: 1 }],
      });
      await expect(
        service.useStreakShield({ userId: 'u1', habitId: 'h1', missedDate: yesterday }),
      ).rejects.toThrow('was already completed');

      prismaMock.habit.findUnique.mockResolvedValue({
        id: 'h1',
        userId: 'u1',
        title: 'Gym',
        mode: 'daily',
        days: [],
        target: 1,
        logs: [],
      });
      prismaMock.powerUpUsage.findMany.mockResolvedValue([
        { id: 'prev', relatedHabitId: 'h1', missedDate: new Date(`${yesterday}T12:00:00Z`) },
      ]);
      await expect(
        service.useStreakShield({ userId: 'u1', habitId: 'h1', missedDate: yesterday }),
      ).rejects.toThrow('already protected');

      prismaMock.powerUpUsage.findMany.mockResolvedValue([]);
      prismaMock.powerUpInventory.findFirst.mockResolvedValue(null);
      await expect(
        service.useStreakShield({ userId: 'u1', habitId: 'h1', missedDate: yesterday }),
      ).rejects.toThrow('You do not have any');
    });

    it('applies Streak Shield cleanly when all eligibility checks pass', async () => {
      const yesterday = utcDateKeyOffset(-1);
      prismaMock.habit.findUnique.mockResolvedValue({
        id: 'h1',
        userId: 'u1',
        title: 'Read',
        mode: 'daily',
        days: [],
        target: 1,
        logs: [],
      });
      prismaMock.powerUpUsage.findMany.mockResolvedValue([]);
      prismaMock.powerUpInventory.findFirst.mockResolvedValue({
        id: 'inv1',
        userId: 'u1',
        powerUpType: 'STREAK_SHIELD',
        quantity: 2,
      });

      const res = await service.useStreakShield({ userId: 'u1', habitId: 'h1', missedDate: yesterday });
      expect(res.success).toBe(true);
      expect(prismaMock.powerUpInventory.updateMany).toHaveBeenCalled();
      expect(prismaMock.powerUpUsage.create).toHaveBeenCalled();
      expect(prismaMock.gamificationLedger.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ type: 'CONSUME', sourceType: 'POWER_UP_USAGE' }),
      });
    });
  });

  describe('Achievements, Challenges & Notifications', () => {
    it('unlocks FIRST_HABIT and FIVE_IN_ONE_DAY when user completes 5 habits in one day', async () => {
      const todayIso = utcDateKeyOffset(0);
      const todayLogs = [{ completedAt: new Date(`${todayIso}T09:00:00Z`), value: 1 }];
      prismaMock.habit.findMany.mockResolvedValue([
        { id: 'h1', userId: 'u1', archived: false, mode: 'daily', days: [], target: 1, logs: todayLogs },
        { id: 'h2', userId: 'u1', archived: false, mode: 'daily', days: [], target: 1, logs: todayLogs },
        { id: 'h3', userId: 'u1', archived: false, mode: 'daily', days: [], target: 1, logs: todayLogs },
        { id: 'h4', userId: 'u1', archived: false, mode: 'daily', days: [], target: 1, logs: todayLogs },
        { id: 'h5', userId: 'u1', archived: false, mode: 'daily', days: [], target: 1, logs: todayLogs },
      ]);

      await service.checkAndUnlockAchievements('u1');

      const createdKeys = prismaMock.userAchievement.create.mock.calls.map(
        (c: any[]) => c[0].data.achievementKey,
      );
      expect(createdKeys).toContain('FIRST_HABIT');
      expect(createdKeys).toContain('FIVE_IN_ONE_DAY');
      expect(prismaMock.notification.create).toHaveBeenCalled();
    });

    it('claimChallenge blocks double-claim and rewards Sparks, XP, and STREAK_SHIELD power-up', async () => {
      prismaMock.userChallenge.findUnique.mockResolvedValueOnce({ isClaimed: true });
      await expect(
        service.claimChallenge({ userId: 'u1', challengeKey: 'PERFECT_WEEK_CHALLENGE' }),
      ).rejects.toThrow('already been claimed');

      prismaMock.userChallenge.findUnique.mockResolvedValue(null);
      const weekLogs = Array.from({ length: 7 }, (_, i) => ({
        completedAt: new Date(`${utcDateKeyOffset(-i)}T10:00:00Z`),
        value: 1,
      }));
      prismaMock.habit.findMany.mockResolvedValue([
        {
          id: 'h1',
          userId: 'u1',
          archived: false,
          mode: 'daily',
          days: [],
          target: 1,
          createdAt: new Date(Date.now() - 30 * 86_400_000),
          logs: weekLogs,
        },
      ]);

      const res = await service.claimChallenge({
        userId: 'u1',
        challengeKey: 'PERFECT_WEEK_CHALLENGE',
      });
      expect(res.success).toBe(true);
      expect(prismaMock.powerUpInventory.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ powerUpType: 'STREAK_SHIELD', quantity: 1 }),
        }),
      );
      expect(prismaMock.gamificationLedger.create).toHaveBeenCalled();
    });

    it('supports claiming COMMUNITY_COLLECTIVE when global logs reach target and user contributed', async () => {
      prismaMock.userChallenge.findUnique.mockResolvedValue(null);
      prismaMock.habit.findMany.mockResolvedValue([
        {
          id: 'h1',
          userId: 'u1',
          archived: false,
          mode: 'daily',
          days: [],
          target: 1,
          logs: [{ completedAt: new Date(), value: 1 }],
        },
      ]);
      prismaMock.habitLog.count.mockResolvedValue(1500);

      const res = await service.claimChallenge({
        userId: 'u1',
        challengeKey: 'COMMUNITY_COLLECTIVE',
      });
      expect(res.success).toBe(true);
    });

    it('markNotificationAsRead enforces existence and ownership', async () => {
      prismaMock.notification.findUnique.mockResolvedValueOnce(null);
      await expect(service.markNotificationAsRead('u1', 'n-404')).rejects.toThrow(NotFoundException);

      prismaMock.notification.findUnique.mockResolvedValueOnce({ id: 'n1', userId: 'other-user' });
      await expect(service.markNotificationAsRead('u1', 'n1')).rejects.toThrow(ForbiddenException);

      prismaMock.notification.findUnique.mockResolvedValueOnce({ id: 'n1', userId: 'u1', readAt: null });
      const res = await service.markNotificationAsRead('u1', 'n1');
      expect(res.success).toBe(true);
      expect(prismaMock.notification.update).toHaveBeenCalled();
    });
  });
});
