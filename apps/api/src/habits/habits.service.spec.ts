import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { HabitsService } from './habits.service';
import { PrismaService } from '../prisma/prisma.service';
import { GamificationService } from '../gamification/gamification.service';

describe('HabitsService', () => {
  let service: HabitsService;
  let prismaMock: any;
  let gamificationMock: any;

  beforeEach(async () => {
    prismaMock = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          dayCutoffHour: 0,
          settings: { timezone: 'UTC' },
        }),
      },
      habit: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      habitLog: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      dailyNote: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
    };

    gamificationMock = {
      awardHabitCompletion: jest.fn().mockResolvedValue(undefined),
      revokeHabitCompletion: jest.fn().mockResolvedValue(undefined),
      evaluateStreakMilestones: jest.fn().mockResolvedValue(undefined),
      checkAndUnlockAchievements: jest.fn().mockResolvedValue(undefined),
      updateChallengesProgress: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HabitsService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: GamificationService, useValue: gamificationMock },
      ],
    }).compile();

    service = module.get<HabitsService>(HabitsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('findOne throws NotFoundException for missing habit and ForbiddenException for non-owner', async () => {
    prismaMock.habit.findUnique.mockResolvedValueOnce(null);
    await expect(service.findOne('habit-404', 'user-1')).rejects.toThrow(NotFoundException);

    prismaMock.habit.findUnique.mockResolvedValueOnce({
      id: 'habit-1',
      userId: 'other-user',
      logs: [],
    });
    await expect(service.findOne('habit-1', 'user-1')).rejects.toThrow(ForbiddenException);
  });

  it('create stores icon, category, why, and mini fields for authenticated user', async () => {
    prismaMock.habit.create.mockImplementation(({ data }: any) => Promise.resolve({ id: 'h1', ...data }));

    const res = await service.create('user-1', {
      title: 'Deep Work',
      icon: 'Brain',
      category: 'Focus',
      why: 'Build high-value output',
      mini: 'Write 1 paragraph',
    } as any);

    expect(prismaMock.habit.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        title: 'Deep Work',
        icon: 'Brain',
        category: 'Focus',
        why: 'Build high-value output',
        mini: 'Write 1 paragraph',
      }),
    });
    expect(res.id).toBe('h1');
  });
});
