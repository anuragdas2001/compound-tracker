import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@repo/db";
import { sendWeeklyDigestEmail } from "@/lib/email/resend";

export const dynamic = "force-dynamic";

function toLogicalKey(date: Date, timeZone: string = "UTC", cutoffHour: number = 0): string {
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

export async function GET(req: NextRequest) {
  return handleWeeklyDigest(req);
}

export async function POST(req: NextRequest) {
  return handleWeeklyDigest(req);
}

async function handleWeeklyDigest(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const appUrl = process.env.NEXTAUTH_URL || "http://localhost:3001";
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const users = await prisma.user.findMany({
      where: {
        email: { not: null },
        settings: {
          is: { emailWeeklyDigest: true },
        },
      },
      include: {
        gamification: true,
        settings: true,
        powerUpUsage: {
          where: { powerUpType: { in: ["STREAK_SHIELD", "STREAK_FREEZE", "STREAK_RECOVERY"] } },
        },
        habits: {
          where: { archived: false },
          include: {
            logs: {
              orderBy: { completedAt: "desc" },
              take: 120,
            },
          },
        },
      },
    });

    let digestsSent = 0;

    for (const user of users) {
      if (!user.email) continue;
      if (user.habits.length === 0) continue;

      const tz = user.settings?.timezone || "UTC";
      const cutoff = user.dayCutoffHour ?? 0;
      const todayKey = toLogicalKey(new Date(), tz, cutoff);
      const sevenDaysAgoKey = addDaysKey(todayKey, -6);

      let completedCount = 0;
      let longestStreak = 0;

      for (const h of user.habits) {
        const recentLogs = h.logs.filter((l) => l.completedAt >= sevenDaysAgo);
        completedCount += recentLogs.length;

        const logKeys = new Set(
          h.logs
            .filter((l) => (l.value ?? 1) >= (h.target || 1))
            .map((l) => toLogicalKey(l.completedAt, tz, cutoff))
        );
        const shieldKeys = new Set(
          user.powerUpUsage
            .filter((s) => s.missedDate && (!s.relatedHabitId || s.relatedHabitId === h.id))
            .map((s) => toLogicalKey(s.missedDate!, tz, cutoff))
        );

        let cursor = todayKey;
        if (!logKeys.has(cursor) && !shieldKeys.has(cursor)) {
          cursor = addDaysKey(cursor, -1);
        }
        let streak = 0;
        while ((logKeys.has(cursor) || shieldKeys.has(cursor)) && streak < 366) {
          streak++;
          cursor = addDaysKey(cursor, -1);
        }
        if (streak > longestStreak) longestStreak = streak;
      }

      const weeklyScheduled = user.habits.reduce((acc, h) => {
        if (h.mode === "days" && h.days?.length) return acc + h.days.length;
        if (h.mode === "flex") return acc + (h.perWeek || 3);
        return acc + 7;
      }, 0);

      const distinctDoneThisWeek = user.habits.reduce((acc, h) => {
        const doneKeys = new Set(
          h.logs
            .map((l) => toLogicalKey(l.completedAt, tz, cutoff))
            .filter((k) => k >= sevenDaysAgoKey)
        );
        return acc + doneKeys.size;
      }, 0);

      const completionRate = Math.min(
        100,
        Math.round((distinctDoneThisWeek / Math.max(1, weeklyScheduled)) * 100)
      );

      const stats = {
        completedCount,
        completionRate,
        totalXp: user.gamification?.totalXp || 0,
        currentLevel: user.gamification?.level || 1,
        longestStreak,
      };

      await sendWeeklyDigestEmail({
        email: user.email,
        name: user.name || "Habit Builder",
        stats,
        appUrl: `${appUrl}/analytics`,
      });

      digestsSent++;
    }

    return NextResponse.json({
      success: true,
      processedUsers: users.length,
      digestsSent,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("Weekly digest cron error:", error);
    return NextResponse.json({ error: error?.message || "Internal server error" }, { status: 500 });
  }
}
