"use client";

import {
  Clock,
  DollarSign,
  TrendingUp,
  Calendar,
  Zap,
  CheckCircle2,
  User,
} from "lucide-react";
import { TimerDisplay } from "@/components/timer/timer-display";
import { ReportModal } from "@/components/timer/report-modal";
import { StatCard } from "@/components/dashboard/stat-card";
import { RecentSessions } from "@/components/dashboard/recent-sessions";
import { WeeklyChart } from "@/components/dashboard/weekly-chart";
import { ThemeToggle } from "@/components/dashboard/theme-toggle";
import { Badge } from "@/components/ui/badge";

export default function DashboardPage() {
  return (
    <>
      <ReportModal />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="mb-8 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/20">
                <Zap className="h-5 w-5 text-white" />
              </div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50">
                FreelanceTime
                <span className="text-emerald-500"> Pro</span>
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Welcome back — here&apos;s your work overview.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <ThemeToggle />
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
                <User className="h-4 w-4 text-slate-600 dark:text-slate-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-50">
                  Jane Doe
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Freelancer
                </p>
              </div>
              <Badge variant="secondary" className="ml-2">
                $75/hr
              </Badge>
            </div>
          </div>
        </header>

        {/* Bento Grid */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {/* Timer — spans 2 columns on large screens */}
          <div className="md:col-span-2">
            <TimerDisplay />
          </div>

          {/* Stats — top row right side */}
          <StatCard
            title="Today"
            value="5h 30m"
            subtitle="2 sessions completed"
            icon={Clock}
            trend={{ value: 12, label: "vs yesterday" }}
            iconClassName="bg-blue-100 dark:bg-blue-900/30"
          />
          <StatCard
            title="Earnings Today"
            value="$412.50"
            subtitle="Based on $75/hr"
            icon={DollarSign}
            trend={{ value: 8, label: "vs yesterday" }}
            iconClassName="bg-emerald-100 dark:bg-emerald-900/30"
          />

          {/* Weekly chart — spans 2 columns */}
          <div className="md:col-span-2">
            <WeeklyChart />
          </div>

          {/* More stats */}
          <StatCard
            title="This Week"
            value="33h"
            subtitle="Target: 40h"
            icon={Calendar}
            trend={{ value: -5, label: "vs last week" }}
            iconClassName="bg-violet-100 dark:bg-violet-900/30"
          />
          <StatCard
            title="Monthly Revenue"
            value="$8,250"
            subtitle="March 2026"
            icon={TrendingUp}
            trend={{ value: 15, label: "vs last month" }}
            iconClassName="bg-amber-100 dark:bg-amber-900/30"
          />

          {/* Recent sessions — full width */}
          <div className="md:col-span-2 lg:col-span-4">
            <RecentSessions />
          </div>

          {/* Quick info cards */}
          <div className="lg:col-span-2">
            <StatCard
              title="Completed Sessions"
              value="142"
              subtitle="All time"
              icon={CheckCircle2}
              iconClassName="bg-teal-100 dark:bg-teal-900/30"
            />
          </div>
          <div className="lg:col-span-2">
            <StatCard
              title="Avg Session Length"
              value="2h 45m"
              subtitle="Last 30 days"
              icon={Clock}
              iconClassName="bg-rose-100 dark:bg-rose-900/30"
            />
          </div>
        </div>
      </div>
    </>
  );
}
