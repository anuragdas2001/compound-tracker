import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  BadRequestException,
} from "@nestjs/common";

import { HabitsService } from "./habits.service";
import { CreateHabitDto, UpdateHabitDto, CompleteHabitDto, UpdateHabitProgressDto } from "@repo/api";
import { SessionAuthGuard } from "../auth/guards/session-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { RateLimitGuard } from "../common/rate-limit.guard";

@UseGuards(SessionAuthGuard, RateLimitGuard)
@Controller("habits")
export class HabitsController {
  constructor(
    private readonly habitsService: HabitsService,
  ) {}

  @Post()
  create(
    @CurrentUser("id") userId: string,
    @Body() dto: CreateHabitDto,
  ) {
    return this.habitsService.create(userId, dto);
  }

  @Get("notes")
  getNote(
    @CurrentUser("id") userId: string,
    @Query("dateKey") dateKey: string,
  ) {
    if (!dateKey) {
      throw new BadRequestException("dateKey is required");
    }
    return this.habitsService.getDailyNote(userId, dateKey);
  }

  @Post("notes")
  saveNote(
    @CurrentUser("id") userId: string,
    @Body() dto: { dateKey: string; content: string },
  ) {
    if (!dto?.dateKey) {
      throw new BadRequestException("dateKey is required");
    }
    return this.habitsService.saveDailyNote(userId, dto.dateKey, dto.content || "");
  }

  @Get()
  findAll(
    @CurrentUser("id") userId: string,
    @Query("archived") archived?: string,
  ) {
    const isArchived = archived === "true";
    return this.habitsService.findAll(userId, isArchived);
  }

  @Get(":id")
  findOne(
    @Param("id") id: string,
    @CurrentUser("id") userId: string,
  ) {
    return this.habitsService.findOne(id, userId);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() dto: UpdateHabitDto,
    @CurrentUser("id") userId: string,
  ) {
    return this.habitsService.update(id, dto, userId);
  }

  @Patch(":id/complete")
  complete(
    @Param("id") id: string,
    @Body() dto: CompleteHabitDto,
    @CurrentUser("id") userId: string,
  ) {
    return this.habitsService.completeHabit(id, dto?.completedAt, userId);
  }

  @Patch(":id/toggle")
  toggle(
    @Param("id") id: string,
    @Body() dto: { completedAt?: string },
    @CurrentUser("id") userId: string,
  ) {
    return this.habitsService.toggleHabit(id, dto?.completedAt, userId);
  }

  @Patch(":id/progress")
  updateProgress(
    @Param("id") id: string,
    @Body() dto: UpdateHabitProgressDto,
    @CurrentUser("id") userId: string,
  ) {
    return this.habitsService.updateProgress(id, dto.value, dto?.completedAt, userId);
  }

  @Patch(":id/archive")
  archive(
    @Param("id") id: string,
    @CurrentUser("id") userId: string,
  ) {
    return this.habitsService.archive(id, userId);
  }

  @Patch(":id/unarchive")
  unarchive(
    @Param("id") id: string,
    @CurrentUser("id") userId: string,
  ) {
    return this.habitsService.unarchive(id, userId);
  }

  @Delete(":id")
  remove(
    @Param("id") id: string,
    @CurrentUser("id") userId: string,
  ) {
    return this.habitsService.remove(id, userId);
  }
}
