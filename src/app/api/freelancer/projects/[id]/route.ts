import { NextResponse } from "next/server";
import { getDb } from "@/db";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { userId } = await req.json();
    const { id: projectId } = await context.params;

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const prisma = await getDb();
    
    // Explicitly fetching data mapping exactly to the UUID externalId Auth node
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        members: {
          some: { user: { externalId: userId } }
        }
      },
      include: {
        organisation: { select: { name: true } },
        members: {
          where: { user: { externalId: userId } },
          select: { hourlyRate: true, createdAt: true }
        },
        workSessions: {
          where: { 
            user: { externalId: userId }, 
            status: { in: ["COMPLETED", "REJECTED", "PENDING_REVIEW"] } 
          },
          orderBy: { endTime: "desc" },
          select: {
            id: true,
            startTime: true,
            endTime: true,
            status: true,
            durationSeconds: true,
            reportContent: true,
            rejectionReason: true,
            localAmount: true,
            baseAmount: true,
            localCurrencyCode: true,
          }
        }
      }
    });

    if (!project) {
        return NextResponse.json({ error: "Project not found or unassigned" }, { status: 404 });
    }

    const approvedStatuses = new Set(["COMPLETED", "APPROVED"]);
    const completedSessions = project.workSessions.filter((s: any) => approvedStatuses.has(s.status));
    const totalSeconds = completedSessions.reduce((acc: number, s: any) => acc + (s.durationSeconds || 0), 0);
    const totalEarned = completedSessions.reduce((acc: number, s: any) => acc + (s.localAmount ?? s.baseAmount ?? 0), 0);
    const lastSessionDate = completedSessions.length > 0 ? completedSessions[0].endTime : null;
    const lastSessionDuration = completedSessions.length > 0 ? completedSessions[0].durationSeconds : null;

    return NextResponse.json({ 
       project: {
          id: project.id,
          name: project.name,
          currency: project.currency || "USD",
          orgName: project.organisation.name,
          hourlyRate: project.members[0]?.hourlyRate || 0,
          createdAt: project.members[0]?.createdAt || project.createdAt,
          workSessions: project.workSessions,
       },
       stats: {
          totalHours: Number((totalSeconds / 3600).toFixed(1)),
          totalEarned: Number(totalEarned.toFixed(2)),
          lastSessionDate,
          lastSessionDuration
       }
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}
