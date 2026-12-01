import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UsersService', () => {
  let service: UsersService;
  let prismaMock: any;

  beforeEach(async () => {
    prismaMock = {
      user: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      userSettings: {
        findUnique: jest.fn(),
        upsert: jest.fn(),
      },
      friendship: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        deleteMany: jest.fn(),
      },
      habit: {
        findMany: jest.fn(),
      },
      habitLog: {
        count: jest.fn(),
      },
      powerUpUsage: {
        findMany: jest.fn(),
      },
      userGamification: {
        findUnique: jest.fn(),
      },
      userAchievement: {
        findMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('updateProfile rejects mismatched currentPassword on password change', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 'user-1',
      password: '$2b$10$hashedpasswordvalue1234567890123456789012',
    });

    await expect(
      service.updateProfile('user-1', {
        currentPassword: 'wrong',
        newPassword: 'newpassword123',
      }),
    ).rejects.toThrow();
  });

  it('getPublicProfile returns sanitized data without raw email when public', async () => {
    prismaMock.user.findFirst.mockResolvedValue({
      id: 'user-1',
      name: 'Alice',
      email: 'alice@example.com',
      image: null,
      plan: 'PRO',
      dayCutoffHour: 0,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      settings: { isPublicProfile: true, timezone: 'UTC' },
      gamification: { level: 3, totalXp: 500, sparksBalance: 250 },
      achievements: [],
      habits: [],
      powerUpUsages: [],
      _count: { habits: 2 },
    });

    const profile = await service.getPublicProfile('alice');
    expect(profile.isPrivate).toBe(false);
    expect(profile.emailPrefix).toBe('@alice');
    expect((profile as any).email).toBeUndefined();
    expect(profile.plan).toBe('PRO');
    expect(typeof profile.longestStreak).toBe('number');
  });

  it('getPublicProfile throws NotFoundException when user does not exist', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.findFirst.mockResolvedValue(null);

    await expect(service.getPublicProfile('missing-user')).rejects.toThrow(NotFoundException);
  });

  it('updateSettings persists activeTheme and streakStyle', async () => {
    prismaMock.user.findUnique.mockResolvedValue({ id: 'user-1' });
    prismaMock.userSettings.upsert.mockResolvedValue({
      userId: 'user-1',
      activeTheme: 'THEME_BLUE',
      streakStyle: 'neon',
    });
    prismaMock.user.update.mockResolvedValue({ id: 'user-1' });

    const res = await service.updateSettings('user-1', {
      activeTheme: 'THEME_BLUE',
      streakStyle: 'neon',
      dayCutoffHour: 4,
    });

    expect(res.activeTheme).toBe('THEME_BLUE');
    expect(prismaMock.userSettings.upsert).toHaveBeenCalled();
  });

  it('respondToFriendRequest blocks non-recipient user', async () => {
    prismaMock.friendship.findUnique.mockResolvedValue({
      id: 'fr-1',
      userId: 'user-a',
      friendId: 'user-b',
      status: 'PENDING',
    });

    await expect(
      service.respondToFriendRequest('user-c', 'fr-1', 'ACCEPT'),
    ).rejects.toThrow(ForbiddenException);
  });
});
