import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@repo/db";

export async function POST() {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as any)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        habits: {
          where: { archived: false },
          include: { logs: { orderBy: { completedAt: "desc" } } },
        },
        settings: true,
        powerUpInventory: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const isPaid = user.plan === "PRO" || user.plan === "ELITE";
    if (!isPaid) {
      return NextResponse.json(
        { error: "AI-powered habit insights require a Pro or Elite plan." },
        { status: 403 }
      );
    }

    // Gather behavioral signals across last 30 days
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400_000);
    const dayKeys30: string[] = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(thirtyDaysAgo.getTime() + i * 86400_000);
      dayKeys30.push(d.toISOString().split("T")[0] || "");
    }

    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
    const habitDaySets = new Map<string, Set<string>>();

    for (const h of user.habits) {
      const set = new Set<string>();
      for (const l of h.logs) {
        const dk = new Date(l.completedAt).toISOString().split("T")[0] || "";
        if (dk && new Date(l.completedAt) >= thirtyDaysAgo) {
          set.add(dk);
          weekdayCounts[new Date(l.completedAt).getDay()]!++;
        }
      }
      habitDaySets.set(h.id, set);
    }

    // Calculate true conditional lift between habit pairs
    let topSynergy: { a: string; b: string; lift: number; withA: number; withoutA: number } | null = null;
    for (let i = 0; i < user.habits.length; i++) {
      for (let j = 0; j < user.habits.length; j++) {
        if (i === j) continue;
        const hA = user.habits[i]!;
        const hB = user.habits[j]!;
        const setA = habitDaySets.get(hA.id) || new Set();
        const setB = habitDaySets.get(hB.id) || new Set();
        if (setA.size < 2) continue;

        let both = 0;
        let onlyB = 0;
        for (const dk of dayKeys30) {
          if (setA.has(dk) && setB.has(dk)) both++;
          if (!setA.has(dk) && setB.has(dk)) onlyB++;
        }

        const pWithA = Math.round((both / setA.size) * 100);
        const daysWithoutA = Math.max(1, dayKeys30.length - setA.size);
        const pWithoutA = Math.round((onlyB / daysWithoutA) * 100);
        const lift = pWithA - pWithoutA;

        if (!topSynergy || lift > topSynergy.lift) {
          topSynergy = { a: hA.title, b: hB.title, lift, withA: pWithA, withoutA: pWithoutA };
        }
      }
    }

    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const bestDayIdx = weekdayCounts.indexOf(Math.max(...weekdayCounts));
    const worstDayIdx = weekdayCounts.indexOf(Math.min(...weekdayCounts));

    const promptContext = {
      habitsCount: user.habits.length,
      bestDay: dayNames[bestDayIdx],
      worstDay: dayNames[worstDayIdx],
      topSynergy,
      cutoffHour: user.dayCutoffHour,
      shieldsAvailable: user.powerUpInventory.find((i) => i.powerUpType === "STREAK_SHIELD")?.quantity || 0,
    };

    const recommendations: Array<{ title: string; detail: string; actionType: string }> = [];

    if (topSynergy && topSynergy.lift > 5) {
      recommendations.push({
        title: `Habit Stack Opportunity (+${topSynergy.lift}% Lift)`,
        detail: `Your "${topSynergy.b}" consistency jumps to ${topSynergy.withA}% on days you complete "${topSynergy.a}" (vs ${topSynergy.withoutA}% otherwise). Trigger "${topSynergy.b}" immediately after "${topSynergy.a}".`,
        actionType: "SYNERGY",
      });
    }

    recommendations.push({
      title: `Eliminate ${dayNames[worstDayIdx]} Friction`,
      detail: `${dayNames[bestDayIdx]} is your highest momentum day, while activity dips on ${dayNames[worstDayIdx]}. Consider using your 2-minute mini version on ${dayNames[worstDayIdx]} or switching demanding habits to Flex mode.`,
      actionType: "SCHEDULE",
    });

    if (user.habits.some((h) => !h.mini)) {
      recommendations.push({
        title: "Add 2-Minute Mini Versions",
        detail: "Some of your active routines don't have a minimum viable 2-minute fallback set. Defining a tiny floor version prevents chains from breaking on busy days.",
        actionType: "RESILIENCE",
      });
    }

    // Optional LLM enrichment when an OpenAI API key is configured in environment
    if (process.env.OPENAI_API_KEY) {
      try {
        const aiRes = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              {
                role: "system",
                content: "You are an expert habit-science coach for Compound. Give 1 sharp, concrete 2-sentence behavioral insight from the user telemetry JSON.",
              },
              { role: "user", content: JSON.stringify(promptContext) },
            ],
            max_tokens: 140,
          }),
        });
        if (aiRes.ok) {
          const data = await aiRes.json();
          const aiText = data?.choices?.[0]?.message?.content?.trim();
          if (aiText) {
            recommendations.unshift({
              title: "AI Coach Synthesis",
              detail: aiText,
              actionType: "AI_COACH",
            });
          }
        }
      } catch {
        // Fallback to local behavioral engine cleanly
      }
    }

    return NextResponse.json({
      success: true,
      engine: process.env.OPENAI_API_KEY ? "AI Coach + Behavioral Engine v2.1" : "Compound Behavioral Engine v2.1",
      synergy: topSynergy,
      recommendations,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to generate AI insights" }, { status: 500 });
  }
}

