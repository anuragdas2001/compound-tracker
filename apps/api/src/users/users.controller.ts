import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UsersService } from './users.service';
import {
  UpdateProfileDto,
  UpdateSettingsDto,
  FriendRequestDto,
  RespondFriendRequestDto,
} from '@repo/api';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RateLimit, RateLimitGuard } from '../common/rate-limit.guard';

@UseGuards(RateLimitGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('profile/public/:usernameOrId')
  async getPublicProfile(@Param('usernameOrId') usernameOrId: string) {
    return this.usersService.getPublicProfile(usernameOrId);
  }

  @UseGuards(SessionAuthGuard)
  @Get()
  async findAll(@CurrentUser('id') authUserId: string) {
    return [await this.usersService.findById(authUserId)];
  }

  @UseGuards(SessionAuthGuard)
  @Get('settings')
  async getSettings(@CurrentUser('id') authUserId: string) {
    return this.usersService.getSettings(authUserId);
  }

  @UseGuards(SessionAuthGuard)
  @Patch('settings')
  async updateSettings(
    @CurrentUser('id') authUserId: string,
    @Body() dto: UpdateSettingsDto,
  ) {
    return this.usersService.updateSettings(authUserId, dto);
  }

  @UseGuards(SessionAuthGuard)
  @Get('friends')
  async getFriends(@CurrentUser('id') authUserId: string) {
    return this.usersService.getFriends(authUserId);
  }

  @UseGuards(SessionAuthGuard)
  @RateLimit(20, 60_000)
  @Post('friends')
  async addFriend(
    @CurrentUser('id') authUserId: string,
    @Body() dto: FriendRequestDto,
  ) {
    return this.usersService.addFriend(
      authUserId,
      dto.friendEmailOrUsername,
      dto.relationType || 'FRIEND',
    );
  }

  @UseGuards(SessionAuthGuard)
  @Patch('friends/:friendshipId/respond')
  async respondToFriendRequest(
    @CurrentUser('id') authUserId: string,
    @Param('friendshipId') friendshipId: string,
    @Body() dto: RespondFriendRequestDto,
  ) {
    return this.usersService.respondToFriendRequest(authUserId, friendshipId, dto.action);
  }

  @UseGuards(SessionAuthGuard)
  @Delete('friends/:friendId')
  async removeFriend(
    @CurrentUser('id') authUserId: string,
    @Param('friendId') friendId: string,
  ) {
    return this.usersService.removeFriend(authUserId, friendId);
  }

  @UseGuards(SessionAuthGuard)
  @Patch(':id/profile')
  async updateProfile(
    @CurrentUser('id') authUserId: string,
    @Param('id') id: string,
    @Body() dto: UpdateProfileDto,
  ) {
    if (id !== authUserId) {
      throw new ForbiddenException('You can only update your own profile.');
    }
    return this.usersService.updateProfile(authUserId, dto);
  }

  @UseGuards(SessionAuthGuard)
  @Get(':id')
  async findOne(
    @CurrentUser('id') authUserId: string,
    @Param('id') id: string,
  ) {
    if (id !== authUserId) {
      throw new ForbiddenException('You can only view your own private account details.');
    }
    return this.usersService.findById(authUserId);
  }

  @UseGuards(SessionAuthGuard)
  @Delete(':id')
  async delete(
    @CurrentUser('id') authUserId: string,
    @Param('id') id: string,
  ) {
    if (id !== authUserId) {
      throw new ForbiddenException('You can only delete your own account.');
    }
    return this.usersService.delete(authUserId);
  }
}
