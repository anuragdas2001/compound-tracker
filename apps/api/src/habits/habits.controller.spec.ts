import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { HabitsController } from './habits.controller';
import { HabitsService } from './habits.service';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard';
import { RateLimitGuard } from '../common/rate-limit.guard';

describe('HabitsController', () => {
  let controller: HabitsController;
  let habitsServiceMock: any;

  beforeEach(async () => {
    habitsServiceMock = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOne: jest.fn(),
      update: jest.fn(),
      completeHabit: jest.fn(),
      toggleHabit: jest.fn(),
      updateProgress: jest.fn(),
      archive: jest.fn(),
      unarchive: jest.fn(),
      remove: jest.fn(),
      getDailyNote: jest.fn(),
      saveDailyNote: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HabitsController],
      providers: [{ provide: HabitsService, useValue: habitsServiceMock }],
    })
      .overrideGuard(SessionAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<HabitsController>(HabitsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('getNote validates required dateKey', () => {
    expect(() => controller.getNote('user-1', '')).toThrow(BadRequestException);
  });

  it('saveNote delegates authenticated userId and dateKey', async () => {
    habitsServiceMock.saveDailyNote.mockResolvedValue({ dateKey: '2026-12-01', content: 'Solid' });
    const res = await controller.saveNote('user-1', { dateKey: '2026-12-01', content: 'Solid' });
    expect(habitsServiceMock.saveDailyNote).toHaveBeenCalledWith('user-1', '2026-12-01', 'Solid');
    expect(res.content).toBe('Solid');
  });
});
