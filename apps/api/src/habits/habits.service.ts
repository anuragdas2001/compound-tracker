import { Injectable, ForbiddenException, NotFoundException, BadRequestException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { GamificationService } from "../gamification/gamification.service";
import { CreateHabitDto, UpdateHabitDto } from "@repo/api";
import {
  dateKeyToWeekdayIndex,
  parseDateKeyToUtcNoon,
  resolveTargetDateKey,
  toLogicalDateKey,
} from "../common/date.utils";

@Injectable()
export class HabitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gamificationService: GamificationService,
  ) {}

  private async getUserTimeContext(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        dayCutoffHour: true,
        settings: { select: { timezone: true } },
      },
    });
    return {
      dayCutoffHour: user?.dayCutoffHour ?? 0,
      timeZone: user?.settings?.timezone || "UTC",
    };
  }

  private async assertHabitOwnership(id: string, userId?: string) {
    const habit = await this.prisma.habit.findUnique({
      where: { id },
      include: { logs: true },
    });
    if (!habit) {
      throw new NotFoundException("Habit not found");
    }
    if (userId && habit.userId !== userId) {
      throw new ForbiddenException("You do not have permission to access this habit.");
    }
    return habit;
  }

  async create(userId: string, dto: CreateHabitDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { plan: true },
    });

    if (user?.plan === "STARTER") {
      const activeHabitsCount = await this.prisma.habit.count({
        where: { userId, archived: false },
      });

      if (activeHabitsCount >= 3) {
        throw new ForbiddenException(
          "You have reached the limit of 3 habits on the Starter plan. Upgrade to Pro to track unlimited habits."
        );
      }

      if (dto.mode && dto.mode !== "daily") {
        throw new ForbiddenException(
          "Custom habit schedules are only available on the Pro plan."
        );
      }
    }

    const { userId: _ignored, ...safeDto } = dto as CreateHabitDto & { userId?: string };

    return this.prisma.habit.create({
      data: {
        ...safeDto,
        userId,
      },
    });
  }

  async findAll(userId: string, archived = false) {
    return this.prisma.habit.findMany({
      where: {
        userId,
        archived,
      },
      include: {
        logs: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
  }

  async findOne(id: string, userId?: string) {
    return this.assertHabitOwnership(id, userId);
  }

  async update(id: string, dto: UpdateHabitDto, userId?: string) {
    const habit = await this.assertHabitOwnership(id, userId);

    const user = await this.prisma.user.findUnique({
      where: { id: habit.userId },
      select: { plan: true },
    });

    if (user?.plan === "STARTER") {
      if (dto.mode && dto.mode !== "daily") {
        throw new ForbiddenException(
          "Custom habit schedules are only available on the Pro plan."
        );
      }
    }

    return this.prisma.habit.update({
      where: { id },
      data: dto,
    });
  }

  async archive(id: string, userId?: string) {
    await this.assertHabitOwnership(id, userId);
    return this.prisma.habit.update({
      where: { id },
      data: { archived: true },
    });
  }

  async unarchive(id: string, userId?: string) {
    await this.assertHabitOwnership(id, userId);
    return this.prisma.habit.update({
      where: { id },
      data: { archived: false },
    });
  }

  async remove(id: string, userId?: string) {
    await this.assertHabitOwnership(id, userId);
    await this.prisma.habitLog.deleteMany({
      where: { habitId: id },
    });
    return this.prisma.habit.delete({
      where: { id },
    });
  }

  async completeHabit(habitId: string, completedAt?: string, userId?: string) {
    const habit = await this.assertHabitOwnership(habitId, userId);
    const { dayCutoffHour, timeZone } = await this.getUserTimeContext(habit.userId);

    let targetDateKey: string;
    try {
      targetDateKey = resolveTargetDateKey(completedAt, timeZone, dayCutoffHour);
    } catch {
      throw new BadRequestException("Invalid completion date provided.");
    }

    const todayKey = toLogicalDateKey(new Date(), timeZone, dayCutoffHour);
    if (targetDateKey < todayKey) {
      throw new BadRequestException("Cannot mark habits complete after their scheduled day has passed.");
    }

    if (habit.mode === "days" && habit.days && habit.days.length > 0) {
      const weekdayIdx = dateKeyToWeekdayIndex(targetDateKey);
      if (!habit.days.includes(weekdayIdx)) {
        throw new BadRequestException("This habit is not scheduled for this day.");
      }
    }

    const targetVal = habit.target || 1;
    const completedDate = completedAt && !/^\d{4}-\d{2}-\d{2}$/.test(completedAt)
      ? new Date(completedAt)
      : parseDateKeyToUtcNoon(targetDateKey);

    const log = await this.prisma.habitLog.create({
      data: {
        habitId,
        completedAt: completedDate,
        value: targetVal,
      },
    });

    if (habit.userId) {
      await this.gamificationService.awardHabitCompletion(habit.userId, habitId, log.id);
    }

    return log;
  }

  async toggleHabit(habitId: string, completedAt?: string, userId?: string) {
    const habit = await this.assertHabitOwnership(habitId, userId);
    const { dayCutoffHour, timeZone } = await this.getUserTimeContext(habit.userId);

    let targetDateKey: string;
    try {
      targetDateKey = resolveTargetDateKey(completedAt, timeZone, dayCutoffHour);
    } catch {
      throw new BadRequestException("Invalid date provided.");
    }

    const target = habit.target || 1;
    const allLogs = await this.prisma.habitLog.findMany({
      where: { habitId },
      orderBy: { completedAt: "desc" },
    });

    const existingLogs = allLogs.filter(
      (l) => toLogicalDateKey(l.completedAt, timeZone, dayCutoffHour) === targetDateKey
    );

    const isCurrentlyComplete = existingLogs.some((l) => (l.value ?? 1) >= target);

    if (existingLogs.length > 0 && isCurrentlyComplete) {
      const logIdToRevoke = existingLogs[0]?.id;
      await this.prisma.habitLog.deleteMany({
        where: {
          id: { in: existingLogs.map((l) => l.id) },
        },
      });

      if (habit.userId && logIdToRevoke) {
        await this.gamificationService.revokeHabitCompletion(habit.userId, habitId, logIdToRevoke);
      }

      return { status: "uncompleted", value: 0, completed: false };
    } else {
      const todayKey = toLogicalDateKey(new Date(), timeZone, dayCutoffHour);
      if (targetDateKey < todayKey) {
        throw new BadRequestException("Cannot mark habits complete after their scheduled day has passed.");
      }

      if (habit.mode === "days" && habit.days && habit.days.length > 0) {
        const weekdayIdx = dateKeyToWeekdayIndex(targetDateKey);
        if (!habit.days.includes(weekdayIdx)) {
          throw new BadRequestException("This habit is not scheduled for this day.");
        }
      }

      const completedDate = completedAt && !/^\d{4}-\d{2}-\d{2}$/.test(completedAt)
        ? new Date(completedAt)
        : parseDateKeyToUtcNoon(targetDateKey);

      let log;
      const firstExisting = existingLogs[0];
      if (firstExisting) {
        log = await this.prisma.habitLog.update({
          where: { id: firstExisting.id },
          data: { value: target },
        });
      } else {
        log = await this.prisma.habitLog.create({
          data: {
            habitId,
            completedAt: completedDate,
            value: target,
          },
        });
      }

      if (habit.userId) {
        await this.gamificationService.awardHabitCompletion(habit.userId, habitId, log.id);
      }

      return { status: "completed", value: target, completed: true, log };
    }
  }

  async updateProgress(habitId: string, value: number, completedAt?: string, userId?: string) {
    const habit = await this.assertHabitOwnership(habitId, userId);
    const { dayCutoffHour, timeZone } = await this.getUserTimeContext(habit.userId);

    let targetDateKey: string;
    try {
      targetDateKey = resolveTargetDateKey(completedAt, timeZone, dayCutoffHour);
    } catch {
      throw new BadRequestException("Invalid date provided.");
    }

    const allLogs = await this.prisma.habitLog.findMany({
      where: { habitId },
      orderBy: { completedAt: "desc" },
    });

    const existingLogs = allLogs.filter(
      (l) => toLogicalDateKey(l.completedAt, timeZone, dayCutoffHour) === targetDateKey
    );

    const target = habit.target || 1;
    const targetValue = Math.max(0, value);
    const existingLog = existingLogs[0];

    if (existingLog) {
      const previousValue = existingLog.value ?? 1;

      if (targetValue <= 0) {
        await this.prisma.habitLog.deleteMany({
          where: { id: { in: existingLogs.map((l) => l.id) } },
        });

        if (habit.userId && previousValue >= target) {
          await this.gamificationService.revokeHabitCompletion(habit.userId, habitId, existingLog.id);
        }

        return { status: "uncompleted", value: 0, completed: false };
      } else {
        const updatedLog = await this.prisma.habitLog.update({
          where: { id: existingLog.id },
          data: { value: targetValue },
        });

        if (targetValue >= target && previousValue < target && habit.userId) {
          await this.gamificationService.awardHabitCompletion(habit.userId, habitId, existingLog.id);
        } else if (targetValue < target && previousValue >= target && habit.userId) {
          await this.gamificationService.revokeHabitCompletion(habit.userId, habitId, existingLog.id);
        }

        return {
          status: targetValue >= target ? "completed" : "in_progress",
          value: targetValue,
          target,
          completed: targetValue >= target,
          log: updatedLog,
        };
      }
    } else {
      if (targetValue <= 0) {
        return { status: "uncompleted", value: 0, completed: false };
      }

      const todayKey = toLogicalDateKey(new Date(), timeZone, dayCutoffHour);
      if (targetDateKey < todayKey) {
        throw new BadRequestException("Cannot mark habits complete after their scheduled day has passed.");
      }

      if (habit.mode === "days" && habit.days && habit.days.length > 0) {
        const weekdayIdx = dateKeyToWeekdayIndex(targetDateKey);
        if (!habit.days.includes(weekdayIdx)) {
          throw new BadRequestException("This habit is not scheduled for this day.");
        }
      }

      const completedDate = completedAt && !/^\d{4}-\d{2}-\d{2}$/.test(completedAt)
        ? new Date(completedAt)
        : parseDateKeyToUtcNoon(targetDateKey);

      const log = await this.prisma.habitLog.create({
        data: {
          habitId,
          completedAt: completedDate,
          value: targetValue,
        },
      });

      if (targetValue >= target && habit.userId) {
        await this.gamificationService.awardHabitCompletion(habit.userId, habitId, log.id);
      }

      return {
        status: targetValue >= target ? "completed" : "in_progress",
        value: targetValue,
        target,
        completed: targetValue >= target,
        log,
      };
    }
  }

  async getDailyNote(userId: string, dateKey: string) {
    const note = await this.prisma.dailyNote.findUnique({
      where: { userId_dateKey: { userId, dateKey } },
    });
    return note || { userId, dateKey, content: "" };
  }

  async saveDailyNote(userId: string, dateKey: string, content: string) {
    return this.prisma.dailyNote.upsert({
      where: { userId_dateKey: { userId, dateKey } },
      create: { userId, dateKey, content },
      update: { content },
    });
  }
}
