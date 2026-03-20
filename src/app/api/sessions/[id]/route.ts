import { NextResponse } from "next/server";
import { getDb } from "@/db";

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * PATCH /api/sessions/:id
 *
 * Two actions controlled by `body.action`:
 *
 * 1. "stop"   — Transitions RUNNING → PENDING_REPORT.
 *               Server stamps `endTime` and computes `durationSeconds`.
 *
 * 2. "report" — Transitions PENDING_REPORT → COMPLETED.
 *               Requires `body.reportContent`.
 *               Server computes costs from the authoritative duration.
 */
export async function PATCH(request: Request, context: RouteContext) {
  try {
    const prisma = await getDb();
    const { id } = await context.params;
    const body = await request.json();
    const { action } = body as { action: string };

    const session = await prisma.workSession.findUnique({ where: { id } });

    if (!session) {
      return NextResponse.json(
        { error: "Session not found" },
        { status: 404 }
      );
    }

    if (action === "stop") {
      if (session.status !== "RUNNING") {
        return NextResponse.json(
          { error: `Cannot stop a session with status ${session.status}` },
          { status: 400 }
        );
      }

      const endTime = new Date();
      const durationSeconds = Math.floor(
        (endTime.getTime() - session.startTime.getTime()) / 1000
      );

      const user = await prisma.user.findUnique({
        where: { id: session.userId },
      });

      let hourlyRate = 0;

      if (session.projectId) {
        const projectMember = await prisma.projectMember.findUnique({
          where: {
            userId_projectId: {
              userId: session.userId,
              projectId: session.projectId,
            },
          },
        });
        if (projectMember?.hourlyRate) {
          hourlyRate = projectMember.hourlyRate;
        }
      }

      // High-precision financial scale preventing .999999 IEEE float accuracy drift
      const localAmount = Math.round(((durationSeconds / 3600) * hourlyRate) * 100) / 100;

      let baseAmount = localAmount;
      let exchangeRateToBase = 1.0;
      if (session.orgId) {
        const org = await prisma.organisation.findUnique({
          where: { id: session.orgId },
        });
        if (org) {
          // Placeholder: in production, fetch live exchange rates mapping to org.baseCurrency
          baseAmount = localAmount;
        }
      }

      const updated = await prisma.workSession.update({
        where: { id },
        data: {
          endTime,
          durationSeconds,
          localAmount,
          baseAmount,
          exchangeRateToBase,
          hourlyRateAtTimestamp: hourlyRate,
          localCurrencyCode: "USD",
          status: "PENDING_REPORT",
        },
      });

      return NextResponse.json({ session: updated });
    }

    if (action === "report") {
      if (session.status !== "PENDING_REPORT") {
        return NextResponse.json(
          {
            error: `Cannot submit report for a session with status ${session.status}`,
          },
          { status: 400 }
        );
      }

      const { reportContent } = body as { reportContent: string };
      
      let safeHtml = reportContent.trim();
      try {
        const DOMPurify = (await import('isomorphic-dompurify')).default;
        safeHtml = DOMPurify.sanitize(safeHtml);
      } catch (e) {
        console.warn("DOMPurify not available, falling back to raw input");
      }

      // Anti-Cheat: Strip raw HTML from TipTap to prevent invisible bypass
      const plainText = safeHtml?.replace(/<[^>]*>?/gm, '').trim() || "";

      if (plainText.length < 50) {
        return NextResponse.json(
          { error: "Report must contain at least 50 characters." },
          { status: 400 }
        );
      }

      const updated = await prisma.workSession.update({
        where: { id },
        data: {
          reportContent: safeHtml,
          status: "COMPLETED",
        },
      });

      return NextResponse.json({ session: updated });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    console.error("PATCH /api/sessions/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update session" },
      { status: 500 }
    );
  }
}
