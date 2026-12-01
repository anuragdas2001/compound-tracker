import { prisma } from "@repo/db";
import { sendOnboardingAbandonedEmail, sendStreakWarningEmail } from "@/lib/email/resend";

function getLogicalKey(date: Date, timeZone: string = "UTC", cutoffHour: number = 0): string {
  let tz = "UTC";
  try {
    Intl.DateTimeFormat("en-US", { timeZone });
    tz = timeZone;
  } catch {
    tz = "UTC";
  }

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = Number(p.value);
  }
  const hour = map.hour === 24 ? 0 : (map.hour || 0);
  const utc = new Date(Date.UTC(map.year || 1970, (map.month || 1) - 1, map.day || 1, 12));
  if (cutoffHour > 0 && hour < cutoffHour) {
    utc.setUTCDate(utc.getUTCDate() - 1);
  }
  return utc.toISOString().split("T")[0] || "";
}

function addDaysKey(key: string, delta: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y || 1970, (m || 1) - 1, (d || 1) + delta, 12));
  return dt.toISOString().split("T")[0] || "";
}

function weekdayIdxFromKey(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1, 12));
  return (dt.getUTCDay() + 6) % 7;
}

export async function runAbandonedOnboarding(appUrl: string) {
  const oneDayAgo = new Date();
  oneDayAgo.setDate(oneDayAgo.getDate() - 1);

  const abandonedUsers = await prisma.user.findMany({
    where: {
      email: { not: null },
      hasCompletedOnboarding: false,
      createdAt: { lte: oneDayAgo },
      habits: { none: {} },
    },
    take: 50,
  });

  let emailsSent = 0;

  for (const user of abandonedUsers) {
    if (!user.email) continue;

    await sendOnboardingAbandonedEmail({
      email: user.email,
      name: user.name || "Habit Explorer",
      resumeUrl: `${appUrl}/onboarding`,
    });

    emailsSent++;
  }

  return {
    foundAbandonedUsers: abandonedUsers.length,
    emailsSent,
  };
}

