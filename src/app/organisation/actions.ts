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
                where: { status: { in: ["COMPLETED", "REJECTED"] } },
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

export async function createProject(orgId: string, name: string, description: string, budgetLimit: number) {
  const db = await getDb();
  await db.project.create({
    data: {
      orgId,
      name,
      description,
      budgetLimit,
    }
  });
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

    const reviewerMembership = await db.orgMember.findFirst({
      where: { user: { externalId: reviewerExternalId } },
      select: { orgId: true, role: true },
    });

    if (!reviewerMembership || reviewerMembership.role !== "ORG_ADMIN") {
      return { error: "Only organisation admins can reject sessions." };
    }

    const targetSession = await db.workSession.findUnique({
      where: { id: sessionId },
      select: { id: true, orgId: true, projectId: true, status: true },
    });

    if (!targetSession) {
      return { error: "Session not found." };
    }

    if (targetSession.orgId !== reviewerMembership.orgId) {
      return { error: "You are not authorized to reject this session." };
    }

    if (targetSession.status !== "COMPLETED") {
      return { error: `Only completed sessions can be rejected. Current status: ${targetSession.status}.` };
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
