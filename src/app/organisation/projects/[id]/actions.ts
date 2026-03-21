"use server";

import { getDb } from "@/db";

export async function getOrgProjectDetails(projectId: string, externalId: string) {
  const db = await getDb();

  const project = await db.project.findUnique({
    where: { id: projectId },
    include: {
      organisation: {
        include: { members: { where: { user: { externalId } } } },
      },
      members: { include: { user: true } },
      workSessions: {
        where: { status: { in: ["COMPLETED", "REJECTED", "PENDING_REVIEW"] } },
        orderBy: { startTime: "desc" },
        include: { user: true },
      },
    },
  });

  // Unauthorised or project not found
  if (!project || project.organisation.members.length === 0) return null;

  const currency = (project as any).currency ?? "USD";
  const budgetLimit = project.budgetLimit ?? 0;

  const activeSessions = project.workSessions.filter((s) => s.status === "COMPLETED");
  const rejectedSessions = project.workSessions.filter((s) => s.status === "REJECTED");
  const pendingReviewSessions = project.workSessions.filter((s) => s.status === "PENDING_REVIEW");

  const totalApproved = activeSessions.reduce((a, s) => a + (s.localAmount ?? s.baseAmount ?? 0), 0);
  const totalRejected = rejectedSessions.reduce((a, s) => a + (s.localAmount ?? s.baseAmount ?? 0), 0);
  const totalPendingReview = pendingReviewSessions.reduce((a, s) => a + (s.localAmount ?? s.baseAmount ?? 0), 0);
  const approvedSeconds = activeSessions.reduce((a, s) => a + (s.durationSeconds ?? 0), 0);

  // ── Per-freelancer stats (approved sessions only) ────────────────────────
  const memberMap = new Map<string, any>();
  for (const s of activeSessions) {
    const pm = project.members.find((m) => m.userId === s.userId);
    if (!memberMap.has(s.userId)) {
      const name = s.user.fullName || s.user.email;
      memberMap.set(s.userId, {
        userId: s.userId,
        name,
        email: s.user.email,
        initials: name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase(),
        approvedHours: 0,
        approvedEarnings: 0,
        sessionCount: 0,
        hourlyRate: pm?.hourlyRate ?? 0,
      });
    }
    const stat = memberMap.get(s.userId)!;
    stat.approvedHours += (s.durationSeconds ?? 0) / 3600;
    stat.approvedEarnings += s.localAmount ?? s.baseAmount ?? 0;
    stat.sessionCount += 1;
  }
  const freelancerStats = [...memberMap.values()].sort((a, b) => b.approvedHours - a.approvedHours);

  // ── Daily burn rate — last 14 days ──────────────────────────────────────
  const daily: Record<string, number> = {};
  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    daily[d.toISOString().split("T")[0]] = 0;
  }
  for (const s of project.workSessions) {
    if (s.status === "REJECTED") continue;
    const key = new Date(s.startTime).toISOString().split("T")[0];
    if (key in daily) daily[key] += (s.durationSeconds ?? 0) / 3600;
  }
  const dailyActivity = Object.entries(daily).map(([date, hours]) => ({
    date,
    label: new Date(date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    hours: Math.round(hours * 10) / 10,
  }));

  // ── Work distribution (pie) ──────────────────────────────────────────────
  const workDistribution = freelancerStats
    .filter((s) => s.approvedEarnings > 0)
    .map((s) => ({
      name: s.name.split(" ")[0],
      fullName: s.name,
      value: Math.round(s.approvedEarnings * 100) / 100,
      hours: Math.round(s.approvedHours * 10) / 10,
    }));

  return {
    project: {
      id: project.id,
      name: project.name,
      description: project.description,
      currency,
      budgetLimit,
      orgId: project.orgId,
    },
    financials: {
      totalApproved,
      totalRejected,
      totalPendingReview,
      approvedHours: Math.round((approvedSeconds / 3600) * 10) / 10,
      spentPercentage: budgetLimit > 0 ? Math.min((totalApproved / budgetLimit) * 100, 100) : 0,
      counts: { active: activeSessions.length, rejected: rejectedSessions.length, pendingReview: pendingReviewSessions.length },
    },
    freelancerStats,
    dailyActivity,
    workDistribution,
    sessions: project.workSessions.map((s) => ({
      id: s.id,
      startTime: s.startTime.toISOString(),
      endTime: s.endTime?.toISOString() ?? null,
      status: s.status,
      durationSeconds: s.durationSeconds ?? 0,
      localAmount: s.localAmount ?? s.baseAmount ?? 0,
      localCurrencyCode: s.localCurrencyCode ?? currency,
      reportContent: s.reportContent ?? "",
      shortSessionNote: s.shortSessionNote ?? null,
      rejectionReason: s.rejectionReason ?? null,
      user: { fullName: s.user.fullName ?? s.user.email, email: s.user.email },
    })),
  };
}