export async function runStreakWarnings(appUrl: string) {
  const users = await prisma.user.findMany({
    where: {
      email: { not: null },
    },
    include: {
      settings: true,
      powerUpInventory: true,
      powerUpUsage: {
        where: { powerUpType: { in: ["STREAK_SHIELD", "STREAK_FREEZE", "STREAK_RECOVERY"] } },
      },
      habits: {
        where: { archived: false },
        include: {
          logs: {
            orderBy: { completedAt: "desc" },
            take: 60,
          },
        },
      },
    },
  });

  let warningsSent = 0;
  let autoProtected = 0;

  for (const user of users) {
    const tz = user.settings?.timezone || "UTC";
    const cutoff = user.dayCutoffHour ?? 0;
    const todayKey = getLogicalKey(new Date(), tz, cutoff);
    const yesterdayKey = addDaysKey(todayKey, -1);
    const yesterdayWeekday = weekdayIdxFromKey(yesterdayKey);

    // 1. Automatic Streak Protection for missed scheduled habits from yesterday
    const availableShield = user.powerUpInventory.find(
      (i) => (i.powerUpType === "STREAK_SHIELD" || i.powerUpType === "STREAK_FREEZE") && i.quantity > 0
    );

    if (availableShield) {
      for (const habit of user.habits) {
        if (habit.mode === "days" && habit.days?.length && !habit.days.includes(yesterdayWeekday)) {
          continue;
        }
        const logKeys = new Set(
          habit.logs
            .filter((l) => (l.value ?? 1) >= (habit.target || 1))
            .map((l) => getLogicalKey(l.completedAt, tz, cutoff))
        );
        const shieldKeys = new Set(
          user.powerUpUsage
            .filter((u) => u.missedDate && (!u.relatedHabitId || u.relatedHabitId === habit.id))
            .map((u) => getLogicalKey(u.missedDate!, tz, cutoff))
        );

        if (!logKeys.has(yesterdayKey) && !shieldKeys.has(yesterdayKey)) {
          // Check streak strictly prior to yesterday (>= 2 consecutive days)
          let priorStreak = 0;
          let cursor = addDaysKey(yesterdayKey, -1);
          for (let d = 0; d < 60; d++) {
            if (logKeys.has(cursor) || shieldKeys.has(cursor)) {
              priorStreak++;
              cursor = addDaysKey(cursor, -1);
            } else {
              break;
            }
          }

          if (priorStreak >= 2) {
            const isFreeze = availableShield.powerUpType === "STREAK_FREEZE";
            const relatedHabitId = isFreeze ? null : habit.id;
            const idempotencyKey = `protect_${user.id}_${relatedHabitId || "global"}_${yesterdayKey}`;

            const existingUsage = await prisma.powerUpUsage.findUnique({
              where: { idempotencyKey },
            });

            if (!existingUsage) {
              await prisma.$transaction(async (tx) => {
                const dec = await tx.powerUpInventory.updateMany({
                  where: { id: availableShield.id, quantity: { gte: 1 } },
                  data: { quantity: { decrement: 1 } },
                });
                if (dec.count === 0) return;

                await tx.powerUpUsage.create({
                  data: {
                    userId: user.id,
                    powerUpType: availableShield.powerUpType,
                    relatedHabitId,
                    missedDate: new Date(`${yesterdayKey}T12:00:00.000Z`),
                    idempotencyKey,
                  },
                });
                await tx.gamificationLedger.create({
                  data: {
                    userId: user.id,
                    type: "CONSUME",
                    amount: 1,
                    sourceType: "POWER_UP_USAGE",
                    sourceId: idempotencyKey,
                    metadata: {
                      habitId: relatedHabitId || "global",
                      missedDate: yesterdayKey,
                      autoProtected: true,
                      usedItem: availableShield.powerUpType,
                    },
                  },
                });
                await tx.notification.create({
                  data: {
                    userId: user.id,
                    type: "AUTO_SHIELD",
                    title: "Auto-Defense Protected Your Streak! 🛡️",
                    body: `A ${isFreeze ? "Streak Freeze" : "Streak Shield"} automatically stepped in to save "${habit.title}" on ${yesterdayKey}.`,
                    deduplicationKey: idempotencyKey,
                  },
                });
              });
              autoProtected++;
              break;
            }
          }
        }
      }
    }

    // 2. Streak Warning Email (only if user enabled emailStreakReminder)
    if (!user.email || user.settings?.emailStreakReminder === false) continue;

    for (const habit of user.habits) {
      const todayWeekday = weekdayIdxFromKey(todayKey);
      if (habit.mode === "days" && habit.days?.length && !habit.days.includes(todayWeekday)) {
        continue;
      }

      const logKeys = new Set(
        habit.logs
          .filter((l) => (l.value ?? 1) >= (habit.target || 1))
          .map((l) => getLogicalKey(l.completedAt, tz, cutoff))
      );
      const shieldKeys = new Set(
        user.powerUpUsage
          .filter((u) => u.missedDate && (!u.relatedHabitId || u.relatedHabitId === habit.id))
          .map((u) => getLogicalKey(u.missedDate!, tz, cutoff))
      );

      if (!logKeys.has(todayKey) && habit.logs.length > 0) {
        let streak = 0;
        let cursor = yesterdayKey;
        for (let d = 0; d < 60; d++) {
          if (logKeys.has(cursor) || shieldKeys.has(cursor)) {
            streak++;
            cursor = addDaysKey(cursor, -1);
          } else {
            break;
          }
        }

        if (streak >= 2) {
          const warnKey = `streak_warning_${user.id}_${todayKey}`;
          const alreadyWarned = await prisma.notification.findFirst({
            where: { userId: user.id, deduplicationKey: warnKey },
          });
          if (!alreadyWarned) {
            await sendStreakWarningEmail({
              email: user.email,
              name: user.name || "Habit Explorer",
              habitTitle: habit.title,
              currentStreak: streak,
              appUrl: `${appUrl}/dashboard`,
            });
            await prisma.notification.create({
              data: {
                userId: user.id,
                type: "STREAK_WARNING",
                title: `Streak at Risk: ${habit.title} 🔥`,
                body: `Complete "${habit.title}" today to keep your ${streak}-day streak alive!`,
                deduplicationKey: warnKey,
              },
            });
            warningsSent++;
          }
          break;
        }
      }
    }
  }

  return {
    processedUsers: users.length,
    autoProtected,
    warningsSent,
  };
}
