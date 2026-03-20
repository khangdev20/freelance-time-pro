"use server";

import { getDb } from "@/db";

export async function getUserRole(externalId: string) {
  const db = await getDb();
  const user = await db.user.findUnique({
    where: { externalId },
    select: { role: true },
  });
  return user?.role || null;
}
