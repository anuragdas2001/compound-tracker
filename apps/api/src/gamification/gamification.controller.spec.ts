import { Test, TestingModule } from '@nestjs/testing';
import { GamificationController } from './gamification.controller';
import { GamificationService } from './gamification.service';
import { OptionalAuthGuard, SessionAuthGuard } from '../auth/guards/session-auth.guard';
import { RateLimitGuard } from '../common/rate-limit.guard';

describe('GamificationController', () => {
  let controller: GamificationController;
  let serviceMock: any;

  beforeEach(async () => {
    serviceMock = {
      getStoreItems: jest.fn().mockReturnValue([]),
      getLeaderboard: jest.fn().mockResolvedValue({ global: [], weekly: [], monthly: [], friends: [] }),
      getSummary: jest.fn().mockResolvedValue({ totalXp: 100, level: 2, sparksBalance: 150 }),
      purchaseItem: jest.fn().mockResolvedValue({ success: true }),
      activateBoost: jest.fn().mockResolvedValue({ success: true }),
      useStreakShield: jest.fn().mockResolvedValue({ success: true }),
      autoProtectStreaks: jest.fn().mockResolvedValue({ success: true, protected: false, count: 0 }),
      recoverStreak: jest.fn().mockResolvedValue({ success: true }),
      getShieldUsages: jest.fn().mockResolvedValue([]),
      getInventory: jest.fn().mockResolvedValue([]),
      getLedger: jest.fn().mockResolvedValue({ entries: [], total: 0, page: 1, limit: 50, totalPages: 1 }),
      getAchievements: jest.fn().mockResolvedValue([]),
      getChallenges: jest.fn().mockResolvedValue([]),
      claimChallenge: jest.fn().mockResolvedValue({ success: true }),
      getNotifications: jest.fn().mockResolvedValue([]),
      markNotificationAsRead: jest.fn().mockResolvedValue({ success: true }),
      markNotificationsAsRead: jest.fn().mockResolvedValue({ success: true }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [GamificationController],
      providers: [{ provide: GamificationService, useValue: serviceMock }],
    })
      .overrideGuard(SessionAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(OptionalAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<GamificationController>(GamificationController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('passes authenticated user plan to getStoreItems', () => {
    controller.getStoreItems({ id: 'u1', plan: 'ELITE' });
    expect(serviceMock.getStoreItems).toHaveBeenCalledWith('ELITE');
  });

  it('binds authenticated userId on purchaseItem, activateBoost, and claimChallenge', async () => {
    await controller.purchaseItem('auth-u1', { itemType: 'STREAK_SHIELD', userId: 'spoofed' } as any);
    expect(serviceMock.purchaseItem).toHaveBeenCalledWith({
      itemType: 'STREAK_SHIELD',
      userId: 'auth-u1',
    });

    await controller.activateBoost('auth-u1', { powerUpType: 'DOUBLE_XP', userId: 'spoofed' } as any);
    expect(serviceMock.activateBoost).toHaveBeenCalledWith({
      powerUpType: 'DOUBLE_XP',
      userId: 'auth-u1',
    });

    await controller.claimChallenge('auth-u1', { challengeKey: 'FIRST_WEEK', userId: 'spoofed' } as any);
    expect(serviceMock.claimChallenge).toHaveBeenCalledWith({
      challengeKey: 'FIRST_WEEK',
      userId: 'auth-u1',
    });
  });

  it('passes authenticated userId to shield and recovery actions and notification read', async () => {
    await controller.useStreakShield('auth-u1', { habitId: 'h1', missedDate: '2026-11-30' } as any);
    expect(serviceMock.useStreakShield).toHaveBeenCalledWith({
      habitId: 'h1',
      missedDate: '2026-11-30',
      userId: 'auth-u1',
    });

    await controller.recoverStreak('auth-u1', { habitId: 'h1', missedDate: '2026-11-28' } as any);
    expect(serviceMock.recoverStreak).toHaveBeenCalledWith({
      habitId: 'h1',
      missedDate: '2026-11-28',
      userId: 'auth-u1',
    });

    await controller.markNotificationAsRead('auth-u1', 'notif-1');
    expect(serviceMock.markNotificationAsRead).toHaveBeenCalledWith('auth-u1', 'notif-1');
  });
});

