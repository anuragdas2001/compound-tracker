import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { GamificationService } from './gamification.service';
import {
  PurchaseItemDto,
  UseShieldDto,
  ActivateBoostDto,
  ClaimChallengeDto,
  RecoverStreakDto,
} from '@repo/api';
import { SessionAuthGuard, OptionalAuthGuard } from '../auth/guards/session-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RateLimit, RateLimitGuard } from '../common/rate-limit.guard';

@UseGuards(RateLimitGuard)
@Controller('gamification')
export class GamificationController {
  constructor(private readonly gamificationService: GamificationService) {}

  @UseGuards(OptionalAuthGuard)
  @Get('store/items')
  getStoreItems(@CurrentUser() user?: { id: string; plan?: string }) {
    return this.gamificationService.getStoreItems(user?.plan);
  }

  @UseGuards(OptionalAuthGuard)
  @Get('leaderboard')
  getLeaderboard(
    @CurrentUser('id') currentUserId?: string,
    @Query('metric') metric?: string,
  ) {
    return this.gamificationService.getLeaderboard(currentUserId, metric);
  }

  @UseGuards(SessionAuthGuard)
  @Get('summary')
  getSummary(@CurrentUser('id') userId: string) {
    return this.gamificationService.getSummary(userId);
  }

  @UseGuards(SessionAuthGuard)
  @RateLimit(20, 60_000)
  @Post('store/purchase')
  purchaseItem(
    @CurrentUser('id') userId: string,
    @Body() dto: PurchaseItemDto,
  ) {
    return this.gamificationService.purchaseItem({ ...dto, userId });
  }

  @UseGuards(SessionAuthGuard)
  @RateLimit(15, 60_000)
  @Post('boost/activate')
  activateBoost(
    @CurrentUser('id') userId: string,
    @Body() dto: ActivateBoostDto,
  ) {
    return this.gamificationService.activateBoost({ ...dto, userId });
  }

  @UseGuards(SessionAuthGuard)
  @RateLimit(20, 60_000)
  @Post('shields/use')
  useStreakShield(
    @CurrentUser('id') userId: string,
    @Body() dto: UseShieldDto,
  ) {
    return this.gamificationService.useStreakShield({ ...dto, userId });
  }

  @UseGuards(SessionAuthGuard)
  @RateLimit(10, 60_000)
  @Post('shields/auto-protect')
  autoProtectStreaks(@CurrentUser('id') userId: string) {
    return this.gamificationService.autoProtectStreaks(userId);
  }

  @UseGuards(SessionAuthGuard)
  @RateLimit(20, 60_000)
  @Post('streak/recover')
  recoverStreak(
    @CurrentUser('id') userId: string,
    @Body() dto: RecoverStreakDto,
  ) {
    return this.gamificationService.recoverStreak({ ...dto, userId });
  }

  @UseGuards(SessionAuthGuard)
  @Get('shields/usage')
  getShieldUsages(@CurrentUser('id') userId: string) {
    return this.gamificationService.getShieldUsages(userId);
  }

  @UseGuards(SessionAuthGuard)
  @Get('inventory')
  getInventory(@CurrentUser('id') userId: string) {
    return this.gamificationService.getInventory(userId);
  }

  @UseGuards(SessionAuthGuard)
  @Get('ledger')
  getLedger(
    @CurrentUser('id') userId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.gamificationService.getLedger(
      userId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 50,
    );
  }

  @UseGuards(SessionAuthGuard)
  @Get('achievements')
  getAchievements(@CurrentUser('id') userId: string) {
    return this.gamificationService.getAchievements(userId);
  }

  @UseGuards(SessionAuthGuard)
  @Get('challenges')
  getChallenges(@CurrentUser('id') userId: string) {
    return this.gamificationService.getChallenges(userId);
  }

  @UseGuards(SessionAuthGuard)
  @RateLimit(20, 60_000)
  @Post('challenges/claim')
  claimChallenge(
    @CurrentUser('id') userId: string,
    @Body() dto: ClaimChallengeDto,
  ) {
    return this.gamificationService.claimChallenge({ ...dto, userId });
  }

  @UseGuards(SessionAuthGuard)
  @Get('notifications')
  getNotifications(@CurrentUser('id') userId: string) {
    return this.gamificationService.getNotifications(userId);
  }

  @UseGuards(SessionAuthGuard)
  @Patch('notifications/:id/read')
  markNotificationAsRead(
    @CurrentUser('id') userId: string,
    @Param('id') notificationId: string,
  ) {
    return this.gamificationService.markNotificationAsRead(userId, notificationId);
  }

  @UseGuards(SessionAuthGuard)
  @Post('notifications/read')
  markNotificationsAsRead(@CurrentUser('id') userId: string) {
    return this.gamificationService.markNotificationsAsRead(userId);
  }
}
