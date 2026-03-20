"use server";

import { getDb } from "@/db";

const DEMO_ORG_ID = "demo-org-001"; // Simulate logged-in admin's org

export async function getDashboardData() {
  const prisma = await getDb();
  
  // Get all projects for the organisation
  const projects = await prisma.project.findMany({
    where: { orgId: DEMO_ORG_ID },
    include: {
      _count: {
        select: { members: true }
      },
      workSessions: {
        select: {
          baseAmount: true,
          durationSeconds: true,
        }
      }
    }
  });

  let totalBurnRate = 0;
  let totalBudget = 0;
  
  const projectsData = projects.map(p => {
    const totalCost = p.workSessions.reduce((acc, s) => acc + (s.baseAmount || 0), 0);
    const totalHours = p.workSessions.reduce((acc, s) => acc + ((s.durationSeconds || 0) / 3600), 0);
    
    totalBurnRate += totalCost;
    totalBudget += p.budgetLimit || 0;
    
    return {
      id: p.id,
      name: p.name,
      status: p.status,
      membersCount: p._count.members,
      budgetLimit: p.budgetLimit,
      totalCost: parseFloat(totalCost.toFixed(2)),
      totalHours: parseFloat(totalHours.toFixed(1)),
      remainingBudget: p.budgetLimit ? parseFloat((p.budgetLimit - totalCost).toFixed(2)) : null,
      isOverBudget: p.budgetLimit ? totalCost > p.budgetLimit : false
    };
  }).sort((a, b) => b.totalCost - a.totalCost); // Sort by Highest Burn Rate
  
  // Count active members (Running timer)
  const activeMembersCount = await prisma.workSession.count({
    where: { 
      orgId: DEMO_ORG_ID, 
      status: "RUNNING" 
    }
  });
  
  const exchangeRates = {
    USD: 1.0,
    EUR: 0.92,
    GBP: 0.79,
    AUD: 1.53,
    VND: 25000
  };

  return {
    totalBurnRate,
    totalBudget,
    activeMembersCount,
    projects: projectsData,
    exchangeRates
  };
}
