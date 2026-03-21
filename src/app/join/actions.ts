"use server";

import { getDb } from "@/db";

export async function getInvitationDetails(token: string) {
  const db = await getDb();
  const invite = await db.projectInvite.findUnique({
    where: { token },
    include: {
      project: {
        include: {
          organisation: true,
        }
      }
    }
  });

  if (!invite || invite.isUsed) {
    return { error: "Invalid or expired invitation token." };
  }

  return {
    success: true,
    projectId: invite.projectId,
    projectName: invite.project.name,
    orgName: invite.project.organisation.name,
    currency: invite.project.currency || "USD",
    hourlyRate: invite.hourlyRate,
    invitedEmail: invite.email
  };
}

export async function acceptInvitation(token: string, externalUserId: string) {
  const db = await getDb();
  
  const user = await db.user.findUnique({
    where: { externalId: externalUserId }
  });

  if (!user) {
    return { error: "User not found. Please ensure your profile is fully synchronized." };
  }

  let invite: any;
  try {
    invite = await db.projectInvite.findUnique({
      where: { token },
      include: {
        project: {
          select: {
            currency: true,
          },
        },
      },
    });
  } catch {
    invite = await db.projectInvite.findUnique({
      where: { token },
    });
  }

  if (!invite || invite.isUsed) {
    return { error: "Invalid or expired invitation token." };
  }

  // Create ProjectMember
  await db.$transaction([
    db.projectMember.upsert({
      where: {
        userId_projectId: {
          userId: user.id,
          projectId: invite.projectId
        }
      },
      update: {
        hourlyRate: invite.hourlyRate,
        currency: invite.project?.currency || "USD",
        role: "FREELANCER"
      },
      create: {
        userId: user.id,
        projectId: invite.projectId,
        hourlyRate: invite.hourlyRate,
        currency: invite.project?.currency || "USD",
        role: "FREELANCER"
      }
    }),
    db.projectInvite.update({
      where: { id: invite.id },
      data: { isUsed: true }
    })
  ]);

  return { success: true };
}
