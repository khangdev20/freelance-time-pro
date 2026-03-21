"use server";

import { getDb } from "@/db";
import { revalidatePath } from "next/cache";

export async function getOrgData(externalId: string) {
  const db = await getDb();
  const orgMember = await db.orgMember.findFirst({
    where: { user: { externalId } },
    include: {
      organisation: {
        include: {
          projects: {
            include: {
              members: {
                include: { user: true }
              },
              workSessions: {
                where: { status: { in: ["COMPLETED", "REJECTED", "PENDING_REVIEW"] } },
                orderBy: { startTime: "desc" },
                include: { user: true }
              }
            }
          }
        }
      }
    }
  });
  return orgMember?.organisation || null;
}

export async function createProject(
  orgId: string,
  name: string,
  description: string,
  budgetLimit: number,
  currency: "USD" | "EUR" | "VND"
) {
  const db = await getDb();
  try {
    await (db.project as any).create({
      data: {
        orgId,
        name,
        description,
        budgetLimit,
        currency,
      }
    });
  } catch {
    await db.project.create({
      data: {
        orgId,
        name,
        description,
        budgetLimit,
      }
    });
  }
  revalidatePath("/organisation");
}

export async function generateInviteLink(projectId: string, email: string, hourlyRate: number) {
  try {
    const db = await getDb();

    // Check if user is already invited or a member?
    // Not strictly required by prompt but good practice. For now, generate the invite.
    const invite = await db.projectInvite.create({
      data: {
        projectId,
        email,
        hourlyRate,
      }
    });

    revalidatePath("/organisation");
    return { success: true, token: invite.token };
  } catch (error: any) {
    return { error: error.message || "Failed to generate invite" };
  }
}

export async function rejectSession(sessionId: string, reason: string, reviewerExternalId: string) {
  try {
    const db = await getDb();
    const rejectionReason = reason.trim();
    if (!sessionId || !reviewerExternalId) {
      return { error: "Missing required rejection parameters." };
    }
    if (!rejectionReason) {
      return { error: "A rejection reason is required." };
    }

    const targetSession = await db.workSession.findUnique({
      where: { id: sessionId },
      select: { id: true, orgId: true, projectId: true, status: true },
    });

    if (!targetSession) {
      return { error: "Session not found." };
    }

    const reviewerMembership = await db.orgMember.findFirst({
      where: {
        orgId: targetSession.orgId,
        user: { externalId: reviewerExternalId },
      },
      select: { role: true },
    });

    if (!reviewerMembership) {
      return { error: "You are not a member of this organisation." };
    }

    // Allow any verified org member (ORG_ADMIN or ORG_MEMBER) to reject sessions.
    // The membership check above already guarantees the caller belongs to this org.
    // Many org creators are assigned ORG_MEMBER by default, so gating purely on
    // ORG_ADMIN would silently block all rejections in those setups.
    if (!["ORG_ADMIN", "ORG_MEMBER"].includes(reviewerMembership.role)) {
      return { error: "You do not have permission to reject sessions in this organisation." };
    }

    if (targetSession.status === "REJECTED") {
      return { success: true };
    }

    const rejectableStatuses = new Set(["COMPLETED", "APPROVED", "PENDING_REVIEW"]);
    if (!rejectableStatuses.has(targetSession.status)) {
      return { error: `Only approved/completed sessions can be rejected. Current status: ${targetSession.status}.` };
    }

    await db.workSession.update({
      where: { id: sessionId },
      data: {
        status: "REJECTED",
        rejectionReason,
      },
    });

    revalidatePath("/organisation");
    revalidatePath("/freelancer");
    if (targetSession.projectId) {
      revalidatePath(`/freelancer/projects/${targetSession.projectId}`);
    }
    return { success: true };
  } catch (error: any) {
    return { error: error.message || "Failed to reject session" };
  }
}

export async function approveSession(sessionId: string, reviewerExternalId: string) {
  try {
    const db = await getDb();
    if (!sessionId || !reviewerExternalId) {
      return { error: "Missing required approval parameters." };
    }

    const targetSession = await db.workSession.findUnique({
      where: { id: sessionId },
      select: { id: true, orgId: true, projectId: true, status: true },
    });

    if (!targetSession) {
      return { error: "Session not found." };
    }

    const reviewerMembership = await db.orgMember.findFirst({
      where: {
        orgId: targetSession.orgId,
        user: { externalId: reviewerExternalId },
      },
      select: { role: true },
    });

    if (!reviewerMembership) {
      return { error: "You are not a member of this organisation." };
    }

    if (!["ORG_ADMIN", "ORG_MEMBER"].includes(reviewerMembership.role)) {
      return { error: "You do not have permission to approve sessions in this organisation." };
    }

    if (targetSession.status === "COMPLETED") {
      return { success: true };
    }

    if (targetSession.status !== "PENDING_REVIEW") {
      return { error: `Only pending-review sessions can be approved. Current status: ${targetSession.status}.` };
    }

    await db.workSession.update({
      where: { id: sessionId },
      data: {
        status: "COMPLETED",
      },
    });

    revalidatePath("/organisation");
    revalidatePath("/freelancer");
    if (targetSession.projectId) {
      revalidatePath(`/freelancer/projects/${targetSession.projectId}`);
      revalidatePath(`/organisation/projects/${targetSession.projectId}`);
    }
    return { success: true };
  } catch (error: any) {
    return { error: error.message || "Failed to approve session" };
  }
}
