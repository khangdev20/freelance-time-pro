import { NextResponse } from "next/server";
import { getDb } from "@/db";

/**
 * POST /api/sessions
 *
 * Creates a new WorkSession with status RUNNING.
 * `startTime` is stamped by the server — the client never sets it.
 *
 * Body: { userId: string, orgId?: string, fixedShiftSeconds?: number }
 */
export async function POST(request: Request) {
  try {
    const prisma = await getDb();
    const body = await request.json();
    const { userId, orgId, projectId, fixedShiftSeconds } = body as {
      userId: string;
      orgId?: string;
      projectId?: string;
      fixedShiftSeconds?: number;
    };

    if (!userId || !orgId || !projectId) {
      return NextResponse.json(
        { error: "userId, orgId, and projectId are required" },
        { status: 400 }
      );
    }



    // Map the incoming Auth UUID to the Prisma Internal Object ID
    const user = await prisma.user.findUnique({
      where: { externalId: userId }
    });

    if (!user) {
      return NextResponse.json({ error: "Unauthorized. Profile not synced." }, { status: 403 });
    }
    
    // Override the generic userId with the securely mapped Internal ID
    const internalUserId = user.id;

    // Ensure user is an org member
    await prisma.orgMember.upsert({
      where: {
        userId_orgId: {
          userId: internalUserId,
          orgId,
        },
      },
      update: {},
      create: {
        userId: internalUserId,
        orgId,
      },
    });

    const existing = await prisma.workSession.findFirst({
      where: {
        userId: internalUserId,
        status: { in: ["RUNNING", "PENDING_REPORT"] },
      },
    });

    if (existing) {
      return NextResponse.json(
        {
          error: "An active or pending-report session already exists",
          session: existing,
        },
        { status: 409 }
      );
    }

    const session = await prisma.workSession.create({
      data: {
        userId: internalUserId,
        orgId,
        projectId,
        startTime: new Date(),
        status: "RUNNING",
      },
    });

    return NextResponse.json(
      { session, fixedShiftSeconds: fixedShiftSeconds ?? null },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/sessions error:", err);
    return NextResponse.json(
      { error: "Failed to create session" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/sessions?userId=xxx
 *
 * Returns the currently active session (RUNNING or PENDING_REPORT)
 * for a given user, if one exists. Used to rehydrate the timer on page load.
 */
export async function GET(request: Request) {
  try {
    const prisma = await getDb();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { error: "userId query param is required" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { externalId: userId }
    });

    if (!user) {
      return NextResponse.json({ session: null });
    }

    const session = await prisma.workSession.findFirst({
      where: {
        userId: user.id,
        status: { in: ["RUNNING", "PENDING_REPORT"] },
      },
      orderBy: { startTime: "desc" },
    });

    return NextResponse.json({ session });
  } catch (err) {
    console.error("GET /api/sessions error:", err);
    return NextResponse.json(
      { error: "Failed to fetch session" },
      { status: 500 }
    );
  }
}
