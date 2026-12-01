import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard';
import { RateLimitGuard } from '../common/rate-limit.guard';

describe('UsersController', () => {
  let controller: UsersController;
  let usersServiceMock: any;

  beforeEach(async () => {
    usersServiceMock = {
      findAll: jest.fn(),
      findById: jest.fn(),
      updateProfile: jest.fn(),
      getSettings: jest.fn(),
      updateSettings: jest.fn(),
      getFriends: jest.fn(),
      addFriend: jest.fn(),
      respondToFriendRequest: jest.fn(),
      removeFriend: jest.fn(),
      getPublicProfile: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: usersServiceMock }],
    })
      .overrideGuard(SessionAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('enforces ownership on findOne, updateProfile, and delete', async () => {
    await expect(controller.findOne('user-2', 'user-1')).rejects.toThrow(ForbiddenException);
    await expect(controller.updateProfile('user-2', 'user-1', { name: 'Hack' })).rejects.toThrow(
      ForbiddenException,
    );
    await expect(controller.delete('user-2', 'user-1')).rejects.toThrow(ForbiddenException);
  });

  it('delegates updateSettings for authenticated user', async () => {
    usersServiceMock.updateSettings.mockResolvedValue({ userId: 'user-1', timezone: 'UTC' });
    const res = await controller.updateSettings('user-1', { timezone: 'UTC' });
    expect(usersServiceMock.updateSettings).toHaveBeenCalledWith('user-1', { timezone: 'UTC' });
    expect(res.timezone).toBe('UTC');
  });
});
