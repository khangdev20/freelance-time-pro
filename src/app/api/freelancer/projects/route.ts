import { NextResponse } from "next/server";
import { getDb } from "@/db";

export async function POST(req: Request) {
  try {
    const { userId } = await req.json();

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const prisma = await getDb();
    
    // Find projects where user is a member by traversing to the mapped externalId
    let projectsRaw: any[] = [];
    try {
      projectsRaw = await (prisma.project as any).findMany({
        where: {
          members: {
            some: {
              user: {
                 externalId: userId
              }
            }
          }
        },
       select: {
          id: true,
          name: true,
          currency: true,
          orgId: true,
          organisation: { select: { name: true } },
          members: {
            where: { user: { externalId: userId } },
            select: { hourlyRate: true }
          }
        }
      });
    } catch {
      projectsRaw = await prisma.project.findMany({
        where: {
          members: {
            some: {
              user: {
                 externalId: userId
              }
            }
          }
        },
       select: {
          id: true,
          name: true,
          orgId: true,
          organisation: { select: { name: true } },
          members: {
            where: { user: { externalId: userId } },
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

    return NextResponse.json({ projects });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}
