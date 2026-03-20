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
      where: { userId, status: { in: ["COMPLETED", "REJECTED"] } },
      select: { durationSeconds: true, baseAmount: true, startTime: true, status: true }
    });

    const approvedSessions = workSessions.filter((session) =>
      approvedStatuses.includes(session.status as (typeof approvedStatuses)[number])
    );

    const totalDurationSeconds = approvedSessions.reduce((acc, session) => acc + (session.durationSeconds || 0), 0);
    const totalHours = Math.floor(totalDurationSeconds / 3600);
    const totalEarned = approvedSessions.reduce((acc, session) => acc + (session.baseAmount || 0), 0);

    // Fetch projects
    const projectsRaw = await prisma.project.findMany({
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

    const projects = projectsRaw.map((p: any) => ({
       id: p.id,
       name: p.name,
       orgId: p.orgId,
       orgName: p.organisation?.name || "Unknown Organisation",
       hourlyRate: p.members[0]?.hourlyRate || 0
    }));
    
    // Fetch recent logs
    const recentLogsRaw = await prisma.workSession.findMany({
      where: { userId, status: { in: ["COMPLETED", "REJECTED"] } },
      orderBy: { startTime: 'desc' },
      take: 5,
      include: {
        project: { select: { name: true } }
      }
    });

    const recentLogs = recentLogsRaw.map(log => ({
      id: log.id,
      date: new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: 'numeric' }).format(new Date(log.startTime)),
      duration: log.durationSeconds,
      status: log.status,
      report: log.reportContent,
      rejectionReason: (log as any).rejectionReason ?? null,
      earnings: log.baseAmount || 0,
      currency: log.localCurrencyCode || 'USD',
      projectName: log.project?.name || 'Unknown Project'
    }));

    // Weekly/Monthly activity (mock logic for now or we can implement real grouping)
    // For simplicity, returning just basic stats
    const today = new Date();
    const firstDayOfWeek = new Date(today.setDate(today.getDate() - today.getDay()));
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const weeklySessions = approvedSessions.filter(s => new Date(s.startTime) >= firstDayOfWeek);
    const monthlySessions = approvedSessions.filter(s => new Date(s.startTime) >= firstDayOfMonth);

    const weeklyHours = Math.floor(weeklySessions.reduce((acc, s) => acc + (s.durationSeconds || 0), 0) / 3600);
    const monthlyHours = Math.floor(monthlySessions.reduce((acc, s) => acc + (s.durationSeconds || 0), 0) / 3600);
    const monthlyEarned = monthlySessions.reduce((acc, s) => acc + (s.baseAmount || 0), 0);

    const completedSessionsCount = approvedSessions.length;

    return NextResponse.json({
      totalHours,
      totalEarned,
      projects,
      recentLogs,
      stats: {
        weeklyHours,
        monthlyHours,
        monthlyEarned,
        completedSessionsCount
      }
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}
