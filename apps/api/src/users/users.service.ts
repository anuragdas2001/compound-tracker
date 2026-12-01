import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto, UpdateSettingsDto } from '@repo/api';
import * as bcrypt from 'bcryptjs';
import { safeTimeZone, addDaysToDateKey, toLogicalDateKey } from '../common/date.utils';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        plan: true,
        createdAt: true,
      },
    });
  }

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        image: true,
        plan: true,
        dayCutoffHour: true,
        hasCompletedOnboarding: true,
        createdAt: true,
        updatedAt: true,
        gamification: true,
        settings: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async updateProfile(id: string, dto: UpdateProfileDto) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const dataToUpdate: any = {};
    if (dto.name !== undefined) dataToUpdate.name = dto.name;
    if (dto.image !== undefined) dataToUpdate.image = dto.image;

    if (dto.newPassword) {
      if (user.password) {
        if (!dto.currentPassword) {
          throw new BadRequestException('Current password is required to change password.');
        }
        const matches = bcrypt.compareSync(dto.currentPassword, user.password);
        if (!matches) {
          throw new BadRequestException('Current password does not match.');
        }
      }
      dataToUpdate.password = bcrypt.hashSync(dto.newPassword, 10);
    }

    return this.prisma.user.update({
      where: { id },
      data: dataToUpdate,
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        plan: true,
        dayCutoffHour: true,
        updatedAt: true,
      },
    });
  }

  async getSettings(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    let settings = await this.prisma.userSettings.findUnique({ where: { userId } });
    if (!settings) {
      settings = await this.prisma.userSettings.create({
        data: {
          userId,
          emailStreakReminder: true,
          emailWeeklyDigest: true,
          isPublicProfile: true,
          timezone: 'UTC',
          activeTheme: 'green',
          streakStyle: 'flame',
        },
      });
    }

    return {
      ...settings,
      dayCutoffHour: user.dayCutoffHour,
    };
  }

  async updateSettings(userId: string, dto: UpdateSettingsDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const settingsData: any = {};
    if (dto.emailStreakReminder !== undefined) settingsData.emailStreakReminder = dto.emailStreakReminder;
    if (dto.emailWeeklyDigest !== undefined) settingsData.emailWeeklyDigest = dto.emailWeeklyDigest;
    if (dto.isPublicProfile !== undefined) settingsData.isPublicProfile = dto.isPublicProfile;
    if (dto.timezone !== undefined) settingsData.timezone = safeTimeZone(dto.timezone);
    if (dto.activeTheme !== undefined) settingsData.activeTheme = dto.activeTheme;
    if (dto.streakStyle !== undefined) settingsData.streakStyle = dto.streakStyle;
    if (dto.dashboardPrefs !== undefined) settingsData.dashboardPrefs = dto.dashboardPrefs;

    const cutoffUpdate =
      dto.dayCutoffHour !== undefined
        ? Math.max(0, Math.min(23, Math.floor(dto.dayCutoffHour)))
        : undefined;

    const [updatedSettings] = await Promise.all([
      this.prisma.userSettings.upsert({
        where: { userId },
        create: {
          userId,
          emailStreakReminder: dto.emailStreakReminder ?? true,
          emailWeeklyDigest: dto.emailWeeklyDigest ?? true,
          isPublicProfile: dto.isPublicProfile ?? true,
          timezone: safeTimeZone(dto.timezone ?? 'UTC'),
          activeTheme: dto.activeTheme ?? 'green',
          streakStyle: dto.streakStyle ?? 'flame',
          dashboardPrefs: dto.dashboardPrefs ?? undefined,
        },
        update: settingsData,
      }),
      cutoffUpdate !== undefined
        ? this.prisma.user.update({
            where: { id: userId },
            data: { dayCutoffHour: cutoffUpdate },
          })
        : Promise.resolve(null),
    ]);

    return {
      ...updatedSettings,
      dayCutoffHour: cutoffUpdate ?? user.dayCutoffHour,
    };
  }

  async getFriends(userId: string) {
    const friendships = await this.prisma.friendship.findMany({
      where: {
        OR: [{ userId }, { friendId: userId }],
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, image: true, plan: true, gamification: true },
        },
        friend: {
          select: { id: true, name: true, email: true, image: true, plan: true, gamification: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const formatPeer = (f: typeof friendships[number], peer: any) => ({
      friendshipId: f.id,
      id: peer.id,
      name: peer.name || peer.email?.split('@')[0] || 'Friend',
      username: peer.email ? `@${peer.email.split('@')[0]}` : `@user_${peer.id.slice(-4)}`,
      image: peer.image,
      plan: peer.plan || 'STARTER',
      level: peer.gamification?.level || 1,
      totalXp: peer.gamification?.totalXp || 0,
      sparks: peer.gamification?.sparksBalance || 150,
      relationType: f.relationType || 'FRIEND',
      status: f.status,
      createdAt: f.createdAt,
    });

    const accepted: any[] = [];
    const incomingRequests: any[] = [];
    const outgoingRequests: any[] = [];
    const following: any[] = [];
    const followers: any[] = [];

    for (const f of friendships) {
      const relationType = f.relationType || 'FRIEND';
      const isInitiator = f.userId === userId;
      const peer = isInitiator ? f.friend : f.user;
      if (!peer) continue;

      if (relationType === 'FOLLOW') {
        if (isInitiator) following.push(formatPeer(f, peer));
        else followers.push(formatPeer(f, peer));
      } else if (f.status === 'ACCEPTED') {
        accepted.push(formatPeer(f, peer));
      } else if (f.status === 'PENDING') {
        if (isInitiator) outgoingRequests.push(formatPeer(f, peer));
        else incomingRequests.push(formatPeer(f, peer));
      }
    }

    return {
      accepted,
      incomingRequests,
      outgoingRequests,
      following,
      followers,
    };
  }

  async addFriend(
    userId: string,
    friendEmailOrUsername: string,
    relationType: 'FRIEND' | 'FOLLOW' = 'FRIEND',
  ) {
    const query = friendEmailOrUsername.trim().replace(/^@/, '');
    const friend = await this.prisma.user.findFirst({
      where: {
        OR: [
          { email: query },
          { name: query },
          { id: query.length === 24 ? query : undefined },
        ],
      },
    });

    if (!friend) {
      throw new NotFoundException(`No user found matching "${friendEmailOrUsername}".`);
    }

    if (friend.id === userId) {
      throw new BadRequestException('You cannot connect with yourself.');
    }

    if (relationType === 'FOLLOW') {
      const existingFollow = await this.prisma.friendship.findFirst({
        where: { userId, friendId: friend.id },
      });
      if (existingFollow) {
        return { success: true, message: `You are already connected with ${friend.name || friend.email}.` };
      }

      await this.prisma.friendship.create({
        data: {
          userId,
          friendId: friend.id,
          relationType: 'FOLLOW',
          status: 'ACCEPTED',
        },
      });

      const dedupKey = `follow_${userId}_${friend.id}`;
      const dup = await this.prisma.notification.findFirst({
        where: { userId: friend.id, deduplicationKey: dedupKey },
      });
      if (!dup) {
        await this.prisma.notification.create({
          data: {
            userId: friend.id,
            type: 'NEW_FOLLOWER',
            title: 'New Follower! ✨',
            body: `A fellow habit builder started following your journey on Compound!`,
            deduplicationKey: dedupKey,
          },
        });
      }

      return {
        success: true,
        status: 'ACCEPTED',
        message: `You are now following ${friend.name || friend.email}!`,
      };
    }

    // Check existing relationship in either direction
    const existing = await this.prisma.friendship.findFirst({
      where: {
        OR: [
          { userId, friendId: friend.id, relationType: 'FRIEND' },
          { userId: friend.id, friendId: userId, relationType: 'FRIEND' },
        ],
      },
    });

    if (existing) {
      if (existing.status === 'ACCEPTED') {
        return { success: true, status: 'ACCEPTED', message: 'You are already friends with this user.' };
      }
      if (existing.userId === friend.id && existing.status === 'PENDING') {
        await this.prisma.friendship.update({
          where: { id: existing.id },
          data: { status: 'ACCEPTED' },
        });
        return {
          success: true,
          status: 'ACCEPTED',
          message: `Accepted friend request from ${friend.name || friend.email}!`,
        };
      }
      return {
        success: true,
        status: 'PENDING',
        message: `Friend request to ${friend.name || friend.email} is pending approval.`,
      };
    }

    await this.prisma.friendship.upsert({
      where: { userId_friendId: { userId, friendId: friend.id } },
      create: {
        userId,
        friendId: friend.id,
        relationType: 'FRIEND',
        status: 'PENDING',
      },
      update: {
        relationType: 'FRIEND',
        status: 'PENDING',
      },
    });

    const dedupKey = `friend_req_${userId}_${friend.id}`;
    const dup = await this.prisma.notification.findFirst({
      where: { userId: friend.id, deduplicationKey: dedupKey },
    });
    if (!dup) {
      await this.prisma.notification.create({
        data: {
          userId: friend.id,
          type: 'FRIEND_REQUEST',
          title: 'New Friend Request! 👥',
          body: `A fellow habit builder sent you a friend request. Check your Circle to accept!`,
          deduplicationKey: dedupKey,
        },
      });
    }

    return {
      success: true,
      status: 'PENDING',
      message: `Friend request sent to ${friend.name || friend.email}!`,
    };
  }

  async respondToFriendRequest(userId: string, friendshipId: string, action: 'ACCEPT' | 'DECLINE') {
    const request = await this.prisma.friendship.findUnique({
      where: { id: friendshipId },
    });

    if (!request) {
      throw new NotFoundException('Friend request not found.');
    }
    if (request.friendId !== userId) {
      throw new ForbiddenException('You can only respond to requests sent to you.');
    }

    if (action === 'DECLINE') {
      await this.prisma.friendship.delete({ where: { id: friendshipId } });
      return { success: true, message: 'Friend request declined.' };
    }

    await this.prisma.friendship.update({
      where: { id: friendshipId },
      data: { status: 'ACCEPTED' },
    });

    return { success: true, message: 'Friend request accepted!' };
  }

  async removeFriend(userId: string, friendId: string) {
    await this.prisma.friendship.deleteMany({
      where: {
        OR: [
          { userId, friendId },
          { userId: friendId, friendId: userId },
        ],
      },
    });

    return { success: true, message: 'Connection removed successfully.' };
  }

  async getPublicProfile(usernameOrId: string) {
    const query = usernameOrId.trim().replace(/^@/, '');
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { id: query.length === 24 ? query : undefined },
          { email: { startsWith: query } },
          { name: query },
        ],
      },
      include: {
        gamification: true,
        settings: true,
        habits: {
          where: { archived: false },
          select: { id: true, title: true, logs: true },
        },
        achievements: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User profile not found.');
    }

    const isPublic = user.settings?.isPublicProfile ?? true;
    if (!isPublic) {
      return {
        id: user.id,
        name: user.name || 'Anonymous User',
        image: user.image,
        plan: user.plan,
        isPrivate: true,
        message: 'This user profile is private.',
      };
    }

    const totalLogs = user.habits.reduce((acc, h) => acc + (h.logs?.length || 0), 0);
    const tz = safeTimeZone(user.settings?.timezone);
    const cutoff = user.dayCutoffHour ?? 0;
    const todayKey = toLogicalDateKey(new Date(), tz, cutoff);
    let longestStreak = 0;

    for (const h of user.habits) {
      const logKeys = new Set(h.logs.map((l) => toLogicalDateKey(l.completedAt, tz, cutoff)));
      let cursor = todayKey;
      if (!logKeys.has(cursor)) {
        cursor = addDaysToDateKey(cursor, -1);
      }
      let streak = 0;
      while (logKeys.has(cursor) && streak < 366) {
        streak++;
        cursor = addDaysToDateKey(cursor, -1);
      }
      if (streak > longestStreak) longestStreak = streak;
    }

    return {
      id: user.id,
      name: user.name || user.email?.split('@')[0] || 'Habit Builder',
      emailPrefix: user.email ? '@' + user.email.split('@')[0] : null,
      image: user.image,
      plan: user.plan || 'STARTER',
      isPrivate: false,
      level: user.gamification?.level || 1,
      totalXp: user.gamification?.totalXp || 0,
      sparks: user.gamification?.sparksBalance || 150,
      longestStreak,
      totalHabits: user.habits.length,
      totalCheckIns: totalLogs,
      achievementsCount: user.achievements.length,
      achievements: user.achievements.map((a) => ({
        key: a.achievementKey,
        title: a.title,
        description: a.description,
        xpReward: a.xpReward,
        sparksReward: a.sparksReward,
        unlockedAt: a.unlockedAt,
      })),
      joinedAt: user.createdAt,
    };
  }

  async delete(id: string) {
    return this.prisma.user.delete({
      where: { id },
    });
  }
}
