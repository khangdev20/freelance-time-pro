"use client";

import { DollarSign, TrendingUp, ArrowUpRight, Coins } from "lucide-react";
import { MotionCard } from "@/components/ui/motion-card";
import { Badge } from "@/components/ui/badge";
import { useTimer } from "@/hooks/use-timer";
import { formatCurrency, calculateCost } from "@/lib/utils";

export function EarningsSession({ todayTotal = 0, projects = [] }: { todayTotal?: number, projects?: any[] }) {
  const { isRunning, elapsedSeconds, currentSession } = useTimer();
  
  // Find hourly rate based on active session if any, otherwise default to 0
  const activeProject = currentSession ? projects.find(p => p.id === currentSession.projectId) : null;
  const hourlyRate = activeProject?.hourlyRate || 0;
  
  const liveCost = calculateCost(elapsedSeconds, hourlyRate);

  return (
    <MotionCard className="flex flex-col justify-between h-full">
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/30">
            <DollarSign className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          {isRunning && (
            <Badge variant="success" className="animate-pulse">
              <ArrowUpRight className="mr-1 h-3 w-3" />
              Accruing
            </Badge>
          )}
        </div>

        <p className="text-sm font-medium text-muted-foreground">
          Session Earnings
        </p>
        <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
          {formatCurrency(liveCost, "USD")}
        </p>
        <p className="mt-1 text-xs text-muted-foreground/70">
          at {formatCurrency(hourlyRate, "USD")}/hr
        </p>
      </div>

      <div className="border-t border-border px-6 py-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Today total</span>
          <span className="text-sm font-semibold">
            {formatCurrency(todayTotal + liveCost, "USD")}
          </span>
        </div>
      </div>
    </MotionCard>
  );
}

export function EarningsMonthly({ monthlyEarned = 0 }: { monthlyEarned?: number }) {
  return (
    <MotionCard className="flex flex-col justify-between h-full">
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 dark:bg-violet-900/30">
            <Coins className="h-5 w-5 text-violet-600 dark:text-violet-400" />
          </div>
          <Badge variant="secondary">
            <TrendingUp className="mr-1 h-3 w-3" />
            Active
          </Badge>
        </div>

        <p className="text-sm font-medium text-muted-foreground">
          {new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date())}
        </p>
        <p className="mt-1 text-3xl font-bold tracking-tight">
          {formatCurrency(monthlyEarned, "USD")}
        </p>
      </div>

      <div className="border-t border-border">
        <div className="flex items-center justify-between px-6 py-2.5">
          <span className="text-xs text-muted-foreground">US Dollar</span>
          <span className="text-sm font-medium tabular-nums">
            {formatCurrency(monthlyEarned, "USD")}
          </span>
        </div>
      </div>
    </MotionCard>
  );
}
