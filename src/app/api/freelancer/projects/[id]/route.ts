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
            status: { in: ["COMPLETED", "REJECTED"] } 
          },
          orderBy: { endTime: "desc" },
        }
      }
    });

    if (!project) {
        return NextResponse.json({ error: "Project not found or unassigned" }, { status: 404 });
    }

    const approvedStatuses = new Set(["COMPLETED", "APPROVED"]);
    const completedSessions = project.workSessions.filter((s: any) => approvedStatuses.has(s.status));
    const totalSeconds = completedSessions.reduce((acc: number, s: any) => acc + (s.durationSeconds || 0), 0);
    const totalHoursRaw = totalSeconds / 3600;
    const projectRate = project.members[0]?.hourlyRate || 0;
    const totalEarned = totalHoursRaw * projectRate;
    const lastSessionDate = completedSessions.length > 0 ? completedSessions[0].endTime : null;
    const lastSessionDuration = completedSessions.length > 0 ? completedSessions[0].durationSeconds : null;

    return NextResponse.json({ 
       project: {
          id: project.id,
          name: project.name,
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
