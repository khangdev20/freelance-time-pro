import { NextResponse } from "next/server";
import { getDb } from "@/db";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const externalId = searchParams.get("userId");

    if (!externalId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const prisma = await getDb();
    
    // Get user internal CUID
    const user = await prisma.user.findUnique({
      where: { externalId }
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const userId = user.id;

    const approvedStatuses = ["COMPLETED", "APPROVED"] as const;

    // Fetch all review-complete sessions so the UI can render approved/rejected states.
    const workSessions = await prisma.workSession.findMany({
      where: { userId, status: { in: ["COMPLETED", "REJECTED", "PENDING_REVIEW"] } },
      select: { durationSeconds: true, baseAmount: true, localAmount: true, localCurrencyCode: true, startTime: true, status: true }
    });

    const approvedSessions = workSessions.filter((session) =>
      approvedStatuses.includes(session.status as (typeof approvedStatuses)[number])
    );

    const totalDurationSeconds = approvedSessions.reduce((acc, session) => acc + (session.durationSeconds || 0), 0);
    const totalHours = Math.floor(totalDurationSeconds / 3600);
    const totalEarnedByCurrency = approvedSessions.reduce<Record<string, number>>((acc, session) => {
      const currency = session.localCurrencyCode || "USD";
      const amount = session.localAmount ?? session.baseAmount ?? 0;
      acc[currency] = (acc[currency] || 0) + amount;
      return acc;
    }, {});
    const totalEarned = Object.values(totalEarnedByCurrency).reduce((acc, amount) => acc + amount, 0);

    // Fetch projects
    let projectsRaw: any[] = [];
    try {
      projectsRaw = await (prisma.project as any).findMany({
        where: {
          members: {
            some: { userId }
          }
        },
        select: {
          id: true,
          name: true,
          currency: true,
          orgId: true,
          organisation: { select: { name: true } },
          members: {
            where: { userId },
            select: { hourlyRate: true }
          }
        }
      });
    } catch {
      projectsRaw = await prisma.project.findMany({
        where: {
          members: {
            some: { userId }
          }
        },
        select: {
          id: true,
          name: true,
          orgId: true,
          organisation: { select: { name: true } },
          members: {
            where: { userId },
            select: { hourlyRate: true }
          }
        }
      });
    }

    const projects = projectsRaw.map((p: any) => ({
       id: p.id,
       name: p.name,
       currency: p.currency || "USD",
       orgId: p.orgId,
       orgName: p.organisation?.name || "Unknown Organisation",
       hourlyRate: p.members[0]?.hourlyRate || 0
    }));
    
    // Fetch recent logs
    const recentLogsRaw = await prisma.workSession.findMany({
      where: { userId, status: { in: ["COMPLETED", "REJECTED", "PENDING_REVIEW"] } },
      orderBy: { startTime: 'desc' },
      take: 5,
      select: {
        id: true,
        startTime: true,
        durationSeconds: true,
        status: true,
        reportContent: true,
        rejectionReason: true,
        localAmount: true,
        baseAmount: true,
        localCurrencyCode: true,
        project: { select: { name: true } }
      }
    });

    const recentLogs = recentLogsRaw.map((log) => ({
      id: log.id,
      date: new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: 'numeric' }).format(new Date(log.startTime)),
      duration: log.durationSeconds,
      status: log.status,
      report: log.reportContent,
      rejectionReason: log.rejectionReason ?? null,
      earnings: log.localAmount ?? log.baseAmount ?? 0,
      currency: log.localCurrencyCode || 'USD',
      projectName: log.project?.name || 'Unknown Project'
    }));

    // --- Weekly & Monthly activity ---
    const now = new Date();

    // Current week's Monday (ISO week starts Monday)
    const dayOfWeek = now.getDay(); // 0=Sun,1=Mon,...,6=Sat
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);
    monday.setHours(0, 0, 0, 0);

    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const weeklySessions = approvedSessions.filter(s => new Date(s.startTime) >= monday);
    const monthlySessions = approvedSessions.filter(s => new Date(s.startTime) >= firstDayOfMonth);

    // Build Mon–Sun daily buckets for weekly chart
    const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const dailySeconds: number[] = [0, 0, 0, 0, 0, 0, 0];
    for (const s of approvedSessions) {
      const d = new Date(s.startTime);
      const diff = Math.floor((d.getTime() - monday.getTime()) / 86400000);
      if (diff >= 0 && diff < 7) {
        dailySeconds[diff] += s.durationSeconds || 0;
      }
    }
    const weeklyDailyData = DAY_LABELS.map((day, i) => {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      return {
        day,
        date: date.toISOString().split("T")[0],
        hours: Math.round((dailySeconds[i] / 3600) * 10) / 10
      };
    });

    // Build 4-week buckets for monthly chart
    const firstMonday = new Date(firstDayOfMonth);
    const fdow = firstDayOfMonth.getDay();
    const diffBack = fdow === 0 ? -6 : 1 - fdow;
    firstMonday.setDate(firstDayOfMonth.getDate() + diffBack);
    const monthlyWeekBuckets: number[] = [0, 0, 0, 0, 0];
    for (const s of monthlySessions) {
      const d = new Date(s.startTime);
      const weekIdx = Math.floor((d.getTime() - firstMonday.getTime()) / (7 * 86400000));
      if (weekIdx >= 0 && weekIdx < 5) {
        monthlyWeekBuckets[weekIdx] += s.durationSeconds || 0;
      }
    }
    const monthlyWeeklyData = monthlyWeekBuckets.slice(0, 4).map((secs, i) => ({
      day: `W${i + 1}`,
      date: (() => {
        const d = new Date(firstMonday);
        d.setDate(firstMonday.getDate() + i * 7);
        return d.toISOString().split("T")[0];
      })(),
      hours: Math.round((secs / 3600) * 10) / 10
    }));

    const weeklyHours = Math.floor(weeklySessions.reduce((acc, s) => acc + (s.durationSeconds || 0), 0) / 3600);
    const monthlyHours = Math.floor(monthlySessions.reduce((acc, s) => acc + (s.durationSeconds || 0), 0) / 3600);
    const monthlyEarnedByCurrency = monthlySessions.reduce<Record<string, number>>((acc, session) => {
      const currency = session.localCurrencyCode || "USD";
      const amount = session.localAmount ?? session.baseAmount ?? 0;
      acc[currency] = (acc[currency] || 0) + amount;
      return acc;
    }, {});
    const monthlyEarned = Object.values(monthlyEarnedByCurrency).reduce((acc, amount) => acc + amount, 0);

    const completedSessionsCount = approvedSessions.length;

    return NextResponse.json({
      totalHours,
      totalEarned,
      totalEarnedByCurrency,
      projects,
      recentLogs,
      weeklyDailyData,
      monthlyWeeklyData,
      stats: {
        weeklyHours,
        monthlyHours,
        monthlyEarned,
        monthlyEarnedByCurrency,
        completedSessionsCount
      }
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}
